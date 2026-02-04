"""Braking Agent - Analyzes braking performance and provides insights"""
from __future__ import annotations
from dataclasses import dataclass
from typing import Any, Dict, List, Optional
from llm.models.llm_service import LLMService
from llm.prompts.analysis import build_system_prompt
from data.raw.collector import F1DataCollector


@dataclass(frozen=True)
class BrakingInputs:
    year: int
    round_num: int
    session_type: str
    driver_a: str
    driver_b: str
    lap_a: Optional[int] = None
    lap_b: Optional[int] = None


@dataclass(frozen=True)
class CornerBrakingMetrics:
    """Structured metrics for a single corner"""
    corner: int
    brake_point_delta_m: float
    min_speed_delta: float
    brake_pressure_peak_a: float
    brake_pressure_peak_b: float
    brake_duration_a: Optional[float] = None
    brake_duration_b: Optional[float] = None
    entry_speed_a: Optional[float] = None
    entry_speed_b: Optional[float] = None


@dataclass(frozen=True)
class BrakingSummary:
    """Structured summary of braking performance"""
    track: str
    late_brake_corners: List[int]
    early_brake_corners: List[int]
    lockup_risk_corners: List[int]
    corner_count: int
    avg_brake_delta: float
    max_brake_advantage_corner: Optional[int]
    corners: List[Dict[str, Any]]
    # Multi-lap trend fields (None for single-lap analysis)
    consistency_score: Optional[float] = None
    degradation_corners: Optional[List[int]] = None
    improvement_corners: Optional[List[int]] = None


@dataclass(frozen=True)
class MultiLapBrakingTrend:
    """Trend analysis across multiple laps"""
    corner: int
    avg_brake_point_delta: float
    brake_point_std_dev: float
    trend_direction: str  # "improving", "degrading", "stable"
    lap_deltas: List[float]  # Delta for each lap
    consistency_rating: str  # "excellent", "good", "variable", "inconsistent"


class BrakingPerformanceAgent:
    """
    Braking Performance Agent:
    - Pulls lap telemetry for two drivers
    - Extracts braking-specific features
    - Provides LLM-powered coaching insights
    """
    
    # Thresholds for classification
    BRAKE_POINT_THRESHOLD = 3.0  # meters
    MIN_SPEED_THRESHOLD = 5.0  # km/h
    
    def __init__(self, llm_service: Optional[LLMService] = None):
        self.llm_service = llm_service or LLMService()
        self.system_prompt = build_system_prompt()
    
    def analyze_from_session(self, inputs: BrakingInputs) -> str:
        """Analyze braking performance from session data"""
        telemetry = self._get_telemetry(inputs)
        braking_summary = self._extract_braking_summary(telemetry)
        user_prompt = self._build_user_prompt(inputs, braking_summary)
        
        return self.llm_service.chat(
            system_prompt=self.system_prompt,
            user_prompt=user_prompt,
        )
    
    def analyze_multi_lap_trends(
        self,
        year: int,
        round_num: int,
        session_type: str,
        driver_a: str,
        driver_b: str,
        lap_range: Optional[tuple[int, int]] = None,
    ) -> str:
        """
        Analyze braking trends across multiple laps.
        
        Args:
            lap_range: (start_lap, end_lap) or None for all laps
        """
        multi_lap_data = self._get_multi_lap_telemetry(
            year, round_num, session_type, driver_a, driver_b, lap_range
        )
        
        trend_analysis = self._analyze_multi_lap_trends(multi_lap_data)
        user_prompt = self._build_multi_lap_prompt(
            driver_a, driver_b, multi_lap_data, trend_analysis
        )
        
        return self.llm_service.chat(
            system_prompt=self.system_prompt,
            user_prompt=user_prompt,
        )
    
    def analyze_from_telemetry(
        self,
        driver_a: str,
        driver_b: str,
        telemetry: Dict[str, Any],
        track_name: Optional[str] = None,
        session_label: Optional[str] = None,
    ) -> str:
        """Analyze braking performance from pre-loaded telemetry"""
        braking_summary = self._extract_braking_summary(telemetry)
        user_prompt = self._build_user_prompt_freeform(
            driver_a=driver_a,
            driver_b=driver_b,
            braking_summary=braking_summary,
            track_name=track_name,
            session_label=session_label,
        )
        
        return self.llm_service.chat(
            system_prompt=self.system_prompt,
            user_prompt=user_prompt,
        )
    
    def _get_telemetry(self, inputs: BrakingInputs) -> Dict[str, Any]:
        """
        Fetch telemetry data for two drivers.
        
        Expected return shape:
        {
            "track": "Monza",
            "driver_a": {...lap telemetry...},
            "driver_b": {...lap telemetry...},
            "corners": [
                {
                    "corner": 1,
                    "brake_point_a": 123.4,
                    "brake_point_b": 118.9,
                    "brake_point_delta_m": 4.5,
                    "min_speed_a": 92.1,
                    "min_speed_b": 87.3,
                    "min_speed_delta": 4.8,
                    "brake_pressure_peak_a": 98.5,
                    "brake_pressure_peak_b": 95.2,
                    ...
                },
                ...
            ]
        }
        """
        return F1DataCollector.get_lap_telemetry_two_drivers(
            year=inputs.year,
            round_num=inputs.round_num,
            session_type=inputs.session_type,
            driver_a=inputs.driver_a,
            driver_b=inputs.driver_b,
            lap_a=inputs.lap_a,
            lap_b=inputs.lap_b,
        )
    
    def _extract_braking_summary(self, telemetry: Dict[str, Any]) -> BrakingSummary:
        """
        Extract structured braking insights from raw telemetry.
        
        Classifies corners by:
        - Late braking opportunities (Driver A brakes later than B)
        - Early braking issues (Driver A brakes too early)
        - Lockup risk areas (high pressure + low minimum speed)
        """
        corners = telemetry.get("corners", [])
        
        late_brake_corners = []
        early_brake_corners = []
        lockup_risk_corners = []
        brake_deltas = []
        max_advantage = None
        max_advantage_corner = None
        
        for c in corners:
            corner_no = c.get("corner")
            delta = c.get("brake_point_delta_m")
            
            if delta is None:
                continue
            
            brake_deltas.append(delta)
            
            # Track maximum braking advantage
            if max_advantage is None or abs(delta) > abs(max_advantage):
                max_advantage = delta
                max_advantage_corner = corner_no
            
            # Classify braking behavior
            if delta > self.BRAKE_POINT_THRESHOLD:
                late_brake_corners.append(corner_no)
            elif delta < -self.BRAKE_POINT_THRESHOLD:
                early_brake_corners.append(corner_no)
            
            # Identify lockup risk: lower minimum speed + higher brake pressure
            min_speed_delta = c.get("min_speed_delta", 0)
            brake_pressure_a = c.get("brake_pressure_peak_a", 0)
            brake_pressure_b = c.get("brake_pressure_peak_b", 0)
            
            if (min_speed_delta < -self.MIN_SPEED_THRESHOLD and 
                brake_pressure_a > brake_pressure_b):
                lockup_risk_corners.append(corner_no)
        
        avg_brake_delta = (
            sum(brake_deltas) / len(brake_deltas) if brake_deltas else 0.0
        )
        
        return BrakingSummary(
            track=telemetry.get("track", "Unknown"),
            late_brake_corners=late_brake_corners,
            early_brake_corners=early_brake_corners,
            lockup_risk_corners=lockup_risk_corners,
            corner_count=len(corners),
            avg_brake_delta=round(avg_brake_delta, 2),
            max_brake_advantage_corner=max_advantage_corner,
            corners=corners,
        )
    
    def _build_user_prompt(
        self, 
        inputs: BrakingInputs, 
        braking_summary: BrakingSummary
    ) -> str:
        """Build detailed analysis prompt with session context"""
        return (
            f"Analyze braking performance comparing {inputs.driver_a} (Driver A) "
            f"vs {inputs.driver_b} (Driver B).\n"
            f"Session: {inputs.year} Round {inputs.round_num} {inputs.session_type}\n"
            f"Track: {braking_summary.track}\n\n"
            f"Braking Summary:\n"
            f"- Average brake point delta: {braking_summary.avg_brake_delta}m "
            f"(positive = Driver A brakes later)\n"
            f"- Corners analyzed: {braking_summary.corner_count}\n"
            f"- Late braking corners: {braking_summary.late_brake_corners or 'None'}\n"
            f"- Early braking corners: {braking_summary.early_brake_corners or 'None'}\n"
            f"- Lockup risk corners: {braking_summary.lockup_risk_corners or 'None'}\n"
            f"- Maximum advantage at corner: {braking_summary.max_brake_advantage_corner}\n\n"
            f"Detailed corner data:\n{self._format_corner_data(braking_summary.corners)}\n\n"
            "Output requirements:\n"
            "- Start with 3 bullet key findings about overall braking performance\n"
            "- List top 3 corners where Driver A can gain time via braking changes\n"
            "- For each corner, specify: earlier/later brake point, smoother release, "
            "trail braking, brake pressure modulation, etc.\n"
            "- Keep recommendations actionable and tied to the data\n"
            "- Consider both performance gains and consistency/safety\n"
        )
    
    def _build_user_prompt_freeform(
        self,
        driver_a: str,
        driver_b: str,
        braking_summary: BrakingSummary,
        track_name: Optional[str],
        session_label: Optional[str],
    ) -> str:
        """Build analysis prompt for pre-loaded telemetry"""
        context = f"{track_name or 'Unknown track'} | {session_label or 'Unknown session'}"
        
        return (
            f"Analyze braking performance comparing {driver_a} (Driver A) "
            f"vs {driver_b} (Driver B).\n"
            f"Context: {context}\n\n"
            f"Braking Summary:\n"
            f"- Average brake point delta: {braking_summary.avg_brake_delta}m\n"
            f"- Corners analyzed: {braking_summary.corner_count}\n"
            f"- Late braking: {braking_summary.late_brake_corners or 'None'}\n"
            f"- Early braking: {braking_summary.early_brake_corners or 'None'}\n"
            f"- Lockup risk: {braking_summary.lockup_risk_corners or 'None'}\n\n"
            f"Corner details:\n{self._format_corner_data(braking_summary.corners)}\n\n"
            "Output requirements:\n"
            "- 3 bullet key findings\n"
            "- Top 3 corners to improve\n"
            "- Actionable coaching for each corner\n"
        )
    
    def _format_corner_data(self, corners: List[Dict[str, Any]]) -> str:
        """Format corner data for LLM consumption"""
        if not corners:
            return "No corner data available"
        
        lines = []
        for c in corners:
            corner_no = c.get("corner", "?")
            brake_delta = c.get("brake_point_delta_m", 0)
            speed_delta = c.get("min_speed_delta", 0)
            
            lines.append(
                f"Corner {corner_no}: "
                f"brake_delta={brake_delta:.1f}m, "
                f"min_speed_delta={speed_delta:.1f}km/h, "
                f"pressure_A={c.get('brake_pressure_peak_a', 0):.1f}, "
                f"pressure_B={c.get('brake_pressure_peak_b', 0):.1f}"
            )
        
        return "\n".join(lines)
    
    def get_summary_stats(self, telemetry: Dict[str, Any]) -> Dict[str, Any]:
        """Get summary statistics without LLM analysis"""
        summary = self._extract_braking_summary(telemetry)
        
        return {
            "track": summary.track,
            "corner_count": summary.corner_count,
            "avg_brake_delta": summary.avg_brake_delta,
            "late_brake_count": len(summary.late_brake_corners),
            "early_brake_count": len(summary.early_brake_corners),
            "lockup_risk_count": len(summary.lockup_risk_corners),
            "max_advantage_corner": summary.max_brake_advantage_corner,
        }
    
    def _get_multi_lap_telemetry(
        self,
        year: int,
        round_num: int,
        session_type: str,
        driver_a: str,
        driver_b: str,
        lap_range: Optional[tuple[int, int]] = None,
    ) -> Dict[str, Any]:
        """
        Fetch telemetry for multiple laps.
        
        Expected return shape:
        {
            "track": "Monza",
            "driver_a": str,
            "driver_b": str,
            "laps": [
                {
                    "lap_number": 1,
                    "corners": [...corner data...],
                },
                {
                    "lap_number": 2,
                    "corners": [...corner data...],
                },
                ...
            ]
        }
        """
        return F1DataCollector.get_multi_lap_telemetry_two_drivers(
            year=year,
            round_num=round_num,
            session_type=session_type,
            driver_a=driver_a,
            driver_b=driver_b,
            lap_range=lap_range,
        )
    
    def _analyze_multi_lap_trends(
        self, multi_lap_data: Dict[str, Any]
    ) -> Dict[str, Any]:
        """
        Analyze trends across multiple laps.
        
        Returns trends per corner with consistency and degradation metrics.
        """
        laps = multi_lap_data.get("laps", [])
        if not laps:
            return {"trends": [], "overall_consistency": None}
        
        # Group by corner across all laps
        corner_data_by_corner = {}
        for lap_data in laps:
            lap_num = lap_data.get("lap_number")
            for corner in lap_data.get("corners", []):
                corner_no = corner.get("corner")
                if corner_no not in corner_data_by_corner:
                    corner_data_by_corner[corner_no] = []
                
                corner_data_by_corner[corner_no].append({
                    "lap": lap_num,
                    "brake_delta": corner.get("brake_point_delta_m"),
                    "min_speed_delta": corner.get("min_speed_delta"),
                    "brake_pressure_a": corner.get("brake_pressure_peak_a"),
                })
        
        # Analyze each corner's trend
        trends = []
        overall_std_devs = []
        
        for corner_no, corner_laps in corner_data_by_corner.items():
            brake_deltas = [
                c["brake_delta"] for c in corner_laps 
                if c["brake_delta"] is not None
            ]
            
            if len(brake_deltas) < 2:
                continue
            
            avg_delta = sum(brake_deltas) / len(brake_deltas)
            std_dev = self._calculate_std_dev(brake_deltas)
            overall_std_devs.append(std_dev)
            
            # Determine trend direction (early laps vs late laps)
            mid_point = len(brake_deltas) // 2
            early_avg = sum(brake_deltas[:mid_point]) / mid_point if mid_point > 0 else 0
            late_avg = sum(brake_deltas[mid_point:]) / (len(brake_deltas) - mid_point)
            
            trend_direction = "stable"
            if late_avg > early_avg + 1.0:
                trend_direction = "improving"  # Driver A braking later as stint progresses
            elif late_avg < early_avg - 1.0:
                trend_direction = "degrading"  # Driver A braking earlier as stint progresses
            
            # Consistency rating
            consistency_rating = "excellent"
            if std_dev > 5.0:
                consistency_rating = "inconsistent"
            elif std_dev > 3.0:
                consistency_rating = "variable"
            elif std_dev > 1.5:
                consistency_rating = "good"
            
            trends.append(
                MultiLapBrakingTrend(
                    corner=corner_no,
                    avg_brake_point_delta=round(avg_delta, 2),
                    brake_point_std_dev=round(std_dev, 2),
                    trend_direction=trend_direction,
                    lap_deltas=brake_deltas,
                    consistency_rating=consistency_rating,
                )
            )
        
        # Calculate overall consistency score (0-100, higher is better)
        if overall_std_devs:
            avg_std_dev = sum(overall_std_devs) / len(overall_std_devs)
            consistency_score = max(0, 100 - (avg_std_dev * 10))
        else:
            consistency_score = None
        
        # Identify corners with significant degradation or improvement
        degradation_corners = [
            t.corner for t in trends 
            if t.trend_direction == "degrading" and t.brake_point_std_dev > 3.0
        ]
        improvement_corners = [
            t.corner for t in trends 
            if t.trend_direction == "improving"
        ]
        
        return {
            "trends": trends,
            "overall_consistency": round(consistency_score, 1) if consistency_score else None,
            "degradation_corners": degradation_corners,
            "improvement_corners": improvement_corners,
            "total_laps_analyzed": len(laps),
        }
    
    def _calculate_std_dev(self, values: List[float]) -> float:
        """Calculate standard deviation"""
        if len(values) < 2:
            return 0.0
        
        mean = sum(values) / len(values)
        variance = sum((x - mean) ** 2 for x in values) / len(values)
        return variance ** 0.5
    
    def _build_multi_lap_prompt(
        self,
        driver_a: str,
        driver_b: str,
        multi_lap_data: Dict[str, Any],
        trend_analysis: Dict[str, Any],
    ) -> str:
        """Build prompt for multi-lap trend analysis"""
        track = multi_lap_data.get("track", "Unknown")
        total_laps = trend_analysis.get("total_laps_analyzed", 0)
        consistency = trend_analysis.get("overall_consistency")
        
        trends_summary = self._format_trend_summary(trend_analysis["trends"])
        
        return (
            f"Analyze braking trends across {total_laps} laps comparing "
            f"{driver_a} (Driver A) vs {driver_b} (Driver B).\n"
            f"Track: {track}\n\n"
            f"Overall Consistency Score: {consistency}/100\n"
            f"(Higher = more consistent braking points lap-to-lap)\n\n"
            f"Corner-by-Corner Trends:\n{trends_summary}\n\n"
            f"Degradation Corners (Driver A's performance worsens): "
            f"{trend_analysis.get('degradation_corners') or 'None'}\n"
            f"Improvement Corners (Driver A's performance improves): "
            f"{trend_analysis.get('improvement_corners') or 'None'}\n\n"
            "Output requirements:\n"
            "- Identify patterns: tire degradation, driver fatigue, track evolution\n"
            "- Highlight 3 key trends across the stint\n"
            "- List top 3 corners where consistency needs improvement\n"
            "- Recommend stint management strategies (e.g., conserve tires early, "
            "adapt braking for deg, maintain consistency in critical corners)\n"
            "- Connect braking trends to race strategy implications\n"
        )
    
    def _format_trend_summary(self, trends: List[MultiLapBrakingTrend]) -> str:
        """Format trend data for LLM consumption"""
        if not trends:
            return "No trend data available"
        
        # Sort by std_dev (most inconsistent first) for interesting corners
        sorted_trends = sorted(trends, key=lambda t: t.brake_point_std_dev, reverse=True)
        
        lines = []
        for t in sorted_trends[:15]:  # Top 15 most variable corners
            lines.append(
                f"Corner {t.corner}: avg_delta={t.avg_brake_point_delta}m, "
                f"std_dev={t.brake_point_std_dev}m, "
                f"trend={t.trend_direction}, "
                f"consistency={t.consistency_rating}"
            )
        
        return "\n".join(lines)
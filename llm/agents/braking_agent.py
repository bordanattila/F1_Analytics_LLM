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
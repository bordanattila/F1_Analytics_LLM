"""
Data processor - Transforms raw F1 data into LLM-ready formats
Creates summaries, comparisons, and structured data for analysis
"""
import pandas as pd
import json
from pathlib import Path
from typing import Dict, List, Optional, Any
from dataclasses import dataclass, asdict

from data.raw.collector import F1DataCollector

DATA_DIR = Path(__file__).parent.parent
PROCESSED_DIR = DATA_DIR / "processed"


@dataclass
class DriverSummary:
    """Processed driver summary for LLM consumption"""
    abbreviation: str
    full_name: str
    team_name: str
    team_color: str
    position: int
    lap_time: Optional[str]
    lap_time_seconds: Optional[float]
    gap_to_leader: Optional[float]
    sector1_time: Optional[float]
    sector2_time: Optional[float]
    sector3_time: Optional[float]
    full_throttle_pct: float
    heavy_braking_pct: float
    cornering_pct: float
    top_speed: Optional[float]
    avg_speed: Optional[float]


@dataclass
class SessionSummary:
    """Processed session summary for LLM consumption"""
    year: int
    round_num: int
    session_type: str
    event_name: str
    location: str
    country: str
    date: str
    drivers: List[DriverSummary]
    fastest_lap: Optional[str]
    fastest_driver: Optional[str]


class F1DataProcessor:
    """Processes raw F1 data into LLM-ready summaries"""
    
    @classmethod
    def format_lap_time(cls, timedelta) -> Optional[str]:
        """Format a timedelta to lap time string"""
        if pd.isna(timedelta):
            return None
        total_seconds = timedelta.total_seconds()
        minutes = int(total_seconds // 60)
        seconds = total_seconds % 60
        return f"{minutes}:{seconds:06.3f}"
    
    @classmethod
    def calculate_driver_stats(cls, telemetry: pd.DataFrame) -> Dict[str, float]:
        """Calculate driving stats from telemetry"""
        if telemetry is None or telemetry.empty:
            return {
                "full_throttle_pct": 0,
                "heavy_braking_pct": 0,
                "cornering_pct": 0,
                "top_speed": None,
                "avg_speed": None
            }
        
        total_points = len(telemetry)
        
        full_throttle = len(telemetry[telemetry['Throttle'] > 95]) / total_points * 100
        heavy_braking = len(telemetry[telemetry['Brake'] == True]) / total_points * 100
        cornering = len(telemetry[(telemetry['Throttle'] < 95) & (telemetry['Brake'] == False)]) / total_points * 100
        
        return {
            "full_throttle_pct": round(full_throttle, 1),
            "heavy_braking_pct": round(heavy_braking, 1),
            "cornering_pct": round(cornering, 1),
            "top_speed": float(telemetry['Speed'].max()) if 'Speed' in telemetry else None,
            "avg_speed": float(telemetry['Speed'].mean()) if 'Speed' in telemetry else None
        }
    
    @classmethod
    def process_driver(cls, year: int, round_num: int, session_type: str,
                       driver_row: pd.Series, leader_time: Optional[float] = None) -> DriverSummary:
        """Process a single driver's data into a summary"""
        driver = driver_row['Abbreviation']
        
        # Get fastest lap
        fastest_lap = F1DataCollector.get_fastest_lap(year, round_num, session_type, driver)
        
        lap_time = None
        lap_time_seconds = None
        sector1 = None
        sector2 = None
        sector3 = None
        
        if fastest_lap is not None:
            if pd.notna(fastest_lap['LapTime']):
                lap_time = cls.format_lap_time(fastest_lap['LapTime'])
                lap_time_seconds = fastest_lap['LapTime'].total_seconds()
            if pd.notna(fastest_lap['Sector1Time']):
                sector1 = fastest_lap['Sector1Time'].total_seconds()
            if pd.notna(fastest_lap['Sector2Time']):
                sector2 = fastest_lap['Sector2Time'].total_seconds()
            if pd.notna(fastest_lap['Sector3Time']):
                sector3 = fastest_lap['Sector3Time'].total_seconds()
        
        # Calculate gap to leader
        gap = None
        if lap_time_seconds and leader_time:
            gap = round(lap_time_seconds - leader_time, 3)
        
        # Get telemetry stats
        telemetry = F1DataCollector.get_lap_telemetry(year, round_num, session_type, driver)
        stats = cls.calculate_driver_stats(telemetry)
        
        return DriverSummary(
            abbreviation=str(driver) if pd.notna(driver) else "",
            full_name=str(driver_row['FullName']) if pd.notna(driver_row['FullName']) else "",
            team_name=str(driver_row['TeamName']) if pd.notna(driver_row['TeamName']) else "",
            team_color=str(driver_row['TeamColor']) if pd.notna(driver_row['TeamColor']) else "FFFFFF",
            position=int(driver_row['Position']) if pd.notna(driver_row['Position']) else 0,
            lap_time=lap_time,
            lap_time_seconds=lap_time_seconds,
            gap_to_leader=gap,
            sector1_time=sector1,
            sector2_time=sector2,
            sector3_time=sector3,
            full_throttle_pct=stats['full_throttle_pct'],
            heavy_braking_pct=stats['heavy_braking_pct'],
            cornering_pct=stats['cornering_pct'],
            top_speed=stats['top_speed'],
            avg_speed=stats['avg_speed']
        )
    
    @classmethod
    def process_session(cls, year: int, round_num: int, session_type: str = 'Q') -> SessionSummary:
        """Process an entire session into a summary"""
        session = F1DataCollector.load_session(year, round_num, session_type)
        results = session.results
        
        # Sort by position
        results = results.sort_values('Position')
        
        # Get leader time for gap calculation
        leader_time = None
        if not results.empty:
            leader_driver = results.iloc[0]['Abbreviation']
            leader_lap = F1DataCollector.get_fastest_lap(year, round_num, session_type, leader_driver)
            if leader_lap is not None and pd.notna(leader_lap['LapTime']):
                leader_time = leader_lap['LapTime'].total_seconds()
        
        # Process each driver
        driver_summaries = []
        for _, row in results.iterrows():
            if pd.notna(row['Abbreviation']):
                summary = cls.process_driver(year, round_num, session_type, row, leader_time)
                driver_summaries.append(summary)
        
        # Find fastest lap
        fastest_lap = None
        fastest_driver = None
        if driver_summaries:
            valid_laps = [d for d in driver_summaries if d.lap_time_seconds]
            if valid_laps:
                fastest = min(valid_laps, key=lambda x: x.lap_time_seconds)
                fastest_lap = fastest.lap_time
                fastest_driver = fastest.full_name
        
        return SessionSummary(
            year=year,
            round_num=round_num,
            session_type=session_type,
            event_name=session.event['EventName'],
            location=session.event['Location'],
            country=session.event['Country'],
            date=str(session.date),
            drivers=driver_summaries,
            fastest_lap=fastest_lap,
            fastest_driver=fastest_driver
        )
    
    @classmethod
    def generate_llm_summary(cls, session_summary: SessionSummary) -> str:
        """Generate a natural language summary for LLM context"""
        lines = [
            f"# {session_summary.event_name} - {session_summary.session_type}",
            f"**Location:** {session_summary.location}, {session_summary.country}",
            f"**Date:** {session_summary.date}",
            f"**Fastest Lap:** {session_summary.fastest_lap} by {session_summary.fastest_driver}",
            "",
            "## Results",
            ""
        ]
        
        for driver in session_summary.drivers:
            gap_str = f"+{driver.gap_to_leader:.3f}s" if driver.gap_to_leader else "-"
            lines.append(
                f"P{driver.position}: {driver.full_name} ({driver.team_name}) - "
                f"{driver.lap_time or 'No time'} | Gap: {gap_str} | "
                f"Throttle: {driver.full_throttle_pct}% | Braking: {driver.heavy_braking_pct}%"
            )
        
        return "\n".join(lines)
    
    @classmethod
    def save_processed_data(cls, year: int, round_num: int, session_type: str = 'Q',
                            output_dir: Optional[Path] = None) -> Dict[str, Path]:
        """Save processed data to files"""
        if output_dir is None:
            output_dir = PROCESSED_DIR / f"{year}" / f"round_{round_num}" / session_type
        
        output_dir.mkdir(parents=True, exist_ok=True)
        
        saved_files = {}
        
        # Process session
        session_summary = cls.process_session(year, round_num, session_type)
        
        # Save as JSON
        json_path = output_dir / "session_summary.json"
        with open(json_path, 'w') as f:
            # Convert dataclass to dict
            data = asdict(session_summary)
            json.dump(data, f, indent=2)
        saved_files['json'] = json_path
        
        # Save LLM summary as markdown
        llm_summary = cls.generate_llm_summary(session_summary)
        md_path = output_dir / "llm_summary.md"
        with open(md_path, 'w') as f:
            f.write(llm_summary)
        saved_files['markdown'] = md_path
        
        # Save driver comparison as CSV
        drivers_df = pd.DataFrame([asdict(d) for d in session_summary.drivers])
        csv_path = output_dir / "driver_comparison.csv"
        drivers_df.to_csv(csv_path, index=False)
        saved_files['csv'] = csv_path
        
        return saved_files


# CLI for running data processing
if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Process F1 session data for LLM")
    parser.add_argument("--year", type=int, required=True, help="Season year")
    parser.add_argument("--round", type=int, required=True, help="Round number")
    parser.add_argument("--session", type=str, default="Q", 
                        help="Session type (Q, R, S, FP1, FP2, FP3)")
    
    args = parser.parse_args()
    
    print(f"Processing data for {args.year} Round {args.round} - {args.session}")
    saved = F1DataProcessor.save_processed_data(args.year, args.round, args.session)
    
    print("Saved files:")
    for name, path in saved.items():
        print(f"  {name}: {path}")


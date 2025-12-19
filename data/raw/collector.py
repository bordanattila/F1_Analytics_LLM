"""
Raw data collector - Fetches telemetry and session data from FastF1
Saves raw data to data/raw/ directory
"""
import fastf1 as f1
import pandas as pd
import os
import json
from pathlib import Path
from typing import Optional, Dict, Any, List

# Set up paths
DATA_DIR = Path(__file__).parent.parent
RAW_DIR = DATA_DIR / "raw"
CACHE_DIR = Path("/tmp/fastf1_cache")

# Ensure cache directory exists
CACHE_DIR.mkdir(parents=True, exist_ok=True)
f1.Cache.enable_cache(str(CACHE_DIR))


class F1DataCollector:
    """Collects raw F1 data from FastF1 API"""
    
    _session_cache: Dict[str, Any] = {}
    
    @classmethod
    def get_session_key(cls, year: int, round_num: int, session_type: str) -> str:
        """Generate a unique key for session caching"""
        return f"{year}_{round_num}_{session_type}"
    
    @classmethod
    def load_session(cls, year: int, round_num: int, session_type: str = 'Q'):
        """Load a session from FastF1 (with in-memory caching)"""
        key = cls.get_session_key(year, round_num, session_type)
        
        if key not in cls._session_cache:
            session = f1.get_session(year, round_num, session_type)
            session.load()
            cls._session_cache[key] = session
        
        return cls._session_cache[key]
    
    @classmethod
    def get_event_schedule(cls, year: int) -> pd.DataFrame:
        """Get the full event schedule for a year as DataFrame"""
        return f1.get_event_schedule(year)
    
    @classmethod
    def get_session_results(cls, year: int, round_num: int, session_type: str = 'Q') -> pd.DataFrame:
        """Get session results (driver standings) as DataFrame"""
        session = cls.load_session(year, round_num, session_type)
        return session.results
    
    @classmethod
    def get_session_laps(cls, year: int, round_num: int, session_type: str = 'Q') -> pd.DataFrame:
        """Get all laps from a session as DataFrame"""
        session = cls.load_session(year, round_num, session_type)
        return session.laps
    
    @classmethod
    def get_driver_laps(cls, year: int, round_num: int, session_type: str, 
                        driver: str) -> pd.DataFrame:
        """Get all laps for a specific driver"""
        session = cls.load_session(year, round_num, session_type)
        return session.laps.pick_driver(driver)
    
    @classmethod
    def get_fastest_lap(cls, year: int, round_num: int, session_type: str, 
                        driver: str) -> Optional[pd.Series]:
        """Get the fastest lap for a driver"""
        driver_laps = cls.get_driver_laps(year, round_num, session_type, driver)
        if driver_laps.empty:
            return None
        fastest = driver_laps.pick_fastest()
        return fastest if not fastest.empty else None
    
    @classmethod
    def get_lap_telemetry(cls, year: int, round_num: int, session_type: str,
                          driver: str, lap_number: Optional[int] = None) -> Optional[pd.DataFrame]:
        """
        Get telemetry data for a driver's lap
        If lap_number is None, returns telemetry for fastest lap
        """
        session = cls.load_session(year, round_num, session_type)
        driver_laps = session.laps.pick_driver(driver)
        
        if driver_laps.empty:
            return None
        
        if lap_number:
            lap = driver_laps[driver_laps['LapNumber'] == lap_number]
            if lap.empty:
                return None
            lap = lap.iloc[0]
        else:
            lap = driver_laps.pick_fastest()
            if lap.empty:
                return None
        
        telemetry = lap.get_telemetry()
        telemetry = telemetry.add_distance()
        return telemetry
    
    @classmethod
    def save_session_data(cls, year: int, round_num: int, session_type: str,
                          output_dir: Optional[Path] = None) -> Dict[str, Path]:
        """
        Save all session data to CSV files
        Returns dict of saved file paths
        """
        if output_dir is None:
            output_dir = RAW_DIR / f"{year}" / f"round_{round_num}" / session_type
        
        output_dir.mkdir(parents=True, exist_ok=True)
        
        saved_files = {}
        
        # Save results
        results = cls.get_session_results(year, round_num, session_type)
        results_path = output_dir / "results.csv"
        results.to_csv(results_path, index=False)
        saved_files['results'] = results_path
        
        # Save laps
        laps = cls.get_session_laps(year, round_num, session_type)
        laps_path = output_dir / "laps.csv"
        # Convert timedelta columns to seconds for CSV storage
        laps_export = laps.copy()
        for col in ['LapTime', 'Sector1Time', 'Sector2Time', 'Sector3Time']:
            if col in laps_export.columns:
                laps_export[col] = laps_export[col].apply(
                    lambda x: x.total_seconds() if pd.notna(x) else None
                )
        laps_export.to_csv(laps_path, index=False)
        saved_files['laps'] = laps_path
        
        # Save telemetry for each driver's fastest lap
        telemetry_dir = output_dir / "telemetry"
        telemetry_dir.mkdir(exist_ok=True)
        
        for _, row in results.iterrows():
            driver = row['Abbreviation']
            if pd.isna(driver):
                continue
            
            tel = cls.get_lap_telemetry(year, round_num, session_type, driver)
            if tel is not None:
                tel_path = telemetry_dir / f"{driver}_fastest.csv"
                tel.to_csv(tel_path, index=False)
                saved_files[f'telemetry_{driver}'] = tel_path
        
        # Save metadata
        session = cls.load_session(year, round_num, session_type)
        metadata = {
            "year": year,
            "round": round_num,
            "session_type": session_type,
            "event_name": session.event['EventName'],
            "location": session.event['Location'],
            "country": session.event['Country'],
            "date": str(session.date)
        }
        metadata_path = output_dir / "metadata.json"
        with open(metadata_path, 'w') as f:
            json.dump(metadata, f, indent=2)
        saved_files['metadata'] = metadata_path
        
        return saved_files


# CLI for running data collection
if __name__ == "__main__":
    import argparse
    
    parser = argparse.ArgumentParser(description="Collect F1 session data")
    parser.add_argument("--year", type=int, required=True, help="Season year")
    parser.add_argument("--round", type=int, required=True, help="Round number")
    parser.add_argument("--session", type=str, default="Q", 
                        help="Session type (Q, R, S, FP1, FP2, FP3)")
    
    args = parser.parse_args()
    
    print(f"Collecting data for {args.year} Round {args.round} - {args.session}")
    saved = F1DataCollector.save_session_data(args.year, args.round, args.session)
    
    print("Saved files:")
    for name, path in saved.items():
        print(f"  {name}: {path}")


"""
FastAPI data service - Thin wrapper around data modules
Serves processed F1 data to the frontend via API
"""
import pandas as pd
from typing import Optional, Dict, Any, List

from data.raw.collector import F1DataCollector
from data.processed.processor import F1DataProcessor


class F1DataService:
    """Service layer for API - wraps data collection and processing"""
    
    @classmethod
    def get_session(cls, year: int, round_num: int, session_type: str = 'Q'):
        """Load and return a session"""
        return F1DataCollector.load_session(year, round_num, session_type)
    
    @classmethod
    def get_circuit_corners(cls, year: int, round_num: int, session_type: str = 'Q') -> List[Dict]:
        """Get corner/turn positions for the circuit"""
        session = F1DataCollector.load_session(year, round_num, session_type)
        try:
            circuit_info = session.get_circuit_info()
            corners = []
            for _, corner in circuit_info.corners.iterrows():
                corners.append({
                    "number": int(corner['Number']),
                    "distance": float(corner['Distance']) if pd.notna(corner['Distance']) else 0,
                    "letter": str(corner['Letter']) if pd.notna(corner.get('Letter')) else "",
                    "x": float(corner['X']) if pd.notna(corner['X']) else 0,
                    "y": float(corner['Y']) if pd.notna(corner['Y']) else 0,
                    "angle": float(corner['Angle']) if pd.notna(corner['Angle']) else 0,
                })
            return corners
        except Exception:
            return []
    
    @classmethod
    def get_track_map(cls, year: int, round_num: int, session_type: str = 'Q') -> Dict:
        """Get track map data including position coordinates and circuit info"""
        session = F1DataCollector.load_session(year, round_num, session_type)
        
        try:
            circuit_info = session.get_circuit_info()
            rotation = float(circuit_info.rotation) if circuit_info.rotation else 0
        except Exception:
            rotation = 0
        
        # Get track position from fastest lap telemetry
        try:
            laps = session.laps
            fastest_lap = laps.pick_fastest()
            if fastest_lap.empty:
                return {"error": "No lap data available"}
            
            pos = fastest_lap.get_pos_data()
            if pos is None or pos.empty:
                return {"error": "No position data available"}
            
            # Sample every 10th point for performance
            sampled = pos.iloc[::10]
            
            track_points = []
            for _, row in sampled.iterrows():
                if pd.notna(row['X']) and pd.notna(row['Y']):
                    track_points.append({
                        "x": float(row['X']),
                        "y": float(row['Y']),
                    })
            
            # Get corners with positions
            corners = cls.get_circuit_corners(year, round_num, session_type)
            
            return {
                "track_points": track_points,
                "corners": corners,
                "rotation": rotation,
            }
        except Exception as e:
            return {"error": str(e)}
    
    @classmethod
    def get_event_schedule(cls, year: int) -> List[Dict]:
        """Get the event schedule for a year"""
        schedule = F1DataCollector.get_event_schedule(year)
        events = []
        
        for _, row in schedule.iterrows():
            if pd.notna(row['RoundNumber']) and row['RoundNumber'] > 0:
                events.append({
                    "round": int(row['RoundNumber']),
                    "country": str(row['Country']) if pd.notna(row['Country']) else "",
                    "location": str(row['Location']) if pd.notna(row['Location']) else "",
                    "event_name": str(row['EventName']) if pd.notna(row['EventName']) else "",
                    "event_date": str(row['EventDate']) if pd.notna(row['EventDate']) else "",
                })
        
        return events
    
    @classmethod
    def get_drivers(cls, year: int, round_num: int, session_type: str = 'Q') -> List[Dict]:
        """Get drivers from a session"""
        results = F1DataCollector.get_session_results(year, round_num, session_type)
        
        drivers = []
        for _, row in results.iterrows():
            drivers.append({
                "driver_number": str(row['DriverNumber']) if pd.notna(row['DriverNumber']) else "",
                "broadcast_name": str(row['BroadcastName']) if pd.notna(row['BroadcastName']) else "",
                "abbreviation": str(row['Abbreviation']) if pd.notna(row['Abbreviation']) else "",
                "driver_id": str(row['DriverId']) if pd.notna(row['DriverId']) else "",
                "team_name": str(row['TeamName']) if pd.notna(row['TeamName']) else "",
                "team_color": str(row['TeamColor']) if pd.notna(row['TeamColor']) else "FFFFFF",
                "first_name": str(row['FirstName']) if pd.notna(row['FirstName']) else "",
                "last_name": str(row['LastName']) if pd.notna(row['LastName']) else "",
                "full_name": str(row['FullName']) if pd.notna(row['FullName']) else "",
                "headshot_url": str(row['HeadshotUrl']) if pd.notna(row['HeadshotUrl']) else "",
                "country_code": str(row['CountryCode']) if pd.notna(row['CountryCode']) else "",
                "position": int(row['Position']) if pd.notna(row['Position']) else 0,
            })
        
        return sorted(drivers, key=lambda x: x['position'] if x['position'] > 0 else 999)
    
    @classmethod
    def get_driver_fastest_lap(cls, year: int, round_num: int, session_type: str, 
                                driver: str) -> Optional[Dict]:
        """Get fastest lap data for a driver"""
        fastest = F1DataCollector.get_fastest_lap(year, round_num, session_type, driver)
        
        if fastest is None:
            return None
        
        lap_time = fastest['LapTime']
        lap_time_str = F1DataProcessor.format_lap_time(lap_time)
        
        return {
            "driver": str(fastest['Driver']) if pd.notna(fastest['Driver']) else "",
            "lap_time": lap_time_str or "",
            "lap_time_seconds": lap_time.total_seconds() if pd.notna(lap_time) else None,
            "lap_number": int(fastest['LapNumber']) if pd.notna(fastest['LapNumber']) else 0,
            "sector1_time": fastest['Sector1Time'].total_seconds() if pd.notna(fastest['Sector1Time']) else None,
            "sector2_time": fastest['Sector2Time'].total_seconds() if pd.notna(fastest['Sector2Time']) else None,
            "sector3_time": fastest['Sector3Time'].total_seconds() if pd.notna(fastest['Sector3Time']) else None,
            "speed_i1": float(fastest['SpeedI1']) if pd.notna(fastest['SpeedI1']) else None,
            "speed_i2": float(fastest['SpeedI2']) if pd.notna(fastest['SpeedI2']) else None,
            "speed_fl": float(fastest['SpeedFL']) if pd.notna(fastest['SpeedFL']) else None,
            "speed_st": float(fastest['SpeedST']) if pd.notna(fastest['SpeedST']) else None,
            "compound": str(fastest['Compound']) if pd.notna(fastest['Compound']) else "",
        }
    
    @classmethod
    def get_driver_stats(cls, year: int, round_num: int, session_type: str, 
                         driver: str) -> Dict:
        """Get driver stats (throttle %, braking %, etc.)"""
        telemetry = F1DataCollector.get_lap_telemetry(year, round_num, session_type, driver)
        stats = F1DataProcessor.calculate_driver_stats(telemetry)
        
        return {
            "full_throttle": stats['full_throttle_pct'],
            "heavy_braking": stats['heavy_braking_pct'],
            "cornering": stats['cornering_pct'],
        }
    
    @classmethod
    def get_telemetry_comparison(cls, year: int, round_num: int, session_type: str,
                                  driver1: str, driver2: str) -> Dict:
        """Get telemetry comparison between two drivers"""
        tel1 = F1DataCollector.get_lap_telemetry(year, round_num, session_type, driver1)
        tel2 = F1DataCollector.get_lap_telemetry(year, round_num, session_type, driver2)
        
        if tel1 is None or tel2 is None:
            return {"error": "Could not find telemetry for one or both drivers"}
        
        # Resample to common distance points
        max_distance = min(tel1['Distance'].max(), tel2['Distance'].max())
        distances = list(range(0, int(max_distance), 10))
        
        def sample_telemetry(tel, distances):
            result = []
            for d in distances:
                closest_idx = (tel['Distance'] - d).abs().idxmin()
                row = tel.loc[closest_idx]
                result.append({
                    "distance": d,
                    "speed": float(row['Speed']) if pd.notna(row['Speed']) else 0,
                    "throttle": float(row['Throttle']) if pd.notna(row['Throttle']) else 0,
                    "brake": bool(row['Brake']) if pd.notna(row['Brake']) else False,
                    "gear": int(row['nGear']) if pd.notna(row['nGear']) else 0,
                    "rpm": float(row['RPM']) if pd.notna(row['RPM']) else 0,
                    "drs": int(row['DRS']) if pd.notna(row['DRS']) else 0,
                })
            return result
        
        tel1_sampled = sample_telemetry(tel1, distances)
        tel2_sampled = sample_telemetry(tel2, distances)
        
        # Calculate delta
        delta = []
        cumulative = 0
        for i, d in enumerate(distances):
            speed1 = tel1_sampled[i]['speed'] if tel1_sampled[i]['speed'] > 0 else 1
            speed2 = tel2_sampled[i]['speed'] if tel2_sampled[i]['speed'] > 0 else 1
            time_diff = (10 / speed2 - 10 / speed1) * 3.6
            cumulative += time_diff
            delta.append({
                "distance": d,
                "delta": time_diff,
                "cumulative_delta": cumulative
            })
        
        return {
            "driver1": driver1,
            "driver2": driver2,
            "telemetry1": tel1_sampled,
            "telemetry2": tel2_sampled,
            "delta": delta,
            "total_distance": max_distance
        }
    
    @classmethod
    def get_session_summary(cls, year: int, round_num: int, session_type: str = 'Q') -> Dict:
        """Get full session summary for LLM consumption"""
        from dataclasses import asdict
        summary = F1DataProcessor.process_session(year, round_num, session_type)
        return asdict(summary)
    
    @classmethod
    def get_tyre_info(cls, year: int, round_num: int, session_type: str, driver: str) -> Optional[Dict]:
        """Get tyre information for a driver's fastest lap"""
        fastest = F1DataCollector.get_fastest_lap(year, round_num, session_type, driver)
        
        if fastest is None:
            return None
        
        # Get compound and tyre life from the lap data
        compound = str(fastest['Compound']) if pd.notna(fastest.get('Compound')) else "UNKNOWN"
        tyre_life = int(fastest['TyreLife']) if pd.notna(fastest.get('TyreLife')) else 0
        lap_number = int(fastest['LapNumber']) if pd.notna(fastest.get('LapNumber')) else 0
        
        # Determine compound color
        compound_colors = {
            "SOFT": "#FF3333",
            "MEDIUM": "#FFF200", 
            "HARD": "#EBEBEB",
            "INTERMEDIATE": "#43B02A",
            "WET": "#0067AD",
        }
        compound_color = compound_colors.get(compound.upper(), "#888888")
        
        return {
            "compound": compound,
            "compound_color": compound_color,
            "tyre_life": tyre_life,
            "lap_number": lap_number,
        }
    
    @classmethod
    def get_corner_analysis(cls, year: int, round_num: int, session_type: str,
                            driver1: str, driver2: str) -> Dict:
        """
        Get corner-by-corner breakdown comparing two drivers.
        Returns per-corner: delta time, entry/min/exit speeds, brake/throttle points, coast time
        """
        import numpy as np
        
        tel1 = F1DataCollector.get_lap_telemetry(year, round_num, session_type, driver1)
        tel2 = F1DataCollector.get_lap_telemetry(year, round_num, session_type, driver2)
        corners = cls.get_circuit_corners(year, round_num, session_type)
        
        if tel1 is None or tel2 is None or not corners:
            return {"error": "Could not load data", "corners": []}
        
        def analyze_corner_segment(tel_df, corner_dist, prev_dist, next_dist):
            """Analyze telemetry through a corner segment"""
            # Define corner zone: 150m before to 100m after corner apex
            entry_dist = max(prev_dist, corner_dist - 150)
            exit_dist = min(next_dist, corner_dist + 100)
            
            segment = tel_df[(tel_df['Distance'] >= entry_dist) & (tel_df['Distance'] <= exit_dist)]
            
            if segment.empty:
                return None
            
            # Entry speed (start of segment)
            entry_speed = float(segment.iloc[0]['Speed']) if pd.notna(segment.iloc[0]['Speed']) else 0
            
            # Min speed (apex)
            min_speed = float(segment['Speed'].min()) if not segment['Speed'].isna().all() else 0
            min_idx = segment['Speed'].idxmin()
            apex_distance = float(segment.loc[min_idx, 'Distance']) if pd.notna(min_idx) else corner_dist
            
            # Exit speed (end of segment)
            exit_speed = float(segment.iloc[-1]['Speed']) if pd.notna(segment.iloc[-1]['Speed']) else 0
            
            # Brake start - first point where Brake > 0 (or throttle drops significantly)
            braking = segment[segment['Brake'] == True] if 'Brake' in segment.columns else pd.DataFrame()
            brake_start_dist = float(braking.iloc[0]['Distance']) if not braking.empty else None
            
            # Brake release - last point where brake is applied
            brake_release_dist = float(braking.iloc[-1]['Distance']) if not braking.empty else None
            
            # Throttle pickup - first point after apex where throttle > 50%
            post_apex = segment[segment['Distance'] >= apex_distance]
            throttle_pickup = post_apex[post_apex['Throttle'] > 50]
            throttle_pickup_dist = float(throttle_pickup.iloc[0]['Distance']) if not throttle_pickup.empty else None
            
            # Coast time - time where neither throttle (>20%) nor brake
            coasting = segment[(segment['Throttle'] < 20) & (segment['Brake'] == False)]
            if not coasting.empty and len(segment) > 1:
                # Estimate time from distance and speed
                coast_distances = coasting['Distance'].diff().fillna(0).sum()
                avg_coast_speed = coasting['Speed'].mean() if not coasting['Speed'].isna().all() else 100
                coast_time = (coast_distances / (avg_coast_speed / 3.6)) if avg_coast_speed > 0 else 0
            else:
                coast_time = 0
            
            # Calculate segment time (for delta calculation)
            if len(segment) > 1:
                speeds = segment['Speed'].values
                distances = segment['Distance'].diff().fillna(10).values
                # time = distance / speed (convert km/h to m/s)
                segment_time = sum(d / max(s / 3.6, 1) for d, s in zip(distances, speeds))
            else:
                segment_time = 0
            
            return {
                "entry_speed": round(entry_speed, 1),
                "min_speed": round(min_speed, 1),
                "exit_speed": round(exit_speed, 1),
                "apex_distance": round(apex_distance, 0),
                "brake_start": round(brake_start_dist, 0) if brake_start_dist else None,
                "brake_release": round(brake_release_dist, 0) if brake_release_dist else None,
                "throttle_pickup": round(throttle_pickup_dist, 0) if throttle_pickup_dist else None,
                "coast_time": round(coast_time, 3),
                "segment_time": segment_time,
                "entry_dist": entry_dist,
                "exit_dist": exit_dist,
            }
        
        corner_data = []
        sorted_corners = sorted(corners, key=lambda c: c['distance'])
        max_dist = min(tel1['Distance'].max(), tel2['Distance'].max())
        
        for i, corner in enumerate(sorted_corners):
            # Determine segment boundaries
            prev_dist = sorted_corners[i-1]['distance'] if i > 0 else 0
            next_dist = sorted_corners[i+1]['distance'] if i < len(sorted_corners) - 1 else max_dist
            
            analysis1 = analyze_corner_segment(tel1, corner['distance'], prev_dist, next_dist)
            analysis2 = analyze_corner_segment(tel2, corner['distance'], prev_dist, next_dist)
            
            if analysis1 and analysis2:
                # Calculate time delta through this corner
                delta_time = analysis2['segment_time'] - analysis1['segment_time']
                
                corner_data.append({
                    "corner": corner['number'],
                    "corner_letter": corner.get('letter', ''),
                    "distance": corner['distance'],
                    "delta_time": round(delta_time, 3),
                    "driver1": {
                        "entry_speed": analysis1['entry_speed'],
                        "min_speed": analysis1['min_speed'],
                        "exit_speed": analysis1['exit_speed'],
                        "brake_start": analysis1['brake_start'],
                        "brake_release": analysis1['brake_release'],
                        "throttle_pickup": analysis1['throttle_pickup'],
                        "coast_time": analysis1['coast_time'],
                    },
                    "driver2": {
                        "entry_speed": analysis2['entry_speed'],
                        "min_speed": analysis2['min_speed'],
                        "exit_speed": analysis2['exit_speed'],
                        "brake_start": analysis2['brake_start'],
                        "brake_release": analysis2['brake_release'],
                        "throttle_pickup": analysis2['throttle_pickup'],
                        "coast_time": analysis2['coast_time'],
                    },
                    "entry_dist": analysis1['entry_dist'],
                    "exit_dist": analysis1['exit_dist'],
                })
        
        return {
            "corners": corner_data,
            "driver1": driver1,
            "driver2": driver2,
        }

"""
Pre-computes a structured analysis summary for a driver pair.
Results are cached to avoid redundant data fetches on every LLM call.
"""
import logging
from typing import Any, Dict

from backend.services import analysis_cache
from backend.services.f1_data import F1DataService

logger = logging.getLogger(__name__)


def compute_summary(
    year: int,
    round_num: int,
    session_type: str,
    driver1: str,
    driver2: str,
) -> Dict[str, Any]:
    """
    Return a structured analysis summary for the given session and driver pair.
    Computes once then serves from cache for up to 30 minutes.
    """
    ctx = {"year": year, "round": round_num, "session_type": session_type, "driver1": driver1, "driver2": driver2}
    cached = analysis_cache.get(year, round_num, session_type, driver1, driver2)
    if cached is not None:
        logger.info("Analysis summary cache hit", extra=ctx)
        return cached

    logger.info("Computing analysis summary", extra=ctx)
    session = F1DataService.get_session(year, round_num, session_type)
    drivers = F1DataService.get_drivers(year, round_num, session_type)

    d1_info = next((d for d in drivers if d["abbreviation"] == driver1), {})
    d2_info = next((d for d in drivers if d["abbreviation"] == driver2), {})

    d1_lap = F1DataService.get_driver_fastest_lap(year, round_num, session_type, driver1) or {}
    d2_lap = F1DataService.get_driver_fastest_lap(year, round_num, session_type, driver2) or {}
    d1_stats = F1DataService.get_driver_stats(year, round_num, session_type, driver1) or {}
    d2_stats = F1DataService.get_driver_stats(year, round_num, session_type, driver2) or {}
    d1_tyre = F1DataService.get_tyre_info(year, round_num, session_type, driver1) or {}
    d2_tyre = F1DataService.get_tyre_info(year, round_num, session_type, driver2) or {}
    corner_result = F1DataService.get_corner_analysis(year, round_num, session_type, driver1, driver2)

    # --- Lap time deltas (positive = driver1 faster) ---
    d1_lap_s = d1_lap.get("lap_time_seconds")
    d2_lap_s = d2_lap.get("lap_time_seconds")

    def _safe_sub(a, b):
        return round(a - b, 3) if a is not None and b is not None else None

    gap = _safe_sub(d2_lap_s, d1_lap_s)           # positive = d1 faster
    s1_delta = _safe_sub(d2_lap.get("sector1_time"), d1_lap.get("sector1_time"))
    s2_delta = _safe_sub(d2_lap.get("sector2_time"), d1_lap.get("sector2_time"))
    s3_delta = _safe_sub(d2_lap.get("sector3_time"), d1_lap.get("sector3_time"))

    # --- Per-corner deltas ---
    corners_out = []
    late_brake_corners: list[int] = []
    early_brake_corners: list[int] = []
    brake_deltas: list[float] = []

    for c in corner_result.get("corners", []):
        d1c = c["driver1"]
        d2c = c["driver2"]

        # brake_point_delta: positive = d1 brakes later (more aggressive)
        brake_delta = None
        if d1c.get("brake_start") is not None and d2c.get("brake_start") is not None:
            brake_delta = round(d1c["brake_start"] - d2c["brake_start"], 1)
            brake_deltas.append(brake_delta)
            if brake_delta > 3:
                late_brake_corners.append(c["corner"])
            elif brake_delta < -3:
                early_brake_corners.append(c["corner"])

        # throttle_pickup_delta: positive = d1 picks up throttle earlier (better exit)
        throttle_delta = None
        if d1c.get("throttle_pickup") is not None and d2c.get("throttle_pickup") is not None:
            throttle_delta = round(d2c["throttle_pickup"] - d1c["throttle_pickup"], 1)

        corners_out.append({
            "number": c["corner"],
            "distance": round(c["distance"], 0),
            "time_delta": c["delta_time"],          # positive = driver1 faster
            "entry_speed_delta": round(d1c["entry_speed"] - d2c["entry_speed"], 1),
            "apex_speed_delta": round(d1c["min_speed"] - d2c["min_speed"], 1),
            "exit_speed_delta": round(d1c["exit_speed"] - d2c["exit_speed"], 1),
            "brake_point_delta": brake_delta,       # positive = d1 brakes later
            "throttle_pickup_delta": throttle_delta,# positive = d1 picks up earlier
            "coast_time_delta": round(d1c["coast_time"] - d2c["coast_time"], 3),
        })

    avg_brake_delta = (
        round(sum(brake_deltas) / len(brake_deltas), 1) if brake_deltas else None
    )

    summary = {
        "session": {
            "event": session.event["EventName"],
            "session": session.name,
            "date": str(session.date),
        },
        "driver1": {
            "code": driver1,
            "name": d1_info.get("full_name", driver1),
            "team": d1_info.get("team_name", ""),
            "position": d1_info.get("position", 0),
        },
        "driver2": {
            "code": driver2,
            "name": d2_info.get("full_name", driver2),
            "team": d2_info.get("team_name", ""),
            "position": d2_info.get("position", 0),
        },
        "lap_times": {
            "driver1": {
                "formatted": d1_lap.get("lap_time", "N/A"),
                "seconds": d1_lap_s,
                "s1": d1_lap.get("sector1_time"),
                "s2": d1_lap.get("sector2_time"),
                "s3": d1_lap.get("sector3_time"),
            },
            "driver2": {
                "formatted": d2_lap.get("lap_time", "N/A"),
                "seconds": d2_lap_s,
                "s1": d2_lap.get("sector1_time"),
                "s2": d2_lap.get("sector2_time"),
                "s3": d2_lap.get("sector3_time"),
            },
            "gap": gap,
            "s1_delta": s1_delta,
            "s2_delta": s2_delta,
            "s3_delta": s3_delta,
        },
        "driving_style": {
            "driver1": d1_stats,
            "driver2": d2_stats,
        },
        "top_speeds": {
            "driver1": d1_lap.get("speed_st"),
            "driver2": d2_lap.get("speed_st"),
        },
        "tyres": {
            "driver1": {
                "compound": d1_tyre.get("compound", "UNKNOWN"),
                "life": d1_tyre.get("tyre_life", 0),
            },
            "driver2": {
                "compound": d2_tyre.get("compound", "UNKNOWN"),
                "life": d2_tyre.get("tyre_life", 0),
            },
        },
        "corners": corners_out,
        "braking_insights": {
            "late_brake_corners": late_brake_corners,   # d1 brakes later
            "early_brake_corners": early_brake_corners, # d1 brakes earlier
            "avg_brake_delta": avg_brake_delta,
        },
    }

    analysis_cache.put(year, round_num, session_type, driver1, driver2, summary)
    logger.info("Analysis summary computed and cached", extra={**ctx, "corner_count": len(corners_out)})
    return summary

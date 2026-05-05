"""
Driver-related API routes
"""
import logging
from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional
from pydantic import BaseModel
from backend.services.f1_data import F1DataService

router = APIRouter()
logger = logging.getLogger(__name__)


class DriverResponse(BaseModel):
    driver_number: str
    broadcast_name: str
    abbreviation: str
    driver_id: str
    team_name: str
    team_color: str
    first_name: str
    last_name: str
    full_name: str
    headshot_url: str
    country_code: str
    position: int


class DriverLapResponse(BaseModel):
    driver: str
    lap_time: str
    lap_time_seconds: Optional[float]
    lap_number: int
    sector1_time: Optional[float]
    sector2_time: Optional[float]
    sector3_time: Optional[float]
    speed_i1: Optional[float]
    speed_i2: Optional[float]
    speed_fl: Optional[float]
    speed_st: Optional[float]
    compound: str


class DriverStatsResponse(BaseModel):
    full_throttle: float
    heavy_braking: float
    cornering: float


@router.get("/", response_model=List[DriverResponse])
async def get_drivers(
    year: int = Query(..., description="Year of the session"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type")
):
    """Get all drivers from a session"""
    try:
        return F1DataService.get_drivers(year, round, session_type)
    except Exception as e:
        logger.error(
            "Failed to fetch drivers",
            extra={"year": year, "round": round, "session_type": session_type, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/fastest-lap")
async def get_driver_fastest_lap(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
    driver: str = Query(..., description="Driver abbreviation (e.g., VER, HAM)")
):
    """Get fastest lap for a driver"""
    try:
        lap = F1DataService.get_driver_fastest_lap(year, round, session_type, driver)
        if not lap:
            raise HTTPException(status_code=404, detail="No fastest lap found for driver")
        return lap
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to fetch fastest lap",
            extra={"year": year, "round": round, "session_type": session_type, "driver": driver, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/stats", response_model=DriverStatsResponse)
async def get_driver_stats(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
    driver: str = Query(..., description="Driver abbreviation")
):
    """Get driver statistics (throttle %, braking %, cornering %)"""
    try:
        stats = F1DataService.get_driver_stats(year, round, session_type, driver)
        if not stats:
            raise HTTPException(status_code=404, detail="No stats found for driver")
        return stats
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to fetch driver stats",
            extra={"year": year, "round": round, "session_type": session_type, "driver": driver, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))

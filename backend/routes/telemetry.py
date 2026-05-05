"""
Telemetry-related API routes
"""
import logging
from fastapi import APIRouter, HTTPException, Query
from typing import List
from pydantic import BaseModel
from backend.services.f1_data import F1DataService

router = APIRouter()
logger = logging.getLogger(__name__)


class CornerResponse(BaseModel):
    number: int
    distance: float
    letter: str


@router.get("/corners", response_model=List[CornerResponse])
async def get_circuit_corners(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
):
    """Get corner/turn positions for the circuit"""
    try:
        return F1DataService.get_circuit_corners(year, round, session_type)
    except Exception as e:
        logger.error(
            "Failed to fetch circuit corners",
            extra={"year": year, "round": round, "session_type": session_type, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/track-map")
async def get_track_map(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
):
    """Get track map with position data and corners"""
    try:
        track_data = F1DataService.get_track_map(year, round, session_type)
        if "error" in track_data:
            raise HTTPException(status_code=404, detail=track_data["error"])
        return track_data
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to fetch track map",
            extra={"year": year, "round": round, "session_type": session_type, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/compare")
async def compare_telemetry(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
    driver1: str = Query(..., description="First driver abbreviation"),
    driver2: str = Query(..., description="Second driver abbreviation")
):
    """Compare telemetry between two drivers"""
    try:
        comparison = F1DataService.get_telemetry_comparison(
            year, round, session_type, driver1, driver2
        )
        if "error" in comparison:
            raise HTTPException(status_code=404, detail=comparison["error"])
        return comparison
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to fetch telemetry comparison",
            extra={
                "year": year, "round": round, "session_type": session_type,
                "driver1": driver1, "driver2": driver2, "error": str(e),
            },
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/tyre-info")
async def get_tyre_info(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
    driver: str = Query(..., description="Driver abbreviation")
):
    """Get tyre information for a driver's fastest lap"""
    try:
        tyre_info = F1DataService.get_tyre_info(year, round, session_type, driver)
        if tyre_info is None:
            raise HTTPException(status_code=404, detail="Tyre info not found")
        return tyre_info
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to fetch tyre info",
            extra={"year": year, "round": round, "session_type": session_type, "driver": driver, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/corner-analysis")
async def get_corner_analysis(
    year: int = Query(..., description="Year"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type"),
    driver1: str = Query(..., description="First driver abbreviation"),
    driver2: str = Query(..., description="Second driver abbreviation")
):
    """Get corner-by-corner breakdown comparing two drivers"""
    try:
        analysis = F1DataService.get_corner_analysis(
            year, round, session_type, driver1, driver2
        )
        if "error" in analysis and not analysis.get("corners"):
            raise HTTPException(status_code=404, detail=analysis["error"])
        return analysis
    except HTTPException:
        raise
    except Exception as e:
        logger.error(
            "Failed to fetch corner analysis",
            extra={
                "year": year, "round": round, "session_type": session_type,
                "driver1": driver1, "driver2": driver2, "error": str(e),
            },
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))

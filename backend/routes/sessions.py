"""
Session-related API routes
"""
import logging
from fastapi import APIRouter, HTTPException, Query
from typing import List
from pydantic import BaseModel
from backend.services.f1_data import F1DataService

router = APIRouter()
logger = logging.getLogger(__name__)


class EventResponse(BaseModel):
    round: int
    country: str
    location: str
    event_name: str
    event_date: str


class SessionTypesResponse(BaseModel):
    session_types: List[dict]


@router.get("/years")
async def get_available_years():
    """Get available years for F1 data"""
    from datetime import datetime
    current_year = datetime.now().year
    return {"years": list(range(current_year, 2017, -1))}


@router.get("/events/{year}", response_model=List[EventResponse])
async def get_events(year: int):
    """Get all events for a given year"""
    try:
        events = F1DataService.get_event_schedule(year)
        return events
    except Exception as e:
        logger.error("Failed to fetch events", extra={"year": year, "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/types")
async def get_session_types():
    """Get available session types"""
    return {
        "session_types": [
            {"code": "FP1", "name": "Free Practice 1"},
            {"code": "FP2", "name": "Free Practice 2"},
            {"code": "FP3", "name": "Free Practice 3"},
            {"code": "Q", "name": "Qualifying"},
            {"code": "S", "name": "Sprint"},
            {"code": "SQ", "name": "Sprint Qualifying"},
            {"code": "R", "name": "Race"},
        ]
    }


@router.get("/load")
async def load_session(
    year: int = Query(..., description="Year of the session"),
    round: int = Query(..., description="Round number"),
    session_type: str = Query("Q", description="Session type (Q, R, S, FP1, etc.)")
):
    """Pre-load a session into cache"""
    try:
        session = F1DataService.get_session(year, round, session_type)
        return {
            "status": "loaded",
            "event": session.event['EventName'],
            "session": session.name,
            "date": str(session.date)
        }
    except Exception as e:
        logger.error(
            "Failed to load session",
            extra={"year": year, "round": round, "session_type": session_type, "error": str(e)},
            exc_info=True,
        )
        raise HTTPException(status_code=500, detail=str(e))

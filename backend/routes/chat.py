"""
Chat API routes for LLM interaction
"""
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List, Optional
from backend.services.f1_data import F1DataService
from llm import LLMService, build_system_prompt

router = APIRouter()


class Message(BaseModel):
    role: str  # "user" or "assistant"
    content: str


class ChatRequest(BaseModel):
    messages: List[Message]
    year: int
    round: int
    session_type: str
    driver1: str
    driver2: str


class ChatResponse(BaseModel):
    response: str
    

@router.post("/", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """Send a chat message and get an AI response analyzing driver performance"""
    try:
        # Load session to ensure data is available
        session = F1DataService.get_session(request.year, request.round, request.session_type)
        session_info = {
            "event": session.event['EventName'],
            "session": session.name,
            "date": str(session.date),
        }
        
        # Get driver information
        drivers = F1DataService.get_drivers(request.year, request.round, request.session_type)
        driver1_info = next((d for d in drivers if d['abbreviation'] == request.driver1), {})
        driver2_info = next((d for d in drivers if d['abbreviation'] == request.driver2), {})
        
        if not driver1_info or not driver2_info:
            raise HTTPException(status_code=404, detail="Driver(s) not found")
        
        # Get lap data
        driver1_lap = F1DataService.get_driver_fastest_lap(
            request.year, request.round, request.session_type, request.driver1
        ) or {}
        driver2_lap = F1DataService.get_driver_fastest_lap(
            request.year, request.round, request.session_type, request.driver2
        ) or {}
        
        # Get stats
        driver1_stats = F1DataService.get_driver_stats(
            request.year, request.round, request.session_type, request.driver1
        ) or {}
        driver2_stats = F1DataService.get_driver_stats(
            request.year, request.round, request.session_type, request.driver2
        ) or {}
        
        # Build system prompt with all the data
        system_prompt = build_system_prompt(
            session_info=session_info,
            driver1_info=driver1_info,
            driver2_info=driver2_info,
            driver1_lap=driver1_lap,
            driver2_lap=driver2_lap,
            driver1_stats=driver1_stats,
            driver2_stats=driver2_stats,
        )
        
        # Convert messages to dict format
        messages = [{"role": m.role, "content": m.content} for m in request.messages]
        
        # Get LLM response
        response = LLMService.chat(messages, system_prompt)
        
        return ChatResponse(response=response)
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status")
async def get_chat_status():
    """Check if LLM is properly configured"""
    status = LLMService.get_status()
    
    return {
        "provider": status["provider"],
        "model": status["model_name"],
        "configured": status["configured"],
        "message": f"Using {status['model_name']}" if status["configured"] else "No LLM configured - using demo mode"
    }


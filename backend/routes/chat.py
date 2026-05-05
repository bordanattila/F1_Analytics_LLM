"""
Chat API routes for LLM interaction
"""
import logging
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from typing import List

from backend.services.telemetry_analysis import compute_summary
from llm import LLMService, build_system_prompt_from_summary

router = APIRouter()
logger = logging.getLogger(__name__)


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


@router.get("/summary")
async def get_analysis_summary(
    year: int,
    round: int,
    session_type: str,
    driver1: str,
    driver2: str,
):
    """
    Pre-compute and return the structured telemetry analysis summary.
    Cached for 30 minutes — safe to call on panel open. No LLM invoked.
    """
    ctx = {"year": year, "round": round, "session_type": session_type, "driver1": driver1, "driver2": driver2}
    try:
        logger.info("Analysis summary requested", extra=ctx)
        summary = compute_summary(year, round, session_type, driver1, driver2)
        logger.info("Analysis summary returned", extra=ctx)
        return summary
    except Exception as e:
        logger.error("Failed to compute analysis summary", extra={**ctx, "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/", response_model=ChatResponse)
async def chat(request: ChatRequest):
    """
    Send a chat message and get an AI response.
    Uses cached analysis summary as context — LLM is only called here.
    """
    ctx = {
        "year": request.year, "round": request.round,
        "session_type": request.session_type,
        "driver1": request.driver1, "driver2": request.driver2,
        "message_count": len(request.messages),
    }
    try:
        logger.info("Chat request received", extra=ctx)
        summary = compute_summary(
            request.year, request.round, request.session_type,
            request.driver1, request.driver2,
        )
        system_prompt = build_system_prompt_from_summary(summary)
        messages = [{"role": m.role, "content": m.content} for m in request.messages]
        response = LLMService.chat(messages, system_prompt)
        logger.info("Chat response sent", extra={**ctx, "response_chars": len(response)})
        return ChatResponse(response=response)
    except HTTPException:
        raise
    except Exception as e:
        logger.error("Chat request failed", extra={**ctx, "error": str(e)}, exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/status")
async def get_chat_status():
    """Check if LLM is properly configured"""
    status = LLMService.get_status()
    return {
        "provider": status["provider"],
        "model": status["model_name"],
        "configured": status["configured"],
        "message": (
            f"Using {status['model_name']}"
            if status["configured"]
            else "No LLM configured - using demo mode"
        ),
    }

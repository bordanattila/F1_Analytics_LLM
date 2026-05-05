"""
FastAPI backend entry point for F1 Analytics
"""
import logging
import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from backend.logging_config import configure_logging, log_env_check
from backend.routes import sessions, drivers, telemetry, chat
from llm import LLMService

configure_logging()
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    log_env_check(logger)
    logger.info("Starting F1 Analytics API")
    LLMService.initialize()
    status = LLMService.get_status()
    logger.info(
        "LLM provider ready",
        extra={
            "provider": status["provider"],
            "model": status["model_name"],
            "configured": status["configured"],
        },
    )
    logger.info("CORS allowed origins", extra={"origins": _cors_origins})
    yield
    logger.info("F1 Analytics API shutting down")


app = FastAPI(title="F1 Analytics API", version="1.0.0", lifespan=lifespan)

_default_origins = "http://localhost:5173,http://localhost:3000"
_cors_origins = [o.strip() for o in os.getenv("CORS_ORIGINS", _default_origins).split(",") if o.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=_cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.error(
        "Unhandled exception",
        extra={"path": request.url.path, "method": request.method, "error": str(exc)},
        exc_info=exc,
    )
    return JSONResponse(status_code=500, content={"detail": "Internal server error"})


app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(drivers.router, prefix="/api/drivers", tags=["drivers"])
app.include_router(telemetry.router, prefix="/api/telemetry", tags=["telemetry"])
app.include_router(chat.router, prefix="/api/chat", tags=["chat"])


@app.get("/")
async def root():
    return {"message": "F1 Analytics API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}

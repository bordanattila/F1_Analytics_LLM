"""
FastAPI backend entry point for F1 Analytics
"""
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from backend.routes import sessions, drivers, telemetry

app = FastAPI(title="F1 Analytics API", version="1.0.0")

# CORS middleware for frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(sessions.router, prefix="/api/sessions", tags=["sessions"])
app.include_router(drivers.router, prefix="/api/drivers", tags=["drivers"])
app.include_router(telemetry.router, prefix="/api/telemetry", tags=["telemetry"])


@app.get("/")
async def root():
    return {"message": "F1 Analytics API", "version": "1.0.0"}


@app.get("/health")
async def health_check():
    return {"status": "healthy"}

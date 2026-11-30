from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from app.api import (
    ai,
    auth,
    conversations,
    documents,
    notes,
    practice,
    progress,
    subjects,
    users,
    voice,
)
from app.core.config import get_settings
from app.core.database import engine
from app.core.logging import logger

settings = get_settings()

app = FastAPI(
    title="VYOMA AI API",
    description="Voice-first multilingual AI learning companion API by Agentic Minds.",
    version="1.0.0",
    docs_url="/api/docs",
    redoc_url="/api/redoc",
    openapi_url="/api/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unhandled error on %s %s: %s", request.method, request.url.path, exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected internal server error occurred."},
    )


@app.get("/api/health", tags=["Health"])
async def health_check() -> dict:
    db_ok = False
    try:
        async with engine.connect() as conn:
            await conn.execute(text("SELECT 1"))
        db_ok = True
    except Exception as exc:
        logger.warning("Health check DB ping failed: %s", exc)

    return {
        "status": "healthy" if db_ok else "degraded",
        "service": settings.APP_NAME,
        "organization": settings.APP_ORG,
        "database": "connected" if db_ok else "unavailable",
        "ai_configured": bool(settings.OPENROUTER_API_KEY.strip()),
    }


app.include_router(auth.router)
app.include_router(users.router)
app.include_router(ai.router)
app.include_router(voice.router)
app.include_router(conversations.router)
app.include_router(documents.router)
app.include_router(subjects.router)
app.include_router(notes.router)
app.include_router(practice.router)
app.include_router(progress.router)

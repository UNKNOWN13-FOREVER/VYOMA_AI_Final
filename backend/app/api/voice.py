from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.ai import chat_with_tutor
from app.api.deps import get_current_user
from app.core.config import SUPPORTED_LANGUAGES
from app.core.database import get_db
from app.middleware.rate_limit import enforce_ai_rate_limit
from app.models.user import User
from app.schemas.ai import ChatTurnRequest

router = APIRouter(prefix="/api/voice", tags=["Voice AI"])


@router.get("/languages")
async def get_voice_languages() -> dict:
    return {"languages": list(SUPPORTED_LANGUAGES.values())}


@router.get("/capabilities")
async def get_voice_capabilities() -> dict:
    return {
        "architecture": "modular-adapter-v1",
        "active_stt_provider": "browser_web_speech_recognition",
        "active_tts_provider": "browser_web_speech_synthesis",
        "realtime_audio_streaming": False,
        "realtime_note": (
            "Current deployment uses modular browser SpeechRecognition and SpeechSynthesis adapters. "
            "Server-side real-time WebRTC/WebSocket speech-to-speech providers can be plugged into "
            "the voice adapter interface without modifying UI state management."
        ),
        "supported_languages": list(SUPPORTED_LANGUAGES.values()),
    }


@router.get("/status")
async def get_voice_status(current_user: User = Depends(get_current_user)) -> dict:
    prefs = current_user.preferences
    return {
        "voice_enabled": prefs.voice_enabled if prefs else True,
        "preferred_language": prefs.preferred_language if prefs else "en",
        "auto_speak_responses": prefs.auto_speak_responses if prefs else True,
        "speech_rate": prefs.speech_rate if prefs else 1.0,
        "speech_pitch": prefs.speech_pitch if prefs else 1.0,
        "stt_adapter": "browser_web_speech",
        "tts_adapter": "browser_web_speech",
    }


@router.post("/turn", dependencies=[Depends(enforce_ai_rate_limit)])
async def voice_conversation_turn(
    payload: ChatTurnRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    payload.input_mode = "voice"
    return await chat_with_tutor(payload=payload, current_user=current_user, db=db)

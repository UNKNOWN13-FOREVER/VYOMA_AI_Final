from typing import Optional

from pydantic import BaseModel, Field


class UserProfileUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    avatar_color: Optional[str] = Field(default=None, pattern="^#[0-9A-Fa-f]{6}$")


class UserPreferenceUpdate(BaseModel):
    preferred_language: Optional[str] = Field(
        default=None, pattern="^(en|hi|gu|bn|ta|te)$"
    )
    preferred_model: Optional[str] = Field(default=None, min_length=2, max_length=120)
    explanation_depth: Optional[str] = Field(
        default=None, pattern="^(simple|balanced|deep)$"
    )
    voice_enabled: Optional[bool] = None
    voice_name: Optional[str] = Field(default=None, max_length=120)
    speech_rate: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    speech_pitch: Optional[float] = Field(default=None, ge=0.5, le=2.0)
    auto_speak_responses: Optional[bool] = None
    reduced_motion: Optional[bool] = None

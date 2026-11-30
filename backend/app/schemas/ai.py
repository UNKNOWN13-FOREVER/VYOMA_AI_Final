from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, Field


class ChatTurnRequest(BaseModel):
    message: str = Field(min_length=1, max_length=8000)
    conversation_id: Optional[UUID] = None
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    document_id: Optional[UUID] = None
    language: str = Field(default="en", pattern="^(en|hi|gu|bn|ta|te)$")
    learning_mode: str = Field(
        default="EXPLAIN",
        pattern="^(EXPLAIN|STEP_BY_STEP|STUDY_NOTES|PRACTICE|EXAM_PREP)$",
    )
    depth: str = Field(default="balanced", pattern="^(simple|balanced|deep)$")
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    input_mode: str = Field(default="text", pattern="^(text|voice)$")
    model_id: Optional[str] = None
    stream: bool = False


class ChatTurnResponse(BaseModel):
    conversation_id: UUID
    user_message_id: UUID
    assistant_message_id: UUID
    reply: str
    language: str
    learning_mode: str
    model_used: str
    latency_ms: int
    tokens_used: Optional[int] = None


class AIStatusResponse(BaseModel):
    provider: str
    configured: bool
    base_url: str
    default_model: str
    available_models: List[Dict[str, Any]]
    status_message: str


class ProgressOverviewOut(BaseModel):
    subjects_count: int
    topics_count: int
    completed_topics_count: int
    conversations_count: int
    messages_count: int
    notes_count: int
    documents_count: int
    practice_sessions_count: int
    total_attempts: int
    average_quiz_score: float
    total_study_seconds: int
    recent_activities: List[Dict[str, Any]]
    weak_topics: List[Dict[str, Any]]
    subject_breakdown: List[Dict[str, Any]]
    activity_by_day: List[Dict[str, Any]]

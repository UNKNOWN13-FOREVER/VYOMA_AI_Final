from datetime import datetime
from typing import Any, Dict, List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class ConversationCreate(BaseModel):
    title: Optional[str] = Field(default="New Conversation", max_length=200)
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    document_id: Optional[UUID] = None
    language: str = Field(default="en", pattern="^(en|hi|gu|bn|ta|te)$")
    learning_mode: str = Field(
        default="EXPLAIN",
        pattern="^(EXPLAIN|STEP_BY_STEP|STUDY_NOTES|PRACTICE|EXAM_PREP)$",
    )
    model_id: Optional[str] = None
    source_channel: str = Field(default="chat", pattern="^(chat|voice|mixed)$")


class ConversationUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=200)
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    language: Optional[str] = Field(default=None, pattern="^(en|hi|gu|bn|ta|te)$")
    learning_mode: Optional[str] = Field(
        default=None,
        pattern="^(EXPLAIN|STEP_BY_STEP|STUDY_NOTES|PRACTICE|EXAM_PREP)$",
    )


class MessageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    conversation_id: UUID
    role: str
    content: str
    input_mode: str
    language: str
    learning_mode: str
    model_used: Optional[str]
    tokens_used: Optional[int]
    latency_ms: Optional[int]
    metadata_json: Optional[Dict[str, Any]]
    created_at: datetime


class ConversationOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: Optional[UUID]
    topic_id: Optional[UUID]
    document_id: Optional[UUID]
    title: str
    language: str
    learning_mode: str
    model_id: Optional[str]
    source_channel: str
    created_at: datetime
    updated_at: datetime
    message_count: int = 0
    last_message_preview: Optional[str] = None


class ConversationDetailOut(ConversationOut):
    messages: List[MessageOut] = []

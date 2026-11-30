from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class NoteCreate(BaseModel):
    title: str = Field(min_length=1, max_length=220)
    content: str = Field(min_length=1)
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    conversation_id: Optional[UUID] = None
    language: str = Field(default="en", pattern="^(en|hi|gu|bn|ta|te)$")
    tags: List[str] = Field(default_factory=list)
    is_ai_generated: bool = False


class NoteUpdate(BaseModel):
    title: Optional[str] = Field(default=None, min_length=1, max_length=220)
    content: Optional[str] = Field(default=None, min_length=1)
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    language: Optional[str] = Field(default=None, pattern="^(en|hi|gu|bn|ta|te)$")
    tags: Optional[List[str]] = None


class NoteGenerateRequest(BaseModel):
    topic: str = Field(min_length=2, max_length=300)
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    document_id: Optional[UUID] = None
    language: str = Field(default="en", pattern="^(en|hi|gu|bn|ta|te)$")
    depth: str = Field(default="balanced", pattern="^(simple|balanced|deep)$")
    model_id: Optional[str] = None


class NoteOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: Optional[UUID]
    topic_id: Optional[UUID]
    conversation_id: Optional[UUID]
    title: str
    content: str
    language: str
    tags: List[str]
    is_ai_generated: bool
    created_at: datetime
    updated_at: datetime

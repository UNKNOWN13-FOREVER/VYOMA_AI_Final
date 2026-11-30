from datetime import datetime
from typing import Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class DocumentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: Optional[UUID]
    filename: str
    original_filename: str
    content_type: str
    file_size_bytes: int
    processing_status: str
    error_message: Optional[str]
    page_count: int
    word_count: int
    summary: Optional[str]
    is_scanned: bool
    created_at: datetime
    updated_at: datetime


class DocumentDetailOut(DocumentOut):
    extracted_text: Optional[str] = None


class DocumentAskRequest(BaseModel):
    question: str = Field(min_length=1, max_length=4000)
    language: str = Field(default="en", pattern="^(en|hi|gu|bn|ta|te)$")
    learning_mode: str = Field(
        default="EXPLAIN",
        pattern="^(EXPLAIN|STEP_BY_STEP|STUDY_NOTES|PRACTICE|EXAM_PREP)$",
    )
    model_id: Optional[str] = None
    conversation_id: Optional[UUID] = None

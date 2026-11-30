from datetime import datetime
from typing import List, Optional
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field


class PracticeGenerateRequest(BaseModel):
    topic_name: str = Field(min_length=2, max_length=200)
    subject_id: Optional[UUID] = None
    topic_id: Optional[UUID] = None
    difficulty: str = Field(default="medium", pattern="^(easy|medium|hard)$")
    language: str = Field(default="en", pattern="^(en|hi|gu|bn|ta|te)$")
    question_type: str = Field(
        default="mixed", pattern="^(mixed|mcq|numerical|short_answer)$"
    )
    num_questions: int = Field(default=5, ge=1, le=10)
    mode: str = Field(default="text", pattern="^(text|voice)$")
    model_id: Optional[str] = None


class PracticeQuestionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    question_index: int
    question_type: str
    question_text: str
    options_json: Optional[List[str]] = None


class PracticeQuestionResultOut(PracticeQuestionOut):
    correct_answer: str
    explanation: str


class SubmitAnswerRequest(BaseModel):
    question_id: UUID
    user_answer: str = Field(min_length=1, max_length=2000)
    answer_mode: str = Field(default="text", pattern="^(text|voice)$")
    time_spent_seconds: int = Field(default=0, ge=0, le=3600)


class QuizAttemptOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    session_id: UUID
    question_id: UUID
    user_answer: str
    answer_mode: str
    is_correct: bool
    score: float
    feedback: str
    time_spent_seconds: int
    created_at: datetime
    correct_answer: str
    explanation: str


class PracticeSessionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    subject_id: Optional[UUID]
    topic_id: Optional[UUID]
    topic_name: str
    difficulty: str
    language: str
    question_type: str
    mode: str
    total_questions: int
    correct_answers: int
    score_percentage: float
    status: str
    created_at: datetime
    completed_at: Optional[datetime]
    questions: List[PracticeQuestionOut] = []

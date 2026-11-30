from typing import Any, Dict, Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.activity import LearningActivity


async def log_learning_activity(
    db: AsyncSession,
    user_id: UUID,
    activity_type: str,
    title: str,
    subject_id: Optional[UUID] = None,
    topic_id: Optional[UUID] = None,
    duration_seconds: int = 0,
    metadata_json: Optional[Dict[str, Any]] = None,
) -> LearningActivity:
    """Persist a real learning activity event for progress analytics."""
    activity = LearningActivity(
        user_id=user_id,
        subject_id=subject_id,
        topic_id=topic_id,
        activity_type=activity_type,
        title=title[:220],
        duration_seconds=max(0, duration_seconds),
        metadata_json=metadata_json,
    )
    db.add(activity)
    return activity

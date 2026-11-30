from collections import defaultdict
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

from fastapi import APIRouter, Depends
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.activity import LearningActivity
from app.models.conversation import Conversation, Message
from app.models.document import Document
from app.models.note import StudyNote
from app.models.practice import PracticeSession, QuizAttempt
from app.models.subject import Subject, Topic
from app.models.user import User
from app.schemas.ai import ProgressOverviewOut

router = APIRouter(prefix="/api/progress", tags=["Learning Analytics"])


@router.get("/overview", response_model=ProgressOverviewOut)
async def get_progress_overview(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ProgressOverviewOut:
    uid = current_user.id

    subjects = (
        await db.execute(select(Subject).where(Subject.user_id == uid))
    ).scalars().all()
    topics = (
        await db.execute(select(Topic).where(Topic.user_id == uid))
    ).scalars().all()

    conversations_count = (
        await db.execute(
            select(func.count(Conversation.id)).where(Conversation.user_id == uid)
        )
    ).scalar_one()
    messages_count = (
        await db.execute(select(func.count(Message.id)).where(Message.user_id == uid))
    ).scalar_one()
    notes_count = (
        await db.execute(select(func.count(StudyNote.id)).where(StudyNote.user_id == uid))
    ).scalar_one()
    documents_count = (
        await db.execute(select(func.count(Document.id)).where(Document.user_id == uid))
    ).scalar_one()

    sessions = (
        await db.execute(
            select(PracticeSession)
            .where(PracticeSession.user_id == uid)
            .order_by(desc(PracticeSession.created_at))
        )
    ).scalars().all()
    total_attempts = (
        await db.execute(select(func.count(QuizAttempt.id)).where(QuizAttempt.user_id == uid))
    ).scalar_one()

    completed_sessions = [s for s in sessions if s.status == "completed"]
    average_quiz_score = (
        round(
            sum(s.score_percentage for s in completed_sessions)
            / len(completed_sessions),
            1,
        )
        if completed_sessions
        else 0.0
    )

    activities = (
        await db.execute(
            select(LearningActivity)
            .where(LearningActivity.user_id == uid)
            .order_by(desc(LearningActivity.created_at))
            .limit(100)
        )
    ).scalars().all()

    total_study_seconds = sum(a.duration_seconds for a in activities)

    recent_activities = [
        {
            "id": str(a.id),
            "activity_type": a.activity_type,
            "title": a.title,
            "duration_seconds": a.duration_seconds,
            "created_at": a.created_at.isoformat(),
        }
        for a in activities[:15]
    ]

    weak_topics: List[Dict[str, Any]] = []
    seen_topics = set()
    for s in completed_sessions:
        if s.score_percentage < 75.0 and s.topic_name not in seen_topics:
            seen_topics.add(s.topic_name)
            weak_topics.append(
                {
                    "topic_name": s.topic_name,
                    "score_percentage": s.score_percentage,
                    "difficulty": s.difficulty,
                    "subject_id": str(s.subject_id) if s.subject_id else None,
                    "suggestion": (
                        f"Review '{s.topic_name}' in AI Tutor Explain mode and retake a {s.difficulty} quiz."
                    ),
                }
            )

    topics_by_subject: Dict[Any, List[Topic]] = defaultdict(list)
    for t in topics:
        topics_by_subject[t.subject_id].append(t)

    subject_breakdown = [
        {
            "id": str(s.id),
            "name": s.name,
            "color": s.color,
            "topics_count": len(topics_by_subject[s.id]),
            "completed_topics": sum(1 for t in topics_by_subject[s.id] if t.is_completed),
            "avg_mastery": round(
                sum(t.mastery_level for t in topics_by_subject[s.id])
                / len(topics_by_subject[s.id]),
                1,
            )
            if topics_by_subject[s.id]
            else 0.0,
        }
        for s in subjects
    ]

    # Real 7-day activity aggregation (zero fabricated counts)
    today = datetime.now(timezone.utc).date()
    day_counts: Dict[str, int] = {
        (today - timedelta(days=offset)).isoformat(): 0 for offset in range(6, -1, -1)
    }
    for a in activities:
        day_str = a.created_at.date().isoformat()
        if day_str in day_counts:
            day_counts[day_str] += 1

    activity_by_day = [
        {"date": day, "count": count} for day, count in day_counts.items()
    ]

    return ProgressOverviewOut(
        subjects_count=len(subjects),
        topics_count=len(topics),
        completed_topics_count=sum(1 for t in topics if t.is_completed),
        conversations_count=conversations_count,
        messages_count=messages_count,
        notes_count=notes_count,
        documents_count=documents_count,
        practice_sessions_count=len(sessions),
        total_attempts=total_attempts,
        average_quiz_score=average_quiz_score,
        total_study_seconds=total_study_seconds,
        recent_activities=recent_activities,
        weak_topics=weak_topics[:6],
        subject_breakdown=subject_breakdown,
        activity_by_day=activity_by_day,
    )

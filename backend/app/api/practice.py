from datetime import datetime, timezone
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.middleware.rate_limit import enforce_ai_rate_limit
from app.models.practice import PracticeQuestion, PracticeSession, QuizAttempt
from app.models.subject import Subject, Topic
from app.models.user import User
from app.schemas.practice import (
    PracticeGenerateRequest,
    PracticeQuestionOut,
    PracticeSessionOut,
    QuizAttemptOut,
    SubmitAnswerRequest,
)
from app.services.activity_service import log_learning_activity
from app.services.ai_service import AIServiceError
from app.services.practice_service import evaluate_answer, generate_practice_questions

router = APIRouter(prefix="/api/practice", tags=["Practice Arena"])


@router.get("/sessions", response_model=List[PracticeSessionOut])
async def list_practice_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[PracticeSessionOut]:
    stmt = (
        select(PracticeSession)
        .options(selectinload(PracticeSession.questions))
        .where(PracticeSession.user_id == current_user.id)
        .order_by(desc(PracticeSession.created_at))
    )
    sessions = (await db.execute(stmt)).scalars().all()
    return [PracticeSessionOut.model_validate(s) for s in sessions]


@router.post(
    "/sessions",
    response_model=PracticeSessionOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def create_practice_session(
    payload: PracticeGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PracticeSessionOut:
    subject_name: Optional[str] = None
    if payload.subject_id:
        subj = (
            await db.execute(
                select(Subject).where(
                    Subject.id == payload.subject_id, Subject.user_id == current_user.id
                )
            )
        ).scalar_one_or_none()
        if subj:
            subject_name = subj.name

    chosen_model = payload.model_id or (
        current_user.preferences.preferred_model if current_user.preferences else None
    )

    try:
        generated = await generate_practice_questions(
            topic_name=payload.topic_name.strip(),
            difficulty=payload.difficulty,
            language=payload.language,
            question_type=payload.question_type,
            num_questions=payload.num_questions,
            subject_name=subject_name,
            model_id=chosen_model,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    session = PracticeSession(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        topic_name=payload.topic_name.strip(),
        difficulty=payload.difficulty,
        language=payload.language,
        question_type=payload.question_type,
        mode=payload.mode,
        total_questions=len(generated),
        correct_answers=0,
        score_percentage=0.0,
        status="in_progress",
    )
    db.add(session)
    await db.flush()

    for q_data in generated:
        db.add(
            PracticeQuestion(
                session_id=session.id,
                question_index=q_data["question_index"],
                question_type=q_data["question_type"],
                question_text=q_data["question_text"],
                options_json=q_data["options_json"],
                correct_answer=q_data["correct_answer"],
                explanation=q_data["explanation"],
            )
        )

    await db.commit()
    stmt = (
        select(PracticeSession)
        .options(selectinload(PracticeSession.questions))
        .where(PracticeSession.id == session.id)
    )
    session = (await db.execute(stmt)).scalar_one()
    return PracticeSessionOut.model_validate(session)


@router.get("/sessions/{session_id}", response_model=PracticeSessionOut)
async def get_practice_session(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> PracticeSessionOut:
    stmt = (
        select(PracticeSession)
        .options(selectinload(PracticeSession.questions))
        .where(
            PracticeSession.id == session_id,
            PracticeSession.user_id == current_user.id,
        )
    )
    session = (await db.execute(stmt)).scalar_one_or_none()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Practice session not found."
        )
    return PracticeSessionOut.model_validate(session)


@router.get("/sessions/{session_id}/attempts", response_model=List[QuizAttemptOut])
async def get_session_attempts(
    session_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[QuizAttemptOut]:
    session = (
        await db.execute(
            select(PracticeSession)
            .options(selectinload(PracticeSession.questions))
            .where(
                PracticeSession.id == session_id,
                PracticeSession.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Practice session not found."
        )
    q_map = {q.id: q for q in session.questions}
    attempts = (
        await db.execute(
            select(QuizAttempt)
            .where(
                QuizAttempt.session_id == session_id,
                QuizAttempt.user_id == current_user.id,
            )
            .order_by(QuizAttempt.created_at)
        )
    ).scalars().all()
    results: List[QuizAttemptOut] = []
    for a in attempts:
        q = q_map.get(a.question_id)
        results.append(
            QuizAttemptOut(
                id=a.id,
                session_id=a.session_id,
                question_id=a.question_id,
                user_answer=a.user_answer,
                answer_mode=a.answer_mode,
                is_correct=a.is_correct,
                score=a.score,
                feedback=a.feedback,
                time_spent_seconds=a.time_spent_seconds,
                created_at=a.created_at,
                correct_answer=q.correct_answer if q else "",
                explanation=q.explanation if q else "",
            )
        )
    return results


@router.post("/sessions/{session_id}/answer", response_model=QuizAttemptOut)
async def submit_practice_answer(
    session_id: UUID,
    payload: SubmitAnswerRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> QuizAttemptOut:
    session = (
        await db.execute(
            select(PracticeSession)
            .options(selectinload(PracticeSession.questions))
            .where(
                PracticeSession.id == session_id,
                PracticeSession.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Practice session not found."
        )

    question = next(
        (q for q in session.questions if q.id == payload.question_id), None
    )
    if not question:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Question does not belong to this practice session.",
        )

    existing = (
        await db.execute(
            select(QuizAttempt).where(
                QuizAttempt.session_id == session_id,
                QuizAttempt.question_id == question.id,
                QuizAttempt.user_id == current_user.id,
            )
        )
    ).scalar_one_or_none()
    if existing:
        return QuizAttemptOut(
            id=existing.id,
            session_id=existing.session_id,
            question_id=existing.question_id,
            user_answer=existing.user_answer,
            answer_mode=existing.answer_mode,
            is_correct=existing.is_correct,
            score=existing.score,
            feedback=existing.feedback,
            time_spent_seconds=existing.time_spent_seconds,
            created_at=existing.created_at,
            correct_answer=question.correct_answer,
            explanation=question.explanation,
        )

    eval_result = await evaluate_answer(
        question_type=question.question_type,
        question_text=question.question_text,
        correct_answer=question.correct_answer,
        explanation=question.explanation,
        user_answer=payload.user_answer,
        language=session.language,
    )

    attempt = QuizAttempt(
        user_id=current_user.id,
        session_id=session.id,
        question_id=question.id,
        user_answer=payload.user_answer.strip(),
        answer_mode=payload.answer_mode,
        is_correct=eval_result["is_correct"],
        score=eval_result["score"],
        feedback=eval_result["feedback"],
        time_spent_seconds=payload.time_spent_seconds,
    )
    db.add(attempt)
    await db.flush()

    all_attempts = (
        await db.execute(
            select(QuizAttempt).where(
                QuizAttempt.session_id == session.id,
                QuizAttempt.user_id == current_user.id,
            )
        )
    ).scalars().all()

    correct_count = sum(1 for a in all_attempts if a.is_correct)
    session.correct_answers = correct_count
    session.score_percentage = round(
        (sum(a.score for a in all_attempts) / max(1, session.total_questions)) * 100.0,
        1,
    )

    if len(all_attempts) >= session.total_questions:
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)
        total_time = sum(a.time_spent_seconds for a in all_attempts)
        await log_learning_activity(
            db=db,
            user_id=current_user.id,
            subject_id=session.subject_id,
            topic_id=session.topic_id,
            activity_type="practice_completed",
            title=f"Practice: {session.topic_name} ({session.score_percentage}%)",
            duration_seconds=total_time,
            metadata_json={
                "score": session.score_percentage,
                "difficulty": session.difficulty,
                "mode": session.mode,
            },
        )
        if session.topic_id:
            topic = (
                await db.execute(
                    select(Topic).where(
                        Topic.id == session.topic_id, Topic.user_id == current_user.id
                    )
                )
            ).scalar_one_or_none()
            if topic:
                topic.mastery_level = session.score_percentage
                if session.score_percentage >= 80.0:
                    topic.is_completed = True

    await db.commit()
    await db.refresh(attempt)

    return QuizAttemptOut(
        id=attempt.id,
        session_id=attempt.session_id,
        question_id=attempt.question_id,
        user_answer=attempt.user_answer,
        answer_mode=attempt.answer_mode,
        is_correct=attempt.is_correct,
        score=attempt.score,
        feedback=attempt.feedback,
        time_spent_seconds=attempt.time_spent_seconds,
        created_at=attempt.created_at,
        correct_answer=question.correct_answer,
        explanation=question.explanation,
    )

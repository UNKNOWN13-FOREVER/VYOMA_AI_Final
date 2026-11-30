from typing import List
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.document import Document
from app.models.note import StudyNote
from app.models.subject import Subject, Topic
from app.models.user import User
from app.schemas.subject import (
    SubjectCreate,
    SubjectOut,
    SubjectUpdate,
    TopicCreate,
    TopicOut,
    TopicUpdate,
)
from app.services.activity_service import log_learning_activity

router = APIRouter(tags=["Subjects & Topics"])


async def _serialize_subject(db: AsyncSession, subject: Subject) -> SubjectOut:
    note_count = (
        await db.execute(
            select(func.count(StudyNote.id)).where(StudyNote.subject_id == subject.id)
        )
    ).scalar_one()
    doc_count = (
        await db.execute(
            select(func.count(Document.id)).where(Document.subject_id == subject.id)
        )
    ).scalar_one()
    topics = [TopicOut.model_validate(t) for t in subject.topics]
    return SubjectOut(
        id=subject.id,
        name=subject.name,
        code=subject.code,
        description=subject.description,
        color=subject.color,
        icon=subject.icon,
        created_at=subject.created_at,
        updated_at=subject.updated_at,
        topics=topics,
        topic_count=len(topics),
        note_count=note_count,
        document_count=doc_count,
    )


@router.get("/api/subjects", response_model=List[SubjectOut])
async def list_subjects(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[SubjectOut]:
    stmt = (
        select(Subject)
        .options(selectinload(Subject.topics))
        .where(Subject.user_id == current_user.id)
        .order_by(desc(Subject.updated_at))
    )
    subjects = (await db.execute(stmt)).scalars().all()
    return [await _serialize_subject(db, s) for s in subjects]


@router.post("/api/subjects", response_model=SubjectOut, status_code=status.HTTP_201_CREATED)
async def create_subject(
    payload: SubjectCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SubjectOut:
    subject = Subject(
        user_id=current_user.id,
        name=payload.name.strip(),
        code=payload.code.strip() if payload.code else None,
        description=payload.description,
        color=payload.color,
        icon=payload.icon,
    )
    db.add(subject)
    await db.flush()
    await log_learning_activity(
        db=db,
        user_id=current_user.id,
        subject_id=subject.id,
        activity_type="topic_studied",
        title=f"Created subject: {subject.name}",
    )
    await db.commit()
    stmt = (
        select(Subject)
        .options(selectinload(Subject.topics))
        .where(Subject.id == subject.id)
    )
    subject = (await db.execute(stmt)).scalar_one()
    return await _serialize_subject(db, subject)


@router.get("/api/subjects/{subject_id}", response_model=SubjectOut)
async def get_subject(
    subject_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SubjectOut:
    stmt = (
        select(Subject)
        .options(selectinload(Subject.topics))
        .where(Subject.id == subject_id, Subject.user_id == current_user.id)
    )
    subject = (await db.execute(stmt)).scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    return await _serialize_subject(db, subject)


@router.patch("/api/subjects/{subject_id}", response_model=SubjectOut)
async def update_subject(
    subject_id: UUID,
    payload: SubjectUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> SubjectOut:
    stmt = (
        select(Subject)
        .options(selectinload(Subject.topics))
        .where(Subject.id == subject_id, Subject.user_id == current_user.id)
    )
    subject = (await db.execute(stmt)).scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(subject, field, value)
    await db.commit()
    await db.refresh(subject)
    return await _serialize_subject(db, subject)


@router.delete("/api/subjects/{subject_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_subject(
    subject_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    stmt = select(Subject).where(
        Subject.id == subject_id, Subject.user_id == current_user.id
    )
    subject = (await db.execute(stmt)).scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    await db.delete(subject)
    await db.commit()


@router.post(
    "/api/subjects/{subject_id}/topics",
    response_model=TopicOut,
    status_code=status.HTTP_201_CREATED,
)
async def create_topic(
    subject_id: UUID,
    payload: TopicCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TopicOut:
    subject = (
        await db.execute(
            select(Subject).where(
                Subject.id == subject_id, Subject.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not subject:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Subject not found.")
    topic = Topic(
        user_id=current_user.id,
        subject_id=subject_id,
        title=payload.title.strip(),
        description=payload.description,
    )
    db.add(topic)
    await db.flush()
    await log_learning_activity(
        db=db,
        user_id=current_user.id,
        subject_id=subject_id,
        topic_id=topic.id,
        activity_type="topic_studied",
        title=f"Added topic: {topic.title}",
    )
    await db.commit()
    await db.refresh(topic)
    return TopicOut.model_validate(topic)


@router.patch("/api/topics/{topic_id}", response_model=TopicOut)
async def update_topic(
    topic_id: UUID,
    payload: TopicUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> TopicOut:
    topic = (
        await db.execute(
            select(Topic).where(Topic.id == topic_id, Topic.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topic not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(topic, field, value)
    await db.commit()
    await db.refresh(topic)
    return TopicOut.model_validate(topic)


@router.delete("/api/topics/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_topic(
    topic_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    topic = (
        await db.execute(
            select(Topic).where(Topic.id == topic_id, Topic.user_id == current_user.id)
        )
    ).scalar_one_or_none()
    if not topic:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Topic not found.")
    await db.delete(topic)
    await db.commit()

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.database import get_db
from app.middleware.rate_limit import enforce_ai_rate_limit
from app.models.document import Document
from app.models.note import StudyNote
from app.models.subject import Subject
from app.models.user import User
from app.schemas.note import NoteCreate, NoteGenerateRequest, NoteOut, NoteUpdate
from app.services.activity_service import log_learning_activity
from app.services.ai_service import AIServiceError, ai_service
from app.services.prompts import build_tutor_system_prompt

router = APIRouter(prefix="/api/notes", tags=["Study Notes"])


@router.get("", response_model=List[NoteOut])
async def list_notes(
    q: Optional[str] = Query(default=None, max_length=120),
    subject_id: Optional[UUID] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[NoteOut]:
    stmt = (
        select(StudyNote)
        .where(StudyNote.user_id == current_user.id)
        .order_by(desc(StudyNote.updated_at))
    )
    if subject_id:
        stmt = stmt.where(StudyNote.subject_id == subject_id)
    if q:
        term = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(StudyNote.title.ilike(term), StudyNote.content.ilike(term))
        )
    notes = (await db.execute(stmt)).scalars().all()
    return [NoteOut.model_validate(n) for n in notes]


@router.post("", response_model=NoteOut, status_code=status.HTTP_201_CREATED)
async def create_note(
    payload: NoteCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NoteOut:
    note = StudyNote(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        conversation_id=payload.conversation_id,
        title=payload.title.strip(),
        content=payload.content,
        language=payload.language,
        tags=payload.tags,
        is_ai_generated=payload.is_ai_generated,
    )
    db.add(note)
    await db.flush()
    await log_learning_activity(
        db=db,
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        activity_type="note_created",
        title=f"Saved note: {note.title}",
    )
    await db.commit()
    await db.refresh(note)
    return NoteOut.model_validate(note)


@router.post(
    "/generate",
    response_model=NoteOut,
    status_code=status.HTTP_201_CREATED,
    dependencies=[Depends(enforce_ai_rate_limit)],
)
async def generate_ai_note(
    payload: NoteGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NoteOut:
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

    doc_title: Optional[str] = None
    doc_excerpt: Optional[str] = None
    if payload.document_id:
        doc = (
            await db.execute(
                select(Document).where(
                    Document.id == payload.document_id, Document.user_id == current_user.id
                )
            )
        ).scalar_one_or_none()
        if doc and doc.extracted_text:
            doc_title = doc.original_filename
            doc_excerpt = doc.extracted_text[:6000]

    system_prompt = build_tutor_system_prompt(
        language=payload.language,
        learning_mode="STUDY_NOTES",
        depth=payload.depth,
        subject_name=subject_name,
        topic_name=payload.topic,
        document_title=doc_title,
        document_excerpt=doc_excerpt,
    )
    chosen_model = payload.model_id or (
        current_user.preferences.preferred_model if current_user.preferences else None
    )

    try:
        result = await ai_service.complete(
            system_prompt=system_prompt,
            history=[],
            user_message=f"Create structured study notes on: {payload.topic}",
            model=chosen_model,
            temperature=0.35,
            max_tokens=2600,
        )
    except AIServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    note = StudyNote(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        title=payload.topic.strip()[:220],
        content=result["content"],
        language=payload.language,
        tags=[payload.topic.strip()[:40], "ai-generated"],
        is_ai_generated=True,
    )
    db.add(note)
    await db.flush()
    await log_learning_activity(
        db=db,
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        activity_type="note_created",
        title=f"Generated AI notes: {note.title}",
    )
    await db.commit()
    await db.refresh(note)
    return NoteOut.model_validate(note)


@router.get("/{note_id}", response_model=NoteOut)
async def get_note(
    note_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NoteOut:
    note = (
        await db.execute(
            select(StudyNote).where(
                StudyNote.id == note_id, StudyNote.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found.")
    return NoteOut.model_validate(note)


@router.patch("/{note_id}", response_model=NoteOut)
async def update_note(
    note_id: UUID,
    payload: NoteUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> NoteOut:
    note = (
        await db.execute(
            select(StudyNote).where(
                StudyNote.id == note_id, StudyNote.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found.")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(note, field, value)
    await db.commit()
    await db.refresh(note)
    return NoteOut.model_validate(note)


@router.delete("/{note_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_note(
    note_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    note = (
        await db.execute(
            select(StudyNote).where(
                StudyNote.id == note_id, StudyNote.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not note:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Note not found.")
    await db.delete(note)
    await db.commit()

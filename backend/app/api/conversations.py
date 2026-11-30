from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import desc, func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.conversation import Conversation, Message
from app.models.user import User
from app.schemas.conversation import (
    ConversationCreate,
    ConversationDetailOut,
    ConversationOut,
    ConversationUpdate,
    MessageOut,
)

router = APIRouter(prefix="/api/conversations", tags=["Conversations"])


@router.get("", response_model=List[ConversationOut])
async def list_conversations(
    q: Optional[str] = Query(default=None, max_length=120),
    subject_id: Optional[UUID] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[ConversationOut]:
    stmt = (
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(Conversation.user_id == current_user.id)
        .order_by(desc(Conversation.updated_at))
    )
    if subject_id:
        stmt = stmt.where(Conversation.subject_id == subject_id)
    if q:
        stmt = stmt.where(Conversation.title.ilike(f"%{q.strip()}%"))

    conversations = (await db.execute(stmt)).scalars().all()
    results: List[ConversationOut] = []
    for conv in conversations:
        last_msg = conv.messages[-1].content[:140] if conv.messages else None
        results.append(
            ConversationOut(
                id=conv.id,
                subject_id=conv.subject_id,
                topic_id=conv.topic_id,
                document_id=conv.document_id,
                title=conv.title,
                language=conv.language,
                learning_mode=conv.learning_mode,
                model_id=conv.model_id,
                source_channel=conv.source_channel,
                created_at=conv.created_at,
                updated_at=conv.updated_at,
                message_count=len(conv.messages),
                last_message_preview=last_msg,
            )
        )
    return results


@router.post("", response_model=ConversationDetailOut, status_code=status.HTTP_201_CREATED)
async def create_conversation(
    payload: ConversationCreate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationDetailOut:
    conv = Conversation(
        user_id=current_user.id,
        subject_id=payload.subject_id,
        topic_id=payload.topic_id,
        document_id=payload.document_id,
        title=(payload.title or "New Conversation").strip(),
        language=payload.language,
        learning_mode=payload.learning_mode,
        model_id=payload.model_id,
        source_channel=payload.source_channel,
    )
    db.add(conv)
    await db.commit()
    await db.refresh(conv)
    return ConversationDetailOut(
        id=conv.id,
        subject_id=conv.subject_id,
        topic_id=conv.topic_id,
        document_id=conv.document_id,
        title=conv.title,
        language=conv.language,
        learning_mode=conv.learning_mode,
        model_id=conv.model_id,
        source_channel=conv.source_channel,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=0,
        last_message_preview=None,
        messages=[],
    )


@router.get("/{conversation_id}", response_model=ConversationDetailOut)
async def get_conversation(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationDetailOut:
    stmt = (
        select(Conversation)
        .options(selectinload(Conversation.messages))
        .where(
            Conversation.id == conversation_id,
            Conversation.user_id == current_user.id,
        )
    )
    conv = (await db.execute(stmt)).scalar_one_or_none()
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )
    msgs = [MessageOut.model_validate(m) for m in conv.messages]
    return ConversationDetailOut(
        id=conv.id,
        subject_id=conv.subject_id,
        topic_id=conv.topic_id,
        document_id=conv.document_id,
        title=conv.title,
        language=conv.language,
        learning_mode=conv.learning_mode,
        model_id=conv.model_id,
        source_channel=conv.source_channel,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=len(msgs),
        last_message_preview=msgs[-1].content[:140] if msgs else None,
        messages=msgs,
    )


@router.patch("/{conversation_id}", response_model=ConversationOut)
async def update_conversation(
    conversation_id: UUID,
    payload: ConversationUpdate,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> ConversationOut:
    stmt = select(Conversation).where(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id,
    )
    conv = (await db.execute(stmt)).scalar_one_or_none()
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(conv, field, value)
    await db.commit()
    await db.refresh(conv)

    msg_count = (
        await db.execute(
            select(func.count(Message.id)).where(Message.conversation_id == conv.id)
        )
    ).scalar_one()

    return ConversationOut(
        id=conv.id,
        subject_id=conv.subject_id,
        topic_id=conv.topic_id,
        document_id=conv.document_id,
        title=conv.title,
        language=conv.language,
        learning_mode=conv.learning_mode,
        model_id=conv.model_id,
        source_channel=conv.source_channel,
        created_at=conv.created_at,
        updated_at=conv.updated_at,
        message_count=msg_count,
        last_message_preview=None,
    )


@router.delete("/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(
    conversation_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    stmt = select(Conversation).where(
        Conversation.id == conversation_id,
        Conversation.user_id == current_user.id,
    )
    conv = (await db.execute(stmt)).scalar_one_or_none()
    if not conv:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found."
        )
    await db.delete(conv)
    await db.commit()

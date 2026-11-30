import json
import time
from typing import Dict, List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.responses import StreamingResponse
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import get_current_user
from app.core.config import DEFAULT_MODELS, get_settings
from app.core.database import get_db
from app.middleware.rate_limit import enforce_ai_rate_limit
from app.models.conversation import Conversation, Message
from app.models.document import Document
from app.models.practice import PracticeSession
from app.models.subject import Subject, Topic
from app.models.user import User
from app.schemas.ai import AIStatusResponse, ChatTurnRequest, ChatTurnResponse
from app.services.activity_service import log_learning_activity
from app.services.ai_service import AIServiceError, ai_service
from app.services.prompts import build_tutor_system_prompt

router = APIRouter(prefix="/api/ai", tags=["AI Tutor"])


async def _load_context(
    db: AsyncSession,
    user: User,
    payload: ChatTurnRequest,
) -> tuple[Conversation, str, List[Dict[str, str]]]:
    settings = get_settings()
    conv: Optional[Conversation] = None
    if payload.conversation_id:
        conv = (
            await db.execute(
                select(Conversation).where(
                    Conversation.id == payload.conversation_id,
                    Conversation.user_id == user.id,
                )
            )
        ).scalar_one_or_none()
        if not conv:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Conversation not found.",
            )
        if conv.source_channel != payload.input_mode and conv.source_channel != "mixed":
            conv.source_channel = "mixed"
        conv.language = payload.language
        conv.learning_mode = payload.learning_mode
    else:
        title_snippet = payload.message.strip().splitlines()[0][:64]
        conv = Conversation(
            user_id=user.id,
            subject_id=payload.subject_id,
            topic_id=payload.topic_id,
            document_id=payload.document_id,
            title=title_snippet or "New Study Session",
            language=payload.language,
            learning_mode=payload.learning_mode,
            model_id=payload.model_id
            or (user.preferences.preferred_model if user.preferences else settings.OPENROUTER_DEFAULT_MODEL),
            source_channel="voice" if payload.input_mode == "voice" else "chat",
        )
        db.add(conv)
        await db.flush()

    subject_id = payload.subject_id or conv.subject_id
    topic_id = payload.topic_id or conv.topic_id
    document_id = payload.document_id or conv.document_id

    subject_name: Optional[str] = None
    if subject_id:
        subj = (
            await db.execute(
                select(Subject).where(Subject.id == subject_id, Subject.user_id == user.id)
            )
        ).scalar_one_or_none()
        if subj:
            subject_name = subj.name

    topic_name: Optional[str] = None
    if topic_id:
        topic = (
            await db.execute(
                select(Topic).where(Topic.id == topic_id, Topic.user_id == user.id)
            )
        ).scalar_one_or_none()
        if topic:
            topic_name = topic.title

    doc_title: Optional[str] = None
    doc_excerpt: Optional[str] = None
    if document_id:
        doc = (
            await db.execute(
                select(Document).where(Document.id == document_id, Document.user_id == user.id)
            )
        ).scalar_one_or_none()
        if doc and doc.extracted_text:
            doc_title = doc.original_filename
            doc_excerpt = doc.extracted_text[:6000]

    weak_topics: List[str] = []
    if payload.learning_mode == "EXAM_PREP":
        weak_sessions = (
            await db.execute(
                select(PracticeSession)
                .where(
                    PracticeSession.user_id == user.id,
                    PracticeSession.status == "completed",
                    PracticeSession.score_percentage < 70.0,
                )
                .order_by(desc(PracticeSession.created_at))
                .limit(5)
            )
        ).scalars().all()
        weak_topics = [s.topic_name for s in weak_sessions]

    system_prompt = build_tutor_system_prompt(
        language=payload.language,
        learning_mode=payload.learning_mode,
        depth=payload.depth,
        difficulty=payload.difficulty,
        input_mode=payload.input_mode,
        subject_name=subject_name,
        topic_name=topic_name,
        document_title=doc_title,
        document_excerpt=doc_excerpt,
        weak_topics=weak_topics,
    )

    past_messages = (
        await db.execute(
            select(Message)
            .where(Message.conversation_id == conv.id)
            .order_by(Message.created_at)
        )
    ).scalars().all()
    history = [
        {"role": m.role, "content": m.content}
        for m in past_messages[-14:]
        if m.role in {"user", "assistant"}
    ]
    return conv, system_prompt, history


@router.get("/status", response_model=AIStatusResponse)
async def get_ai_status() -> AIStatusResponse:
    return AIStatusResponse(**ai_service.get_status())


@router.get("/models")
async def list_models() -> dict:
    settings = get_settings()
    return {
        "default_model": settings.OPENROUTER_DEFAULT_MODEL,
        "models": DEFAULT_MODELS,
    }


@router.post("/chat", dependencies=[Depends(enforce_ai_rate_limit)])
async def chat_with_tutor(
    payload: ChatTurnRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    settings = get_settings()
    chosen_model = (
        payload.model_id
        or (current_user.preferences.preferred_model if current_user.preferences else None)
        or settings.OPENROUTER_DEFAULT_MODEL
    )

    conv, system_prompt, history = await _load_context(db, current_user, payload)

    user_msg = Message(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="user",
        content=payload.message.strip(),
        input_mode=payload.input_mode,
        language=payload.language,
        learning_mode=payload.learning_mode,
    )
    db.add(user_msg)
    await db.flush()

    if payload.stream:
        async def event_stream():
            start = time.perf_counter()
            chunks: List[str] = []
            try:
                yield f"data: {json.dumps({'type': 'meta', 'conversation_id': str(conv.id), 'user_message_id': str(user_msg.id), 'model': chosen_model})}\n\n"
                async for token in ai_service.stream(
                    system_prompt=system_prompt,
                    history=history,
                    user_message=payload.message.strip(),
                    model=chosen_model,
                ):
                    chunks.append(token)
                    yield f"data: {json.dumps({'type': 'delta', 'content': token})}\n\n"

                full_reply = "".join(chunks).strip()
                latency_ms = int((time.perf_counter() - start) * 1000)
                assistant_msg = Message(
                    conversation_id=conv.id,
                    user_id=current_user.id,
                    role="assistant",
                    content=full_reply,
                    input_mode=payload.input_mode,
                    language=payload.language,
                    learning_mode=payload.learning_mode,
                    model_used=chosen_model,
                    latency_ms=latency_ms,
                )
                db.add(assistant_msg)
                await log_learning_activity(
                    db=db,
                    user_id=current_user.id,
                    subject_id=conv.subject_id,
                    topic_id=conv.topic_id,
                    activity_type="voice_session" if payload.input_mode == "voice" else "chat_message",
                    title=conv.title,
                    duration_seconds=max(10, latency_ms // 1000),
                    metadata_json={"language": payload.language, "mode": payload.learning_mode},
                )
                await db.commit()
                yield f"data: {json.dumps({'type': 'done', 'conversation_id': str(conv.id), 'assistant_message_id': str(assistant_msg.id), 'latency_ms': latency_ms})}\n\n"
            except AIServiceError as exc:
                await db.rollback()
                yield f"data: {json.dumps({'type': 'error', 'detail': exc.message, 'status_code': exc.status_code})}\n\n"
            except Exception as exc:
                await db.rollback()
                yield f"data: {json.dumps({'type': 'error', 'detail': str(exc), 'status_code': 500})}\n\n"

        await db.commit()
        return StreamingResponse(
            event_stream(),
            media_type="text/event-stream",
            headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
        )

    try:
        completion = await ai_service.complete(
            system_prompt=system_prompt,
            history=history,
            user_message=payload.message.strip(),
            model=chosen_model,
        )
    except AIServiceError as exc:
        await db.rollback()
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc

    assistant_msg = Message(
        conversation_id=conv.id,
        user_id=current_user.id,
        role="assistant",
        content=completion["content"],
        input_mode=payload.input_mode,
        language=payload.language,
        learning_mode=payload.learning_mode,
        model_used=completion["model"],
        tokens_used=completion.get("tokens_used"),
        latency_ms=completion["latency_ms"],
    )
    db.add(assistant_msg)
    await log_learning_activity(
        db=db,
        user_id=current_user.id,
        subject_id=conv.subject_id,
        topic_id=conv.topic_id,
        activity_type="voice_session" if payload.input_mode == "voice" else "chat_message",
        title=conv.title,
        duration_seconds=max(10, (completion.get("latency_ms") or 1000) // 1000),
        metadata_json={"language": payload.language, "mode": payload.learning_mode},
    )
    await db.commit()

    return ChatTurnResponse(
        conversation_id=conv.id,
        user_message_id=user_msg.id,
        assistant_message_id=assistant_msg.id,
        reply=assistant_msg.content,
        language=payload.language,
        learning_mode=payload.learning_mode,
        model_used=completion["model"],
        latency_ms=completion["latency_ms"],
        tokens_used=completion.get("tokens_used"),
    )

import uuid
from pathlib import Path
from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.ai import chat_with_tutor
from app.api.deps import get_current_user
from app.core.config import get_settings
from app.core.database import get_db
from app.models.document import Document
from app.models.user import User
from app.schemas.ai import ChatTurnRequest
from app.schemas.document import DocumentAskRequest, DocumentDetailOut, DocumentOut
from app.services.activity_service import log_learning_activity
from app.services.document_service import extract_pdf_content

router = APIRouter(prefix="/api/documents", tags=["Documents"])

ALLOWED_EXTENSIONS = {".pdf"}
ALLOWED_CONTENT_TYPES = {"application/pdf", "application/x-pdf", "application/octet-stream"}


@router.get("", response_model=List[DocumentOut])
async def list_documents(
    q: Optional[str] = Query(default=None, max_length=120),
    subject_id: Optional[UUID] = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> List[DocumentOut]:
    stmt = (
        select(Document)
        .where(Document.user_id == current_user.id)
        .order_by(desc(Document.created_at))
    )
    if subject_id:
        stmt = stmt.where(Document.subject_id == subject_id)
    if q:
        stmt = stmt.where(Document.original_filename.ilike(f"%{q.strip()}%"))
    docs = (await db.execute(stmt)).scalars().all()
    return [DocumentOut.model_validate(d) for d in docs]


@router.post("/upload", response_model=DocumentDetailOut, status_code=status.HTTP_201_CREATED)
async def upload_document(
    file: UploadFile = File(...),
    subject_id: Optional[UUID] = Form(default=None),
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    settings = get_settings()
    original_name = Path(file.filename or "document.pdf").name
    ext = Path(original_name).suffix.lower()

    if ext not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported file type. Only PDF (.pdf) documents are supported.",
        )

    if file.content_type and file.content_type.lower() not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported content type '{file.content_type}'. Please upload a valid PDF.",
        )

    content = await file.read()
    if len(content) > settings.max_upload_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
            detail=f"File exceeds maximum allowed size of {settings.MAX_UPLOAD_SIZE_MB} MB.",
        )

    user_dir = settings.upload_path / str(current_user.id)
    user_dir.mkdir(parents=True, exist_ok=True)
    stored_filename = f"{uuid.uuid4()}{ext}"
    storage_path = user_dir / stored_filename
    storage_path.write_bytes(content)

    extraction = extract_pdf_content(storage_path)

    doc = Document(
        user_id=current_user.id,
        subject_id=subject_id,
        filename=stored_filename,
        original_filename=original_name,
        content_type=file.content_type or "application/pdf",
        file_size_bytes=len(content),
        storage_path=str(storage_path),
        processing_status=extraction.status,
        error_message=extraction.error_message,
        page_count=extraction.page_count,
        extracted_text=extraction.extracted_text or None,
        word_count=extraction.word_count,
        summary=extraction.summary or None,
        is_scanned=extraction.is_scanned,
    )
    db.add(doc)
    await db.flush()
    await log_learning_activity(
        db=db,
        user_id=current_user.id,
        subject_id=subject_id,
        activity_type="document_uploaded",
        title=f"Uploaded PDF: {original_name}",
        metadata_json={"status": extraction.status, "pages": extraction.page_count},
    )
    await db.commit()
    await db.refresh(doc)
    return DocumentDetailOut.model_validate(doc)


@router.get("/{document_id}", response_model=DocumentDetailOut)
async def get_document(
    document_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> DocumentDetailOut:
    doc = (
        await db.execute(
            select(Document).where(
                Document.id == document_id, Document.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    return DocumentDetailOut.model_validate(doc)


@router.delete("/{document_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_document(
    document_id: UUID,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> None:
    doc = (
        await db.execute(
            select(Document).where(
                Document.id == document_id, Document.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")

    path = Path(doc.storage_path)
    if path.exists():
        path.unlink(missing_ok=True)
    await db.delete(doc)
    await db.commit()


@router.post("/{document_id}/ask")
async def ask_document(
    document_id: UUID,
    payload: DocumentAskRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    doc = (
        await db.execute(
            select(Document).where(
                Document.id == document_id, Document.user_id == current_user.id
            )
        )
    ).scalar_one_or_none()
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Document not found.")
    if doc.processing_status != "completed" or not doc.extracted_text:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=doc.error_message
            or "This document has no extractable text available for Q&A.",
        )

    chat_req = ChatTurnRequest(
        message=payload.question,
        conversation_id=payload.conversation_id,
        subject_id=doc.subject_id,
        document_id=doc.id,
        language=payload.language,
        learning_mode=payload.learning_mode,
        model_id=payload.model_id,
        input_mode="text",
        stream=False,
    )
    return await chat_with_tutor(payload=chat_req, current_user=current_user, db=db)

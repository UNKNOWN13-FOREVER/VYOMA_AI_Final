from dataclasses import dataclass
from pathlib import Path
import re

import pymupdf


@dataclass
class ExtractedDocumentResult:
    status: str  # completed | scanned_no_text | empty | failed
    page_count: int
    extracted_text: str
    word_count: int
    summary: str
    is_scanned: bool
    error_message: str | None = None


def extract_pdf_content(file_path: Path) -> ExtractedDocumentResult:
    """
    Extract text cleanly from a PDF using PyMuPDF.
    Explicitly detects empty files, corrupted PDFs, and scanned PDFs without embedded text.
    Does not falsely claim OCR.
    """
    if not file_path.exists():
        return ExtractedDocumentResult(
            status="failed",
            page_count=0,
            extracted_text="",
            word_count=0,
            summary="",
            is_scanned=False,
            error_message="Uploaded file not found on storage.",
        )

    if file_path.stat().st_size == 0:
        return ExtractedDocumentResult(
            status="empty",
            page_count=0,
            extracted_text="",
            word_count=0,
            summary="",
            is_scanned=False,
            error_message="The uploaded file is empty (0 bytes).",
        )

    try:
        with pymupdf.open(file_path) as doc:
            page_count = len(doc)
            if page_count == 0:
                return ExtractedDocumentResult(
                    status="empty",
                    page_count=0,
                    extracted_text="",
                    word_count=0,
                    summary="",
                    is_scanned=False,
                    error_message="The PDF contains zero pages.",
                )

            pages_text: list[str] = []
            has_images = False
            for idx, page in enumerate(doc, start=1):
                text = (page.get_text("text") or "").strip()
                if text:
                    pages_text.append(f"[Page {idx}]\n{text}")
                if page.get_images(full=False):
                    has_images = True

            full_text = "\n\n".join(pages_text).strip()
            cleaned_words = re.findall(r"\S+", full_text)
            word_count = len(cleaned_words)

            if word_count == 0:
                if has_images:
                    return ExtractedDocumentResult(
                        status="scanned_no_text",
                        page_count=page_count,
                        extracted_text="",
                        word_count=0,
                        summary=(
                            "This PDF appears to contain scanned images without selectable text. "
                            "OCR is not enabled in this deployment."
                        ),
                        is_scanned=True,
                        error_message=(
                            "No extractable text found (likely a scanned image PDF). "
                            "Upload a text-based PDF or paste relevant text into AI Tutor."
                        ),
                    )
                return ExtractedDocumentResult(
                    status="empty",
                    page_count=page_count,
                    extracted_text="",
                    word_count=0,
                    summary="",
                    is_scanned=False,
                    error_message="No text content was found in this PDF.",
                )

            preview_lines = [line.strip() for line in full_text.splitlines() if line.strip() and not line.startswith("[Page ")]
            summary = " ".join(preview_lines)[:380].strip()
            if len(" ".join(preview_lines)) > 380:
                summary += "..."

            return ExtractedDocumentResult(
                status="completed",
                page_count=page_count,
                extracted_text=full_text,
                word_count=word_count,
                summary=summary,
                is_scanned=False,
                error_message=None,
            )
    except Exception as exc:
        return ExtractedDocumentResult(
            status="failed",
            page_count=0,
            extracted_text="",
            word_count=0,
            summary="",
            is_scanned=False,
            error_message=f"Could not parse PDF document: {exc}",
        )

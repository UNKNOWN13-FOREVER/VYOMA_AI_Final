import pymupdf
import pytest
from httpx import AsyncClient

from tests.conftest import register_and_login


def _make_text_pdf(text: str) -> bytes:
    doc = pymupdf.open()
    page = doc.new_page()
    page.insert_text((72, 72), text)
    return doc.tobytes()


def _make_empty_pdf() -> bytes:
    doc = pymupdf.open()
    doc.new_page()
    return doc.tobytes()


@pytest.mark.asyncio
async def test_pdf_upload_extraction_and_error_cases(client: AsyncClient):
    auth = await register_and_login(client, email="docs@vyoma.ai")

    # 1. Valid text-based PDF
    pdf_bytes = _make_text_pdf("Photosynthesis converts light energy into chemical energy.")
    resp = await client.post(
        "/api/documents/upload",
        headers=auth["headers"],
        files={"file": ("biology_notes.pdf", pdf_bytes, "application/pdf")},
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["processing_status"] == "completed"
    assert body["page_count"] == 1
    assert body["word_count"] >= 6
    assert "Photosynthesis" in body["extracted_text"]

    # 2. Empty page PDF
    empty_resp = await client.post(
        "/api/documents/upload",
        headers=auth["headers"],
        files={"file": ("blank.pdf", _make_empty_pdf(), "application/pdf")},
    )
    assert empty_resp.status_code == 201
    assert empty_resp.json()["processing_status"] == "empty"

    # 3. Corrupted PDF
    bad_resp = await client.post(
        "/api/documents/upload",
        headers=auth["headers"],
        files={"file": ("corrupt.pdf", b"not-a-real-pdf-stream", "application/pdf")},
    )
    assert bad_resp.status_code == 201
    assert bad_resp.json()["processing_status"] == "failed"

    # 4. Unsupported extension
    txt_resp = await client.post(
        "/api/documents/upload",
        headers=auth["headers"],
        files={"file": ("malware.exe", b"MZ...", "application/octet-stream")},
    )
    assert txt_resp.status_code == 400

    # 5. List & Delete
    list_resp = await client.get("/api/documents", headers=auth["headers"])
    assert len(list_resp.json()) == 3
    del_resp = await client.delete(
        f"/api/documents/{body['id']}", headers=auth["headers"]
    )
    assert del_resp.status_code == 204

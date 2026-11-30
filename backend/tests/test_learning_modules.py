import json

import pytest
from httpx import AsyncClient

from app.services.ai_service import ai_service
from tests.conftest import register_and_login


@pytest.mark.asyncio
async def test_subjects_notes_practice_and_real_progress(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
):
    auth = await register_and_login(client, email="learner@vyoma.ai")

    # Create Subject & Topic
    subj = (
        await client.post(
            "/api/subjects",
            headers=auth["headers"],
            json={"name": "Mathematics", "code": "MATH101", "color": "#38BDF8"},
        )
    ).json()
    topic = (
        await client.post(
            f"/api/subjects/{subj['id']}/topics",
            headers=auth["headers"],
            json={"title": "Quadratic Equations", "description": "Roots and discriminant"},
        )
    ).json()

    # Mock AI for Note Generation + Practice Generation
    async def fake_complete(
        system_prompt: str,
        history: list,
        user_message: str,
        model=None,
        temperature=0.4,
        max_tokens=2048,
    ):
        if "assessment generator" in system_prompt:
            return {
                "content": json.dumps(
                    {
                        "questions": [
                            {
                                "question_type": "mcq",
                                "question_text": "What is the discriminant of ax^2 + bx + c = 0?",
                                "options": ["b^2 - 4ac", "b^2 + 4ac", "4ac - b^2", "2a"],
                                "correct_answer": "b^2 - 4ac",
                                "explanation": "Discriminant D = b^2 - 4ac determines root nature.",
                            },
                            {
                                "question_type": "numerical",
                                "question_text": "Find the sum of roots for x^2 - 5x + 6 = 0.",
                                "options": None,
                                "correct_answer": "5",
                                "explanation": "Sum of roots = -b/a = 5.",
                            },
                        ]
                    }
                ),
                "model": "google/gemini-2.0-flash-001",
                "tokens_used": 120,
                "latency_ms": 95,
            }
        return {
            "content": "# Quadratic Equations\n\nFormula: $x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$",
            "model": "google/gemini-2.0-flash-001",
            "tokens_used": 80,
            "latency_ms": 80,
        }

    monkeypatch.setattr(ai_service, "complete", fake_complete)

    note_resp = await client.post(
        "/api/notes/generate",
        headers=auth["headers"],
        json={
            "topic": "Quadratic Equations",
            "subject_id": subj["id"],
            "topic_id": topic["id"],
            "language": "en",
        },
    )
    assert note_resp.status_code == 201
    assert note_resp.json()["is_ai_generated"] is True

    # Start practice session
    session_resp = await client.post(
        "/api/practice/sessions",
        headers=auth["headers"],
        json={
            "topic_name": "Quadratic Equations",
            "subject_id": subj["id"],
            "topic_id": topic["id"],
            "difficulty": "medium",
            "language": "en",
            "question_type": "mixed",
            "num_questions": 2,
            "mode": "voice",
        },
    )
    assert session_resp.status_code == 201
    session = session_resp.json()
    assert len(session["questions"]) == 2

    # Answer both questions
    q1 = session["questions"][0]
    q2 = session["questions"][1]

    a1 = await client.post(
        f"/api/practice/sessions/{session['id']}/answer",
        headers=auth["headers"],
        json={"question_id": q1["id"], "user_answer": "b^2 - 4ac", "answer_mode": "voice"},
    )
    assert a1.status_code == 200
    assert a1.json()["is_correct"] is True

    a2 = await client.post(
        f"/api/practice/sessions/{session['id']}/answer",
        headers=auth["headers"],
        json={"question_id": q2["id"], "user_answer": "5", "answer_mode": "voice"},
    )
    assert a2.status_code == 200
    assert a2.json()["is_correct"] is True

    # Check progress analytics reflect real DB counts
    progress_resp = await client.get("/api/progress/overview", headers=auth["headers"])
    assert progress_resp.status_code == 200
    prog = progress_resp.json()
    assert prog["subjects_count"] == 1
    assert prog["topics_count"] == 1
    assert prog["completed_topics_count"] == 1
    assert prog["notes_count"] == 1
    assert prog["practice_sessions_count"] == 1
    assert prog["average_quiz_score"] == 100.0

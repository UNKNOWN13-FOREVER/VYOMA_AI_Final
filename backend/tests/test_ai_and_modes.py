import pytest
from httpx import AsyncClient

from app.services.ai_service import AIRateLimitError, ai_service
from tests.conftest import register_and_login


@pytest.mark.asyncio
async def test_ai_missing_key_returns_configuration_error(client: AsyncClient):
    auth = await register_and_login(client, email="ai_nokey@vyoma.ai")

    status_resp = await client.get("/api/ai/status")
    assert status_resp.status_code == 200
    assert status_resp.json()["configured"] is False

    chat_resp = await client.post(
        "/api/ai/chat",
        headers=auth["headers"],
        json={
            "message": "Explain Newton's second law",
            "language": "gu",
            "learning_mode": "EXPLAIN",
        },
    )
    assert chat_resp.status_code == 503
    assert "OPENROUTER_API_KEY" in chat_resp.json()["detail"]


@pytest.mark.asyncio
async def test_ai_rate_limit_error_and_multilingual_turn(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
):
    auth = await register_and_login(client, email="ai_ok@vyoma.ai")

    async def fake_rate_limited(*args, **kwargs):
        raise AIRateLimitError("OpenRouter rate limit reached (429).")

    monkeypatch.setattr(ai_service, "complete", fake_rate_limited)
    rl_resp = await client.post(
        "/api/ai/chat",
        headers=auth["headers"],
        json={"message": "Hello", "language": "en", "learning_mode": "EXPLAIN"},
    )
    assert rl_resp.status_code == 429

    captured = {}

    async def fake_complete(
        system_prompt: str,
        history: list,
        user_message: str,
        model=None,
        temperature=0.4,
        max_tokens=2048,
    ):
        captured["system_prompt"] = system_prompt
        captured["history"] = history
        captured["user_message"] = user_message
        return {
            "content": "ગુજરાતીમાં સમજૂતી: $F = ma$ એટલે બળ = દળ × પ્રવેગ.",
            "model": model or "google/gemini-2.0-flash-001",
            "tokens_used": 48,
            "latency_ms": 120,
        }

    monkeypatch.setattr(ai_service, "complete", fake_complete)

    voice_resp = await client.post(
        "/api/voice/turn",
        headers=auth["headers"],
        json={
            "message": "ન્યૂટનનો બીજો નિયમ સમજાવો",
            "language": "gu",
            "learning_mode": "STEP_BY_STEP",
            "depth": "simple",
        },
    )
    assert voice_resp.status_code == 200
    v_data = voice_resp.json()
    assert v_data["language"] == "gu"
    assert v_data["learning_mode"] == "STEP_BY_STEP"
    assert "Gujarati" in captured["system_prompt"]
    assert "STEP-BY-STEP" in captured["system_prompt"]

    # Follow-up in text mode shares the SAME conversation and preserves context
    follow_resp = await client.post(
        "/api/ai/chat",
        headers=auth["headers"],
        json={
            "conversation_id": v_data["conversation_id"],
            "message": "Give a daily life example",
            "language": "gu",
            "learning_mode": "EXPLAIN",
            "input_mode": "text",
        },
    )
    assert follow_resp.status_code == 200
    assert len(captured["history"]) == 2
    assert captured["history"][0]["content"] == "ન્યૂટનનો બીજો નિયમ સમજાવો"

    conv_detail = await client.get(
        f"/api/conversations/{v_data['conversation_id']}",
        headers=auth["headers"],
    )
    assert conv_detail.status_code == 200
    assert conv_detail.json()["source_channel"] == "mixed"
    assert len(conv_detail.json()["messages"]) == 4

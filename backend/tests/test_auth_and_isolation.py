import pytest
from httpx import AsyncClient

from tests.conftest import register_and_login


@pytest.mark.asyncio
async def test_health_endpoint(client: AsyncClient):
    resp = await client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["service"] == "VYOMA AI"
    assert body["organization"] == "Agentic Minds"


@pytest.mark.asyncio
async def test_register_login_refresh_and_password_reset(client: AsyncClient):
    auth_data = await register_and_login(
        client, email="priya@vyoma.ai", full_name="Priya Sharma", preferred_language="gu"
    )
    assert auth_data["user"]["email"] == "priya@vyoma.ai"
    assert auth_data["user"]["preferences"]["preferred_language"] == "gu"

    # Duplicate email rejected
    dup = await client.post(
        "/api/auth/register",
        json={
            "email": "priya@vyoma.ai",
            "full_name": "Priya Duplicate",
            "password": "AnotherPassword123",
        },
    )
    assert dup.status_code == 409

    # Login with valid and invalid credentials
    bad_login = await client.post(
        "/api/auth/login",
        json={"email": "priya@vyoma.ai", "password": "wrong-password"},
    )
    assert bad_login.status_code == 401

    good_login = await client.post(
        "/api/auth/login",
        json={"email": "priya@vyoma.ai", "password": "SecurePass123!"},
    )
    assert good_login.status_code == 200
    tokens = good_login.json()

    # Refresh token flow
    refresh_resp = await client.post(
        "/api/auth/refresh", json={"refresh_token": tokens["refresh_token"]}
    )
    assert refresh_resp.status_code == 200
    assert refresh_resp.json()["access_token"]

    # Password reset flow
    reset_req = await client.post(
        "/api/auth/password-reset/request", json={"email": "priya@vyoma.ai"}
    )
    assert reset_req.status_code == 200
    reset_token = reset_req.json()["reset_token_preview"]
    assert reset_token

    reset_confirm = await client.post(
        "/api/auth/password-reset/confirm",
        json={"token": reset_token, "new_password": "NewSecurePassword99!"},
    )
    assert reset_confirm.status_code == 200

    login_after_reset = await client.post(
        "/api/auth/login",
        json={"email": "priya@vyoma.ai", "password": "NewSecurePassword99!"},
    )
    assert login_after_reset.status_code == 200


@pytest.mark.asyncio
async def test_user_data_isolation(client: AsyncClient):
    user_a = await register_and_login(client, email="usera@vyoma.ai", full_name="User A")
    user_b = await register_and_login(client, email="userb@vyoma.ai", full_name="User B")

    # User A creates subject, conversation, note
    subj_resp = await client.post(
        "/api/subjects",
        headers=user_a["headers"],
        json={"name": "Physics", "code": "PHY101"},
    )
    assert subj_resp.status_code == 201
    subject_id = subj_resp.json()["id"]

    conv_resp = await client.post(
        "/api/conversations",
        headers=user_a["headers"],
        json={"title": "Thermodynamics Private Chat", "language": "hi"},
    )
    assert conv_resp.status_code == 201
    conv_id = conv_resp.json()["id"]

    note_resp = await client.post(
        "/api/notes",
        headers=user_a["headers"],
        json={"title": "Private Note", "content": "Secret formula", "language": "en"},
    )
    assert note_resp.status_code == 201
    note_id = note_resp.json()["id"]

    # User B cannot read or delete User A's resources
    assert (
        await client.get(f"/api/subjects/{subject_id}", headers=user_b["headers"])
    ).status_code == 404
    assert (
        await client.get(f"/api/conversations/{conv_id}", headers=user_b["headers"])
    ).status_code == 404
    assert (
        await client.get(f"/api/notes/{note_id}", headers=user_b["headers"])
    ).status_code == 404
    assert (
        await client.delete(f"/api/notes/{note_id}", headers=user_b["headers"])
    ).status_code == 404
    assert (
        await client.get("/api/subjects", headers=user_b["headers"])
    ).json() == []

import os
from pathlib import Path

import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker, create_async_engine

os.environ["APP_ENV"] = "test"
os.environ["SECRET_KEY"] = "test-secret-key-vyoma-ai-testing-only-2026"
os.environ["OPENROUTER_API_KEY"] = ""

from app.core.config import get_settings  # noqa: E402
from app.core.database import Base, get_db  # noqa: E402
from app.main import app  # noqa: E402


@pytest_asyncio.fixture()
async def test_env(tmp_path: Path):
    db_path = tmp_path / "test_vyoma.db"
    upload_dir = tmp_path / "uploads"
    upload_dir.mkdir(parents=True, exist_ok=True)
    os.environ["UPLOAD_DIR"] = str(upload_dir)
    get_settings.cache_clear()

    engine = create_async_engine(
        f"sqlite+aiosqlite:///{db_path}",
        connect_args={"check_same_thread": False},
    )
    session_maker = async_sessionmaker(
        engine, class_=AsyncSession, expire_on_commit=False
    )

    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    async def override_get_db():
        async with session_maker() as session:
            yield session

    app.dependency_overrides[get_db] = override_get_db
    yield {"session_maker": session_maker, "upload_dir": upload_dir, "db_path": db_path}
    app.dependency_overrides.clear()
    await engine.dispose()


@pytest_asyncio.fixture()
async def client(test_env):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://testserver") as ac:
        yield ac


async def register_and_login(
    client: AsyncClient,
    email: str = "student@vyoma.ai",
    full_name: str = "Aarav Patel",
    password: str = "SecurePass123!",
    preferred_language: str = "en",
) -> dict:
    resp = await client.post(
        "/api/auth/register",
        json={
            "email": email,
            "full_name": full_name,
            "password": password,
            "preferred_language": preferred_language,
        },
    )
    assert resp.status_code == 201, resp.text
    data = resp.json()
    return {
        "user": data["user"],
        "access_token": data["access_token"],
        "refresh_token": data["refresh_token"],
        "headers": {"Authorization": f"Bearer {data['access_token']}"},
    }

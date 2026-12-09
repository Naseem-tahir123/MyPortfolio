"""Test setup: a real Postgres database migrated with Alembic, and a fake Groq client.

TEST_DATABASE_URL points at a throwaway database (local Docker or the CI
service container). It replaces DATABASE_URL before the app is imported, so
tests never touch the database in backend/.env, and Groq is always faked.

Local database:
    docker run -d --name pf-test-pg -e POSTGRES_PASSWORD=test -e POSTGRES_DB=test -p 5432:5432 postgres:16
"""

import asyncio
import os

from sqlalchemy.engine import make_url

DEFAULT_TEST_DATABASE_URL = "postgresql+psycopg://postgres:test@localhost:5432/test"
TEST_DATABASE_URL = os.environ.get("TEST_DATABASE_URL", DEFAULT_TEST_DATABASE_URL)

# Tables are truncated between tests, so never run against anything that is
# not obviously a test database.
if "test" not in (make_url(TEST_DATABASE_URL).database or ""):
    raise RuntimeError("TEST_DATABASE_URL must point at a database whose name contains 'test'.")

os.environ["DATABASE_URL"] = TEST_DATABASE_URL
os.environ["GROQ_API_KEY"] = "test-key"
os.environ["ENV"] = "development"
os.environ.setdefault("JWT_SECRET", "ci-test-secret-at-least-32-chars-long")

from types import SimpleNamespace  # noqa: E402

import pytest  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine, text  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402

from alembic import command  # noqa: E402
from app.api import chat as chat_api  # noqa: E402
from app.api.deps import get_db  # noqa: E402
from app.core import rate_limit  # noqa: E402
from app.core.database import Base  # noqa: E402
from app.core.security import hash_password  # noqa: E402
from app.main import app  # noqa: E402
from app.models.admin_user import AdminUser  # noqa: E402
from app.services.chat_prompt import clear_prompt_cache  # noqa: E402

ADMIN_EMAIL = "admin@example.com"
ADMIN_PASSWORD = "correct-horse-battery"


@pytest.fixture(scope="session")
def engine():
    """Schema from `alembic upgrade head`, so migrations are exercised too."""
    engine = create_engine(TEST_DATABASE_URL)
    with engine.begin() as conn:
        conn.execute(text("DROP SCHEMA public CASCADE"))
        conn.execute(text("CREATE SCHEMA public"))
    command.upgrade(Config(os.path.join(os.path.dirname(__file__), "..", "alembic.ini")), "head")
    yield engine
    engine.dispose()


@pytest.fixture
def db(engine):
    tables = ", ".join(f'"{t.name}"' for t in Base.metadata.sorted_tables)
    session = sessionmaker(bind=engine, autoflush=False)()
    clear_prompt_cache()
    try:
        yield session
    finally:
        session.close()
        with engine.begin() as conn:
            conn.execute(text(f"TRUNCATE {tables} RESTART IDENTITY CASCADE"))
        clear_prompt_cache()


class FakeGroq:
    """Records the last request and returns a canned reply (or raises)."""

    def __init__(self):
        self.calls = []
        self.reply = "Naseem builds production RAG systems."
        self.finish_reason = "stop"
        self.error: Exception | None = None
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    def _create(self, **kwargs):
        self.calls.append(kwargs)
        if self.error:
            raise self.error
        message = SimpleNamespace(content=self.reply)
        return SimpleNamespace(choices=[SimpleNamespace(message=message, finish_reason=self.finish_reason)])


@pytest.fixture
def fake_groq(monkeypatch):
    fake = FakeGroq()
    monkeypatch.setattr(chat_api, "get_groq_client", lambda: fake)
    return fake


def stream_chunk(content=None, reasoning=None, finish_reason=None):
    """One Groq ChatCompletionChunk, reduced to the fields the endpoint reads."""
    delta = SimpleNamespace(content=content, reasoning=reasoning)
    return SimpleNamespace(choices=[SimpleNamespace(delta=delta, finish_reason=finish_reason)])


class FakeAsyncStream:
    def __init__(self, owner):
        self.owner = owner

    def __aiter__(self):
        return self._chunks()

    async def _chunks(self):
        for i, chunk in enumerate(self.owner.chunks):
            if self.owner.raise_after == i:
                raise self.owner.error
            if self.owner.delay:
                await asyncio.sleep(self.owner.delay)
            yield chunk
        if self.owner.raise_after == len(self.owner.chunks):
            raise self.owner.error

    async def close(self):
        self.owner.closed = True


class FakeAsyncGroq:
    """Streams scripted chunks; can raise mid-stream, stall, and records close()."""

    def __init__(self):
        self.calls = []
        self.chunks = [
            stream_chunk(reasoning="The user asks about work."),
            stream_chunk(content="Naseem builds "),
            stream_chunk(content="production RAG systems."),
            stream_chunk(finish_reason="stop"),
        ]
        self.error: Exception = RuntimeError("upstream exploded gsk_secret123")
        self.raise_after: int | None = None
        self.create_error: Exception | None = None
        self.delay = 0.0
        self.closed = False
        self.chat = SimpleNamespace(completions=SimpleNamespace(create=self._create))

    async def _create(self, **kwargs):
        self.calls.append(kwargs)
        if self.create_error:
            raise self.create_error
        return FakeAsyncStream(self)


@pytest.fixture
def fake_async_groq(monkeypatch):
    fake = FakeAsyncGroq()
    monkeypatch.setattr(chat_api, "get_async_groq_client", lambda: fake)
    return fake


@pytest.fixture
def client(db, fake_groq, fake_async_groq):
    for limiter in (*rate_limit.CHAT_LIMITERS, rate_limit.login_limiter):
        limiter._events.clear()
    app.dependency_overrides[get_db] = lambda: db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        for limiter in (*rate_limit.CHAT_LIMITERS, rate_limit.login_limiter):
            limiter._events.clear()


@pytest.fixture
def admin_user(db):
    admin = AdminUser(email=ADMIN_EMAIL, password_hash=hash_password(ADMIN_PASSWORD))
    db.add(admin)
    db.commit()
    return admin


@pytest.fixture
def admin_client(client, admin_user):
    """A client logged in as the admin; writes carry the CSRF header automatically."""
    res = client.post("/api/v1/auth/login", json={"email": ADMIN_EMAIL, "password": ADMIN_PASSWORD})
    assert res.status_code == 200
    client.headers["X-CSRF-Token"] = res.json()["csrf_token"]
    return client

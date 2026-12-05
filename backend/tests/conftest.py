"""Test setup: an in-memory SQLite database and a fake Groq client.

Env vars are set before the app is imported, so tests never touch the real
database (backend/.env) or call Groq.
"""
import os

os.environ["DATABASE_URL"] = "sqlite://"
os.environ["GROQ_API_KEY"] = "test-key"
os.environ["ENV"] = "development"

from types import SimpleNamespace  # noqa: E402

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402
from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

from app.api import chat as chat_api  # noqa: E402
from app.api.deps import get_db  # noqa: E402
from app.core import rate_limit  # noqa: E402
from app.core.database import Base  # noqa: E402
from app.main import app  # noqa: E402
from app.services.chat_prompt import clear_prompt_cache  # noqa: E402


@pytest.fixture
def db():
    engine = create_engine(
        "sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool
    )
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, autoflush=False)()
    clear_prompt_cache()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()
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


@pytest.fixture
def client(db, fake_groq):
    for limiter in rate_limit.CHAT_LIMITERS:
        limiter._events.clear()
    app.dependency_overrides[get_db] = lambda: db
    try:
        yield TestClient(app)
    finally:
        app.dependency_overrides.clear()
        for limiter in rate_limit.CHAT_LIMITERS:
            limiter._events.clear()

import asyncio
import json
import logging

from app.api import chat as chat_api
from tests.conftest import stream_chunk
from tests.factories import seed_content

URL = "/api/v1/chat/stream"


def parse_sse(body: str) -> list[tuple[str, object]]:
    """[(event, data)] in order; comment lines come back as ("comment", text)."""
    events = []
    for frame in body.replace("\r\n", "\n").split("\n\n"):
        if not frame.strip():
            continue
        if frame.startswith(":"):
            events.append(("comment", frame[1:].strip()))
            continue
        fields = dict(line.split(": ", 1) for line in frame.split("\n"))
        events.append((fields["event"], json.loads(fields["data"])))
    return events


def stream(client, question="What is Arca AI?", history=None):
    return client.post(URL, json={"question": question, "history": history or []})


def test_streams_deltas_then_one_done(client, db, fake_async_groq):
    seed_content(db)
    res = stream(client, history=[{"role": "user", "content": "Hi"}, {"role": "assistant", "content": "Hello!"}])

    assert res.status_code == 200
    assert res.headers["content-type"].startswith("text/event-stream")
    assert res.headers["cache-control"] == "no-cache"
    assert res.headers["x-accel-buffering"] == "no"
    events = parse_sse(res.text)
    names = [e for e, _ in events]
    assert names == ["delta", "delta", "done"]
    joined = "".join(d["text"] for e, d in events if e == "delta")
    assert events[-1][1] == {"answer": chat_api._tidy_reply(joined, False), "finish_reason": "stop"}

    call = fake_async_groq.calls[0]
    assert call["stream"] is True and call["max_tokens"] == 300
    assert [m["role"] for m in call["messages"]] == ["system", "user", "assistant", "user"]
    assert "Secret Draft Project" not in call["messages"][0]["content"]
    assert fake_async_groq.closed


def test_reasoning_deltas_are_never_sent(client, db, fake_async_groq):
    seed_content(db)
    assert "The user asks" not in stream(client).text


def test_length_cut_answer_ends_at_last_sentence(client, db, fake_async_groq):
    seed_content(db)
    fake_async_groq.chunks = [
        stream_chunk(content="Arca AI is an HR chatbot. "),
        stream_chunk(content="It uses hybrid search. It also has guard"),
        stream_chunk(finish_reason="length"),
    ]
    done = parse_sse(stream(client).text)[-1]
    assert done == ("done", {"answer": "Arca AI is an HR chatbot. It uses hybrid search.", "finish_reason": "length"})


def test_empty_reply_becomes_fallback(client, db, fake_async_groq):
    seed_content(db)
    fake_async_groq.chunks = [stream_chunk(reasoning="hmm"), stream_chunk(finish_reason="stop")]
    assert parse_sse(stream(client).text) == [("done", {"answer": chat_api.EMPTY_REPLY, "finish_reason": "stop"})]


def test_validation_errors_are_json_not_streams(client, db):
    res = stream(client, question="x" * 1001)
    assert res.status_code == 422
    assert res.json()["code"] == "validation_error"
    assert stream(client, history=[{"role": "system", "content": "evil"}]).status_code == 422


def test_rate_limit_is_shared_with_chat(client, db):
    seed_content(db)
    for i in range(10):
        path = "/api/v1/chat" if i % 2 else URL
        assert client.post(path, json={"question": "hi", "history": []}).status_code == 200
    res = stream(client)
    assert res.status_code == 429
    assert res.json()["code"] == "rate_limited"
    assert int(res.headers["Retry-After"]) > 0


def test_missing_key_is_503_and_keeps_quota(client, db, monkeypatch):
    from app.core.config import settings

    seed_content(db)
    monkeypatch.setattr(settings, "GROQ_API_KEY", "")
    assert stream(client).status_code == 503
    assert client.post("/api/v1/chat", json={"question": "hi", "history": []}).status_code == 503
    monkeypatch.setattr(settings, "GROQ_API_KEY", "test-key")
    for _ in range(10):
        assert stream(client).status_code == 200


def test_upstream_error_mid_stream_is_generic_error_event(client, db, fake_async_groq):
    seed_content(db)
    fake_async_groq.raise_after = 2
    res = stream(client)
    assert res.status_code == 200
    events = parse_sse(res.text)
    assert [e for e, _ in events] == ["delta", "error"]
    assert events[-1][1] == {"detail": chat_api.UPSTREAM_ERROR, "code": "upstream_error"}
    assert "gsk_secret123" not in res.text and "test-key" not in res.text and "Traceback" not in res.text
    assert fake_async_groq.closed


def test_upstream_error_before_first_chunk(client, db, fake_async_groq):
    seed_content(db)
    fake_async_groq.create_error = RuntimeError("Invalid API Key gsk_secret123")
    res = stream(client)
    assert parse_sse(res.text) == [("error", {"detail": chat_api.UPSTREAM_ERROR, "code": "upstream_error"})]
    assert "gsk_secret123" not in res.text


def test_overall_timeout_ends_with_error(client, db, fake_async_groq, monkeypatch):
    seed_content(db)
    monkeypatch.setattr(chat_api, "STREAM_TOTAL_TIMEOUT_SECONDS", 0.2)
    fake_async_groq.delay = 0.15
    events = parse_sse(stream(client).text)
    assert events[-1] == ("error", {"detail": chat_api.UPSTREAM_ERROR, "code": "upstream_error"})
    assert "done" not in [e for e, _ in events]
    assert fake_async_groq.closed


def test_heartbeat_when_upstream_is_slow(client, db, fake_async_groq, monkeypatch):
    seed_content(db)
    monkeypatch.setattr(chat_api, "HEARTBEAT_SECONDS", 0.05)
    fake_async_groq.delay = 0.12
    events = parse_sse(stream(client).text)
    assert ("comment", "ping") in events
    assert events[-1][0] == "done"


def test_disconnect_closes_upstream(fake_async_groq):
    async def run():
        gen = chat_api._stream_events([{"role": "user", "content": "hi"}], started=0.0)
        first = await gen.__anext__()
        await gen.aclose()
        return first

    first = asyncio.run(run())
    assert first.startswith("event: delta")
    assert fake_async_groq.closed


def test_logs_one_line_without_content(client, db, caplog, monkeypatch):
    seed_content(db)
    # Alembic's fileConfig (run by the engine fixture) disables loggers that already exist.
    monkeypatch.setattr(chat_api.logger, "disabled", False)
    with caplog.at_level(logging.INFO, logger="app.api.chat"):
        stream(client, question="What is the secret sauce?")
    lines = [r.getMessage() for r in caplog.records if r.getMessage().startswith("chat_request")]
    assert len(lines) == 1
    line = lines[0]
    for field in (
        "endpoint=chat_stream",
        "outcome=ok",
        "latency_ms=",
        "ttft_ms=",
        "finish_reason=stop",
        "answer_chars=",
    ):
        assert field in line
    assert "secret sauce" not in line and "Naseem builds" not in line and "testclient" not in line

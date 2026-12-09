import asyncio
import json
import logging
import time
from collections.abc import AsyncIterator

import anyio
from fastapi import APIRouter, Depends, Request, status
from fastapi.responses import StreamingResponse
from groq import AsyncGroq, Groq
from sqlalchemy.orm import Session
from starlette.concurrency import run_in_threadpool

from app.api.deps import client_ip, get_db
from app.core.config import settings
from app.core.errors import APIError
from app.core.rate_limit import CHAT_LIMITERS, check_and_hit
from app.schemas.chat import ChatRequest, ChatResponse
from app.services.chat_prompt import build_system_prompt

logger = logging.getLogger(__name__)
router = APIRouter()

# Model served by Groq. Verified against Groq's production model list (docs.groq.com/models).
CHAT_MODEL = "openai/gpt-oss-20b"
MAX_OUTPUT_TOKENS = 300
GROQ_TIMEOUT_SECONDS = 20
# Whole-stream cap, kept inside the serverless function limit.
STREAM_TOTAL_TIMEOUT_SECONDS = 25
# A comment line goes out when nothing else has for this long, so proxies keep the connection open.
HEARTBEAT_SECONDS = 15

UPSTREAM_ERROR = "The AI assistant could not answer right now. Please try again later."
EMPTY_REPLY = "Sorry, I couldn't put together an answer to that. Could you rephrase the question?"

SSE_HEADERS = {"Cache-Control": "no-cache", "X-Accel-Buffering": "no"}

COMPLETION_OPTIONS = {
    "model": CHAT_MODEL,
    "temperature": 0.2,  # low temperature for factual answers
    "max_tokens": MAX_OUTPUT_TOKENS,
    # gpt-oss reasons before answering and those tokens count toward the cap;
    # keep reasoning short so the answer fits.
    "reasoning_effort": "low",
}


def _tidy_reply(text: str | None, truncated: bool) -> str:
    """Strip whitespace; if the token cap cut the reply mid-sentence, end at the last full sentence."""
    reply = (text or "").strip()
    if truncated and reply:
        cut = max(reply.rfind(mark) for mark in (". ", "! ", "? ", ".\n", "!\n", "?\n"))
        if cut > len(reply) // 2:
            reply = reply[: cut + 1]
        elif not reply.endswith((".", "!", "?")):
            reply = reply.rstrip(" ,;:-") + " ..."
    return reply or EMPTY_REPLY


def get_groq_client() -> Groq:
    """Module-level so tests can monkeypatch it with a fake client."""
    return Groq(api_key=settings.GROQ_API_KEY, timeout=GROQ_TIMEOUT_SECONDS, max_retries=1)


def get_async_groq_client() -> AsyncGroq:
    """Streaming client; module-level so tests can monkeypatch it."""
    return AsyncGroq(api_key=settings.GROQ_API_KEY, timeout=GROQ_TIMEOUT_SECONDS, max_retries=1)


def _log_request(endpoint: str, outcome: str, started: float, **fields) -> None:
    """One line per request. Never includes question, answer, history or IP."""
    extra = " ".join(f"{k}={v}" for k, v in fields.items() if v is not None)
    latency_ms = round((time.monotonic() - started) * 1000)
    logger.info("chat_request endpoint=%s outcome=%s latency_ms=%d %s", endpoint, outcome, latency_ms, extra)


def _pre_checks(request: Request, endpoint: str, started: float) -> None:
    """Key first, then the limiter, so a misconfigured server never uses up a visitor's quota."""
    if not settings.GROQ_API_KEY:
        logger.error("GROQ_API_KEY is not set; /chat is unavailable.")
        _log_request(endpoint, "service_unavailable", started)
        raise APIError(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "The AI assistant is temporarily unavailable.",
            "service_unavailable",
        )

    retry_after = check_and_hit(CHAT_LIMITERS, client_ip(request))
    if retry_after is not None:
        _log_request(endpoint, "rate_limited", started)
        raise APIError(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "You've reached the chat limit. Please try again later.",
            "rate_limited",
            headers={"Retry-After": str(retry_after)},
        )


def _build_messages(payload: ChatRequest, db: Session) -> list[dict]:
    # The system prompt is the only system message. History goes back as
    # plain user/assistant turns (the schema rejects "system"), and the rules
    # tell the model to treat them as data.
    messages = [{"role": "system", "content": build_system_prompt(db)}]
    messages += [{"role": m.role, "content": m.content} for m in payload.history if m.content]
    messages.append({"role": "user", "content": payload.question})
    return messages


# Public on purpose: the visitor-facing chat widget calls this without a
# session. It is one of the two write-method routes not behind require_admin
# (with /chat/stream), so it is rate limited per IP: 10/hour and 50/day
# (app/core/rate_limit.py), shared between both routes.
@router.post("/chat", response_model=ChatResponse)
def ask_ai(payload: ChatRequest, request: Request, db: Session = Depends(get_db)):
    started = time.monotonic()
    _pre_checks(request, "chat", started)
    messages = _build_messages(payload, db)

    try:
        completion = get_groq_client().chat.completions.create(messages=messages, **COMPLETION_OPTIONS)
        choice = completion.choices[0]
        reply = _tidy_reply(choice.message.content, truncated=choice.finish_reason == "length")
    except Exception:
        # Details stay in the server log; the body never carries the stack or key.
        logger.exception("Groq chat completion failed (model=%s)", CHAT_MODEL)
        _log_request("chat", "upstream_error", started)
        raise APIError(status.HTTP_502_BAD_GATEWAY, UPSTREAM_ERROR, "upstream_error") from None

    _log_request("chat", "ok", started, finish_reason=choice.finish_reason, answer_chars=len(reply))
    return ChatResponse(answer=reply)


def _sse(event: str, data: dict) -> str:
    # json.dumps escapes newlines, so each event's data is a single line.
    return f"event: {event}\ndata: {json.dumps(data, ensure_ascii=False)}\n\n"


async def _stream_events(messages: list[dict], started: float) -> AsyncIterator[str]:
    """Yield SSE frames: `delta` per content chunk, then one `done` or one `error`.

    Reasoning deltas are never sent. The final answer in `done` goes through
    _tidy_reply, so the client replaces the streamed text with it.
    """
    loop = asyncio.get_running_loop()
    deadline = loop.time() + STREAM_TOTAL_TIMEOUT_SECONDS
    stream = None
    pending: asyncio.Future | None = None
    parts: list[str] = []
    finish_reason = None
    ttft_ms = None
    outcome = "ok"
    answer = ""

    def remaining() -> float:
        left = deadline - loop.time()
        if left <= 0:
            raise TimeoutError
        return left

    try:
        stream = await asyncio.wait_for(
            get_async_groq_client().chat.completions.create(messages=messages, stream=True, **COMPLETION_OPTIONS),
            timeout=remaining(),
        )
        chunks = stream.__aiter__()
        while True:
            if pending is None:
                pending = asyncio.ensure_future(chunks.__anext__())
            done, _ = await asyncio.wait({pending}, timeout=min(HEARTBEAT_SECONDS, remaining()))
            if not done:
                remaining()  # raises once the overall cap has passed
                yield ": ping\n\n"
                continue
            task, pending = pending, None
            try:
                chunk = task.result()
            except StopAsyncIteration:
                break
            choice = chunk.choices[0] if chunk.choices else None
            if choice is None:
                continue
            text = getattr(choice.delta, "content", None)
            if text:
                if ttft_ms is None:
                    ttft_ms = round((time.monotonic() - started) * 1000)
                parts.append(text)
                yield _sse("delta", {"text": text})
            if choice.finish_reason:
                finish_reason = choice.finish_reason

        answer = _tidy_reply("".join(parts), truncated=finish_reason == "length")
        yield _sse("done", {"answer": answer, "finish_reason": finish_reason or "stop"})
    except (asyncio.CancelledError, GeneratorExit):
        outcome = "disconnected"
        raise
    except TimeoutError:
        outcome = "timeout"
        logger.warning("Groq chat stream timed out after %ss (model=%s)", STREAM_TOTAL_TIMEOUT_SECONDS, CHAT_MODEL)
        yield _sse("error", {"detail": UPSTREAM_ERROR, "code": "upstream_error"})
    except Exception:
        outcome = "upstream_error"
        logger.exception("Groq chat stream failed (model=%s)", CHAT_MODEL)
        yield _sse("error", {"detail": UPSTREAM_ERROR, "code": "upstream_error"})
    finally:
        if pending is not None:
            pending.cancel()
        if stream is not None:
            # Shielded: on disconnect the surrounding scope is cancelled, and the
            # upstream connection must still be closed.
            with anyio.CancelScope(shield=True):
                try:
                    await stream.close()
                except Exception:
                    logger.warning("Closing the Groq stream failed", exc_info=True)
        _log_request(
            "chat_stream",
            outcome,
            started,
            ttft_ms=ttft_ms,
            finish_reason=finish_reason,
            answer_chars=len(answer) if outcome == "ok" else None,
        )


@router.post("/chat/stream")
async def stream_ai(payload: ChatRequest, request: Request, db: Session = Depends(get_db)):
    """Same contract as /chat, answered as Server-Sent Events.

    Validation, key, rate-limit and prompt errors are plain JSON with their
    real status. All database work happens here, before the stream opens.
    """
    started = time.monotonic()
    _pre_checks(request, "chat_stream", started)
    messages = await run_in_threadpool(_build_messages, payload, db)
    return StreamingResponse(_stream_events(messages, started), media_type="text/event-stream", headers=SSE_HEADERS)

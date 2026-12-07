import logging

from fastapi import APIRouter, Depends, Request, status
from groq import Groq
from sqlalchemy.orm import Session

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

UPSTREAM_ERROR = "The AI assistant could not answer right now. Please try again later."
EMPTY_REPLY = "Sorry, I couldn't put together an answer to that. Could you rephrase the question?"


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


# Public on purpose: the visitor-facing chat widget calls this without a
# session. It is the one write-method route not behind require_admin, so it is
# rate limited per IP: 10/hour and 50/day (app/core/rate_limit.py).
@router.post("/chat", response_model=ChatResponse)
def ask_ai(payload: ChatRequest, request: Request, db: Session = Depends(get_db)):
    retry_after = check_and_hit(CHAT_LIMITERS, client_ip(request))
    if retry_after is not None:
        raise APIError(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "You've reached the chat limit. Please try again later.",
            "rate_limited",
            headers={"Retry-After": str(retry_after)},
        )

    if not settings.GROQ_API_KEY:
        logger.error("GROQ_API_KEY is not set; /chat is unavailable.")
        raise APIError(
            status.HTTP_503_SERVICE_UNAVAILABLE,
            "The AI assistant is temporarily unavailable.",
            "service_unavailable",
        )

    # The system prompt is the only system message. History goes back as
    # plain user/assistant turns (the schema rejects "system"), and the rules
    # tell the model to treat them as data.
    messages = [{"role": "system", "content": build_system_prompt(db)}]
    messages += [{"role": m.role, "content": m.content} for m in payload.history if m.content]
    messages.append({"role": "user", "content": payload.question})

    try:
        completion = get_groq_client().chat.completions.create(
            messages=messages,
            model=CHAT_MODEL,
            temperature=0.2,  # low temperature for factual answers
            max_tokens=MAX_OUTPUT_TOKENS,
            # gpt-oss reasons before answering and those tokens count toward
            # the cap; keep reasoning short so the answer fits.
            reasoning_effort="low",
        )
        choice = completion.choices[0]
        reply = _tidy_reply(choice.message.content, truncated=choice.finish_reason == "length")
    except Exception:
        # Details stay in the server log; the body never carries the stack or key.
        logger.exception("Groq chat completion failed (model=%s)", CHAT_MODEL)
        raise APIError(status.HTTP_502_BAD_GATEWAY, UPSTREAM_ERROR, "upstream_error") from None

    return ChatResponse(answer=reply)

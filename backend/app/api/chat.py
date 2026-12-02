import logging

from app.core.config import settings
from fastapi import APIRouter, HTTPException
from groq import Groq
from app.core.ai_context import SYSTEM_PROMPT
from app.schemas.chat import ChatRequest, ChatResponse

logger = logging.getLogger(__name__)
router = APIRouter()

# Model served by Groq. Verified against Groq's production model list (docs.groq.com/models).
CHAT_MODEL = "openai/gpt-oss-20b"

@router.post("/chat", response_model = ChatResponse)
def ask_ai(payload: ChatRequest):
    if not settings.GROQ_API_KEY:
        logger.error("GROQ_API_KEY is not set; /chat is unavailable.")
        raise HTTPException(
            status_code = 503,
            detail = "The AI assistant is temporarily unavailable."
        )

    try:
        # Initialize the Groq client
        client = Groq(api_key=settings.GROQ_API_KEY)

        # Prepare the messages array: System prompt first, then history, then the current user question
        messages = [
            {"role":"system", "content": SYSTEM_PROMPT}
        ]

        # Add previous conversation history to maintain memory
        for msg in payload.history[-5:]:
            messages.append({"role": msg.role,"content": msg.content})

        # Add the latest user question
        messages.append({"role":"user","content":payload.question})

        chat_completion = client.chat.completions.create(
            messages=messages,
            model=CHAT_MODEL,
            temperature=0.2, # Use low temperature for factual answers
            max_tokens = 300
        )

        reply = chat_completion.choices[0].message.content
        return ChatResponse(answer=reply)

    except Exception:
        # Keep details server-side only; the client gets a generic message.
        logger.exception("Groq chat completion failed (model=%s)", CHAT_MODEL)
        raise HTTPException(
            status_code=500,
            detail="The AI assistant could not answer right now. Please try again later."
        )

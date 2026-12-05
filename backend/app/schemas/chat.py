from typing import Annotated, List, Literal

from pydantic import BaseModel, Field, StringConstraints

QUESTION_MAX_LENGTH = 1000
HISTORY_MAX_ITEMS = 10
# Assistant replies are capped at 300 tokens (~1200 characters); leave headroom.
HISTORY_CONTENT_MAX_LENGTH = 2000

Question = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=QUESTION_MAX_LENGTH)]
HistoryContent = Annotated[str, StringConstraints(strip_whitespace=True, max_length=HISTORY_CONTENT_MAX_LENGTH)]


class ChatMessage(BaseModel):
    # "system" is rejected (422): clients can never add system messages.
    role: Literal["user", "assistant"]
    content: HistoryContent


class ChatRequest(BaseModel):
    question: Question
    history: List[ChatMessage] = Field(default_factory=list, max_length=HISTORY_MAX_ITEMS)


class ChatResponse(BaseModel):
    answer: str

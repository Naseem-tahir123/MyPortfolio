from pydantic import BaseModel, Field
from typing import List, Literal

class ChatMessage(BaseModel):
    role: Literal["user", "assistant"]
    content: str

class ChatRequest(BaseModel):
    question: str = Field(max_length=1000)
    history: List[ChatMessage] = Field(default_factory=list, max_length=10)  # For conversation memory

class ChatResponse(BaseModel):
    answer: str

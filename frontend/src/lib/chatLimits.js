// Mirror the backend limits (backend/app/schemas/chat.py).
export const QUESTION_MAX_LENGTH = 1000;
export const HISTORY_MAX_ITEMS = 10;

// Messages kept in sessionStorage so a reload restores the conversation.
export const STORED_MESSAGES_MAX = 20;

// Client-side stream timeouts (spec 17, R3.5).
export const FIRST_BYTE_TIMEOUT_MS = 30_000;
export const IDLE_TIMEOUT_MS = 20_000;

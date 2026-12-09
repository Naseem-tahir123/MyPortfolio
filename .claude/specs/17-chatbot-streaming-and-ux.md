# 17 — Chatbot Streaming and UX

## Goal
Stream the AI assistant's answer to the visitor token by token, and fix the bugs and UX gaps found in the current chat code. Why: today the visitor sees "Thinking…" for the whole round trip, which includes gpt-oss reasoning time. Streaming also exposes problems in the widget that are harmless now but break once text arrives in pieces: screen readers would announce every chunk, and auto-scroll would fight the reader.

This spec builds on spec 11 (Chatbot hardening) and does not repeat it. Rate limits, validation, the database-generated prompt, the dialog semantics and the hero button stay as spec 11 defined them. Spec 11's open manual checks are still tracked in spec 11.

Each section below separates **Existing** behaviour (in the code today) from **Proposed** changes (to build).

## Current implementation (Existing)

### Backend
- `backend/app/api/chat.py`: a sync `POST /api/v1/chat` (`ask_ai`). Steps, in order:
  1. `check_and_hit(CHAT_LIMITERS, client_ip(request))`: 10 per IP per hour and 50 per day, sliding window, in memory (`app/core/rate_limit.py`). When blocked it returns 429 `rate_limited` with `Retry-After`. Blocked requests do not count.
  2. `GROQ_API_KEY` missing → 503 `service_unavailable`.
  3. `messages = [system: build_system_prompt(db)] + history (non-empty content only) + [user: question]`.
  4. `get_groq_client()` creates a new sync `Groq(timeout=20, max_retries=1)` for each request. Then `chat.completions.create(model="openai/gpt-oss-20b", temperature=0.2, max_tokens=300, reasoning_effort="low")`.
  5. `_tidy_reply(content, truncated=finish_reason == "length")` strips the text. When the reply was truncated it cuts back to the last full sentence if that is past the halfway point, and otherwise appends " ...". An empty reply becomes `EMPTY_REPLY`.
  6. Any exception is logged with `logger.exception`, and the client gets 502 `upstream_error` with the generic `UPSTREAM_ERROR` text.
  7. Response: `ChatResponse {"answer": str}`.
- `backend/app/schemas/chat.py`: `question` stripped, 1–1000 chars. `history` ≤ 10 items. `role` is `Literal["user","assistant"]`, so `system` gets 422. History `content` ≤ 2000 chars.
- `backend/app/services/chat_prompt.py`: `build_system_prompt(db)` renders the profile, published projects and published skills into `SYSTEM_PROMPT_TEMPLATE` (`app/core/ai_context.py`). It is cached for 5 minutes, keyed on a fingerprint of the content.
- `backend/app/core/errors.py`: every error has the shape `{"detail", "code"}`. A 422 also carries `errors[]`.
- `backend/app/main.py`: CORS with explicit origins, credentials allowed, `expose_headers=["Retry-After"]`.

### Frontend
- `frontend/src/layouts/PublicLayout.jsx`: lazy-loads `ChatWidget` inside `ChatProvider`. The widget stays mounted across route changes, so the conversation survives SPA navigation but not a reload.
- `frontend/src/context/ChatContext.jsx`: `isOpen`, `openChat(trigger)`, `closeChat`, `returnFocusRef`.
- `frontend/src/services/api.js`: `askAI(question, history)` sends an axios `POST /chat` and waits for the full JSON. There is no `AbortSignal` and no timeout. `resolvedBaseUrl` is module-private.
- `frontend/src/components/ChatWidget.jsx`:
  - `messages` is `[{role, content}]`. The greeting is shown but is not part of history.
  - `handleSend` adds the user bubble right away and calls `send(question, messages)`. On success, `send` replaces the list with `[...prior, user, assistant]`. On failure it sets `error {message, question}`. The retry resends with `messages.slice(0, -1)`.
  - While loading it shows a "Thinking…" bubble. Suggestion chips show while there are no messages. A character counter appears when 100 or fewer characters remain.
  - The log is `role="log" aria-live="polite" aria-relevant="additions text" aria-busy={loading}`.
  - Dialog: `role="dialog"` with `aria-labelledby`, focus goes to the input on open and back to the trigger on close, and Escape closes it.
  - Auto-scroll: `scrollIntoView` on every change to `messages`, `loading` or `error`.
- `frontend/src/lib/chatErrors.js`: maps 429 (wait time read from `Retry-After`), 422, network errors and other failures to user-facing copy.

### Deploy
- `frontend/vercel.json` rewrites `/api/:path*` to the backend Vercel project, which uses the FastAPI preset (spec 15).

### Tests
- `backend/tests/test_chat_api.py`: happy path, trimming, truncation, 422 cases, hourly and daily 429, generic 502, 503.
- `backend/tests/test_chat_prompt.py`: the prompt builder.
- `backend/tests/conftest.py`: the `FakeGroq` fixture returns one canned completion. It is patched in through `chat_api.get_groq_client`.
- `frontend/src/components/ChatWidget.test.jsx` (5 cases) and `frontend/src/lib/chatErrors.test.js`.

### Streaming
- **None, end to end.** The backend makes a single blocking completion call. In the browser, axios runs on XHR and cannot read a response body as a stream.

## Issues found (Existing)

| ID | Issue | Evidence | Severity |
|---|---|---|---|
| C1 | No streaming. The visitor waits for the whole answer, including reasoning time, with no partial output. | `chat.py`: `create(...)` without `stream=True`; `api.js` `askAI` | High |
| C2 | Orphan question. After a failed send, typing a new question clears the error, but the failed, unanswered question stays in `messages`. It is sent as history, so the model gets two user turns in a row, and the bubble never gets an answer. | `ChatWidget.jsx` `handleSend` → `send(question, messages)` | Medium |
| C3 | Modality is undefined. The eslint-disable comment says the dialog "handles Escape/Tab for its focus trap", but `handleKeyDown` only handles Escape and there is no `aria-modal`. The comment does not match the behaviour. | `ChatWidget.jsx`, dialog `onKeyDown` | Medium |
| C4 | The input uses `text-xs` (12px). iOS Safari zooms the page on focus for inputs under 16px. Message text is also `text-xs` on mobile. | `ChatWidget.jsx`, input and message `className` | Medium |
| C5 | The dialog height uses `100svh`. On mobile, an open on-screen keyboard can cover the input. | `ChatWidget.jsx`, dialog `className` | Medium |
| C6 | Auto-scroll runs on every change, even when the visitor has scrolled up to read. With streaming it would pull the view down on every token. | `ChatWidget.jsx`, `scrollIntoView` effect | Medium (High with streaming) |
| C7 | `aria-relevant="additions text"` on the whole log. With streaming, screen readers would announce every chunk. | `ChatWidget.jsx`, log `div` | High with streaming |
| C8 | No cancel or timeout. `askAI` takes no `signal` and axios has no timeout. On the server, Groq `timeout=20` × (`max_retries=1` + 1) can run past the serverless function limit. | `api.js`, `chat.py` | Medium |
| C9 | The 503 for a missing key still uses up the visitor's quota, because the limiter runs before the key check. | `chat.py`, check order | Low |
| C10 | Model output in markdown (`**bold**`, `- item`) shows as raw characters. URLs and the email address are not clickable. | `ChatWidget.jsx`: plain `<p>` with `whitespace-pre-line` | Low |
| C11 | Messages use `key={index}`. A message being updated in place while it streams needs a stable identity. | `ChatWidget.jsx`, message `map` | Low |
| C12 | The conversation is lost on reload, and there is no way to start a new one. | `ChatWidget.jsx`: state lives only in the component | Low |
| C13 | The 422 copy hard-codes "1000" instead of using the shared limit. | `chatErrors.js` | Low |
| C14 | No per-request observability: latency, finish reason and answer length are not logged. Only exceptions are logged. | `chat.py` | Low |
| — | Known and unchanged: the in-memory limiter is per instance, so on serverless the limits are approximate. This is already documented in `rate_limit.py`. | `rate_limit.py` docstring | Info |

## Scope (Proposed)

**In scope**
- A new streaming endpoint `POST /api/v1/chat/stream` (SSE over POST). The existing `POST /chat` stays as it is.
- A fetch-based streaming client, with fallback to `askAI`.
- Streaming rendering in the widget: incremental text, Stop, timeouts, a single screen-reader announcement, and scroll that stays put when the visitor has scrolled up.
- Fixes C2–C14 as described below.
- Per-tab persistence of the conversation in `sessionStorage`, and a "New conversation" control.

**Out of scope**
- Server-side chat history persistence (still out of scope, as in spec 11).
- Vector search or RAG.
- Shared or durable rate-limit storage.
- Changing the model or the output cap.
- WebSockets.

## Dependencies
- 11 (endpoint, schema, limiter, prompt builder and widget a11y baseline).
- 15 (deployed rewrite, used to check whether streams pass through unbuffered).

## Requirements

### R1 — Streaming endpoint (backend) — P0
- **R1.1** Add `POST /api/v1/chat/stream` in `backend/app/api/chat.py`. Request body: the existing `ChatRequest`, with no schema changes.
- **R1.2 Checks before the stream** run in this order: schema validation (422), `GROQ_API_KEY` present (503), `check_and_hit(CHAT_LIMITERS, ...)` (429 with `Retry-After`), then `build_system_prompt(db)`. Any failure returns the normal JSON `{detail, code}` with its real status code, and no stream is opened. One stream counts as one request on the existing limiters.
- **R1.3** All database access happens before the response starts. The streaming generator must not use the `get_db` session.
- **R1.4** Response: `StreamingResponse` with headers `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-cache`, `X-Accel-Buffering: no`.
- **R1.5 Event protocol** (SSE framing: `event:` line, `data:` line with one-line JSON, blank line):

  | Event | Data | When |
  |---|---|---|
  | `delta` | `{"text": "<chunk>"}` | Each non-empty `choices[0].delta.content`. Reasoning deltas and other non-content deltas are never sent. |
  | `done` | `{"answer": "<final text>", "finish_reason": "stop" \| "length"}` | Exactly once, last, on success. `answer` is `_tidy_reply(collected_text, truncated=finish_reason == "length")`. |
  | `error` | `{"detail": UPSTREAM_ERROR, "code": "upstream_error"}` | Upstream failure or overall timeout after the 200 has been sent. This is the last event. |
  | comment `: ping` | — | When no event has been sent for 15 seconds. |

- **R1.6** An `async def` endpoint using `groq.AsyncGroq` behind a new `get_async_groq_client()` seam, so tests can patch it the same way they patch `get_groq_client`. Run the sync prompt build with `starlette.concurrency.run_in_threadpool`. Keep `CHAT_MODEL`, `temperature=0.2`, `MAX_OUTPUT_TOKENS=300` and `reasoning_effort="low"`.
- **R1.7** Total stream time is capped at `STREAM_TOTAL_TIMEOUT_SECONDS = 25`. When the cap is hit, the stream ends with an `error` event.
- **R1.8** When the client disconnects or the task is cancelled, close the upstream Groq stream and stop generating.
- **R1.9** Errors are logged server-side with `logger.exception`, the same as `/chat`. No key, stack trace or upstream message ever appears in an event.
- **R1.10 Verify at implementation time** and record the results in Status:
  - the stream chunk shape in Groq SDK 1.7.0 for gpt-oss (`delta.content` vs a reasoning field), and how to close an async stream;
  - whether the Vercel Python runtime and the external rewrite in `frontend/vercel.json` deliver chunks without buffering. If they buffer, the feature still works and only loses the incremental display.

### R2 — C9 order fix on `/chat` — P1
- Move the `GROQ_API_KEY` check before `check_and_hit` in `ask_ai`, so a 503 does not count against the visitor. The order is then the same as in R1.2.

### R3 — Streaming client (frontend) — P0
- **R3.1** Add `streamChat({ question, history, signal, onDelta })` to `frontend/src/services/api.js`, using `fetch` and `response.body.getReader()`. Reuse the existing base URL: export `resolvedBaseUrl` or a small helper rather than duplicating the env logic.
- **R3.2** Put the incremental SSE parser in `frontend/src/lib/sse.js`. It must handle events split across reads, several events in one read, `\r\n` line endings, and comment lines (ignored).
- **R3.3** `onDelta(text)` is called for each `delta` event. The promise resolves with the `done` payload. It rejects on an `error` event, on a stream that ends without `done`, and on any non-2xx response.
- **R3.4** Error normalization: a non-2xx response rejects with `{ response: { status, headers: { 'retry-after': ... } } }`, so `chatErrorMessage` works unchanged. A failure after the 200 rejects with status 502. A network failure rejects without `response`. An abort rejects with `name === 'AbortError'`.
- **R3.5** Timeouts: reject if no first byte arrives within 30 seconds, or if nothing (data or ping) arrives for 20 seconds between chunks. Use the copy "The assistant took too long to answer. Please try again."
- **R3.6** Fallback: if `/chat/stream` returns 404 or 405, or `ReadableStream` is not available, call `askAI` and deliver its answer as a single `done`.

### R4 — Streaming rendering (widget) — P0 / P1
- **R4.1 (C11, P1)** Each message gets a stable `id`. Assistant messages carry `status: 'streaming' | 'done' | 'stopped' | 'error'`. Only `role` and `content` go into history.
- **R4.2 (P0)** Buffer deltas in a ref and flush them to state at most once per `requestAnimationFrame`.
- **R4.3 (P0)** Show "Thinking…" until the first delta arrives. After that, show the streaming bubble with a caret. The caret does not animate under `prefers-reduced-motion`.
- **R4.4 (P0)** When `done` arrives, replace the bubble's text with `done.answer` and set `status: 'done'`.
- **R4.5 (P1) Stop.** While a stream runs, a "Stop generating" button (`aria-label="Stop generating"`) replaces Send. Pressing it aborts the request, keeps the partial text, sets `status: 'stopped'` and shows a small "Stopped" label. A stopped reply with text counts as an assistant turn in history. A stopped reply with no text is removed together with its question.
- **R4.6 (P0) Errors.**
  - Before any delta: keep the existing error bubble and retry (no change from today).
  - After some deltas: keep the partial text, set `status: 'error'`, and show the error copy with "Try again" under it.
  - Retry resends the question with the history from before it, and drops the partial reply.
- **R4.7 (P0, C7) Announcements.**
  - Remove `aria-relevant="additions text"` from the log and set `aria-live="off"` explicitly; keep `role="log"`. (`role="log"` is implicitly `aria-live="polite"`, so leaving the attribute out would not silence it.)
  - Add one visually hidden `<p role="status" aria-live="polite">`. When a reply reaches `done`, it is set to "Assistant replied: {answer}". Errors are set the same way.
  - The streaming bubble has `aria-busy="true"` until it finishes.
- **R4.8 (P0, C6) Scroll.**
  - Auto-scroll only while the log is within 48px of the bottom.
  - Otherwise, show a "Jump to latest" button that scrolls to the bottom and turns auto-scroll back on.
  - Sending a message always scrolls to the bottom.
- **R4.9 (P0, C2)** When a new question is sent while an error is showing, first remove the failed, unanswered question (and any partial reply) from `messages`. History must never contain two user turns in a row.
- **R4.10 (P1)** Closing the widget does not cancel a stream that is running. The reply keeps arriving and is there when the visitor reopens it.

### R5 — Widget UX fixes — P1 / P2
- **R5.1 (C3, P1)** The dialog is **non-modal** on purpose, so the page stays usable while it is open. Remove the misleading eslint comment, or reword it to say Escape only. Do not add `aria-modal`. Tab moves through the dialog's controls and then on to the page.
- **R5.2 (C4, P1)** The input's font size is at least 16px below the `sm` breakpoint (it may be smaller from `sm` up). Message text is at least 14px at every width.
- **R5.3 (C5, P1)** Dialog height is `min(520px, calc(100dvh - 2rem))`, with the current `svh` value as the fallback for browsers without `dvh`.
- **R5.4 (C10, P2)**
  - Add `frontend/src/lib/renderChatText.jsx`. It turns assistant text into React elements: paragraphs (separated by blank lines), `- ` and `* ` bullet lists, `**bold**`, and auto-linked `https://` URLs and email addresses.
  - External links get `target="_blank" rel="noopener noreferrer"`, and emails get `mailto:`.
  - No `dangerouslySetInnerHTML`. Any HTML in the text renders as text.
  - User messages stay plain text.
- **R5.5 (C10, P2)** Add rule 7 to `SYSTEM_PROMPT_TEMPLATE` in `backend/app/core/ai_context.py`: "Write plain sentences. Short bullet lists are fine. Do not use tables, headings or code blocks."
- **R5.6 (C12, P2) Persistence.**
  - Save the conversation in `sessionStorage` under the key `chat:v1`, keeping the last 20 messages. Only messages with status `done` or `stopped` are saved. Restore them on mount.
  - Wrap every storage access in try/catch, and work normally without storage.
  - This is per tab only. Server-side persistence stays out of scope.
- **R5.7 (C12, P2)** A "New conversation" button in the header (`aria-label="Start a new conversation"`). It is disabled while a stream runs. Pressing it clears the messages, the error and the storage, brings back the suggestion chips and focuses the input.
- **R5.8 (C13, P2)** Export the question limit from one place (for example `frontend/src/lib/chatLimits.js`). Use it in both `ChatWidget.jsx` and the 422 copy in `chatErrors.js`.

### R6 — Observability — P2
- **R6.1 (C14)** Log one line at INFO for each `/chat` and `/chat/stream` request, with the fields `endpoint`, `outcome` (`ok`, `rate_limited`, `upstream_error`, `timeout`, `disconnected`, `service_unavailable`), `latency_ms`, `ttft_ms` (stream only), `finish_reason` and `answer_chars`.
- **R6.2** These lines never include question text, answer text, history or the client IP.

## Non-functional requirements
- **NFR1** Time to first visible token ≤ 2.5 seconds at p50 on the deployed site (10 manual samples, recorded in Status).
- **NFR2** While streaming, the widget re-renders no more than once per animation frame.
- **NFR3** No new runtime dependencies in the frontend or backend. The widget chunk grows by ≤ 3 KB gzipped (compare `vite build` output before and after).
- **NFR4** The security posture is unchanged from spec 11: the same limits and validation, no system role from clients, and no keys or stack traces in any response or event.
- **NFR5** The existing `POST /chat` contract and its tests stay unchanged, apart from the R2 order fix.

## Technical approach (summary)

### Backend
- `backend/app/api/chat.py`:
  - Factor the shared steps into helpers: `_pre_checks(request)` (key, then limiter) and `_build_messages(payload, db)`.
  - Add `get_async_groq_client()` and `stream_ai()`, which returns a `StreamingResponse` over an async generator.
  - The generator: iterate the Groq stream, collect the text, send a `delta` for each content chunk, then send `done` with `_tidy_reply`. Wrap it in `asyncio.timeout(STREAM_TOTAL_TIMEOUT_SECONDS)` and close the upstream stream in `finally`.
- Reuse what exists: `ChatRequest`, `check_and_hit`, `CHAT_LIMITERS`, `client_ip`, `APIError`, `build_system_prompt`, `_tidy_reply`, `UPSTREAM_ERROR`.

### Frontend
- `frontend/src/lib/sse.js`: the parser.
- `frontend/src/services/api.js`: `streamChat`.
- `frontend/src/components/ChatWidget.jsx`: the message model, rAF buffer, Stop, status node, scroll logic and UX fixes.
- `frontend/src/lib/renderChatText.jsx`: the renderer.
- `frontend/src/lib/chatErrors.js`: the shared limit, plus timeout copy for errors whose code says the request took too long.
- If the widget grows past readability, it may be split into a `useChatStream` hook. This is optional.

## Acceptance criteria

### Backend
- [ ] `POST /api/v1/chat/stream` with a valid body returns 200 `text/event-stream`, with at least one `delta` and exactly one `done`, which is the last event.
- [ ] Joining all `delta` texts and running them through `_tidy_reply` gives `done.answer`.
- [ ] With `finish_reason="length"`, `done.answer` ends at the last full sentence (the same result as `_tidy_reply` with `truncated=True`).
- [ ] An empty upstream reply gives `done.answer == EMPTY_REPLY`.
- [ ] Reasoning-only chunks produce no `delta` events.
- [ ] A 1001-character question returns 422 JSON with `code=validation_error`, not a stream.
- [ ] The 11th request in an hour (counting `/chat` and `/chat/stream` together) returns 429 JSON with `Retry-After` > 0.
- [ ] A missing key returns 503 on both endpoints and does not use up quota: after one 503, 10 successful requests are still allowed.
- [ ] Groq raising mid-stream gives a final `error` event with the generic detail. The body contains neither the key nor "Traceback".
- [ ] A stream that runs past `STREAM_TOTAL_TIMEOUT_SECONDS` ends with an `error` event.
- [ ] When the client disconnects, the upstream stream's `close()` is called.
- [ ] Log lines contain the R6.1 fields and do not contain the question text.

### Frontend
- [ ] The SSE parser gives the same events whether the input arrives whole, one byte at a time, or with `\r\n` endings.
- [ ] Text shows up in the assistant bubble before `done` arrives, and is replaced by `done.answer` when it does.
- [ ] "Stop generating" aborts the fetch, keeps the partial text and shows "Stopped". The next question's history includes that partial text as an assistant turn.
- [ ] Error after some deltas: the partial text stays, the error copy and "Try again" are shown, and retry sends the same question without the partial reply in history.
- [ ] A failed question followed by a new question: the history sent does not contain the failed question.
- [ ] The status node is updated once for each completed reply. The log has `aria-live="off"` and no `aria-relevant` that includes `text`.
- [ ] Scrolling up more than 48px during a stream: the scroll position does not change, and "Jump to latest" appears and works.
- [ ] A 404 from `/chat/stream` falls back to `askAI`, and the answer is shown.
- [ ] No first byte within 30 seconds (fake timers) shows the timeout copy with retry.
- [ ] `**bold**` renders as `<strong>`. A URL renders as `<a rel="noopener noreferrer" target="_blank">`. `<script>alert(1)</script>` in a reply renders as text.
- [ ] Reloading the page restores the conversation. "New conversation" clears it, brings back the chips and focuses the input.
- [ ] The 422 copy uses the shared limit constant.
- [ ] At a 375px viewport, the input's computed `font-size` is ≥ 16px.

### Manual (record the results in Status)
- [ ] Deployed preview: the first `delta` reaches the browser before the response completes (DevTools → Network → EventStream or timing). If it does not, record "rewrite buffers".
- [ ] Time to first visible token, p50 over 10 samples, is ≤ 2.5 seconds.
- [ ] NVDA or VoiceOver announces each finished reply once, and does not read individual chunks.
- [ ] iOS Safari: focusing the input does not zoom the page, and the input stays visible with the keyboard open.
- [ ] Tab from the last dialog control moves focus on to the page (non-modal, as R5.1 intends).

## Testing and verification
1. **pytest**
   - In `backend/tests/conftest.py`, add `FakeAsyncGroq` and a `fake_async_groq` fixture that patches `chat_api.get_async_groq_client`. It yields scripted chunks (content deltas, reasoning-only deltas, a final `finish_reason`), can raise after N chunks, can sleep to trigger the timeout, and records `close()`.
   - Add `backend/tests/test_chat_stream.py`, which parses SSE from `client.stream("POST", "/api/v1/chat/stream", json=...)`. Cover all backend acceptance criteria, using `caplog` for the log fields.
   - `backend/tests/test_chat_api.py` must pass unchanged. Add one test there for the R2 order: 503 does not use up quota.
2. **Vitest**
   - `frontend/src/lib/sse.test.js`: the parser.
   - `frontend/src/services/api.test.js`: `streamChat` with a mocked `fetch` returning a `ReadableStream`, covering errors, the 404 fallback and timeouts.
   - Extend `frontend/src/components/ChatWidget.test.jsx` (mock `streamChat`): streaming render, Stop, mid-stream error and retry, C2 history, the single status announcement, scroll behaviour (stub `scrollTop`/`scrollHeight`), and `sessionStorage` restore and clear.
   - `frontend/src/lib/renderChatText.test.jsx`: formatting and HTML-as-text.
   - The existing 5 widget tests and `chatErrors.test.js` still pass (they may be adjusted where they check the removed `aria-relevant`).
3. **Build:** `npm run build` and `npm run lint` are clean. Compare the widget chunk size against NFR3.
4. **Manual:** the checks listed above, on a Vercel preview.

## Implementation priorities
1. **P0:** R1, R3, R4.2–R4.4, R4.6–R4.9 (streaming end to end, plus the a11y, scroll and C2 fixes that streaming needs).
2. **P1:** R2, R4.1, R4.5, R4.10, R5.1–R5.3 (stop and abort, stable ids, modality, mobile fixes).
3. **P2:** R5.4–R5.8, R6 (rendering, persistence, new conversation, shared limits, logging).

## Relevant files
- **Change**
  - `backend/app/api/chat.py`
  - `backend/app/core/ai_context.py` (rule 7)
  - `backend/tests/conftest.py`
  - `frontend/src/services/api.js`
  - `frontend/src/components/ChatWidget.jsx`
  - `frontend/src/lib/chatErrors.js`
  - `frontend/src/components/ChatWidget.test.jsx`
- **Add**
  - `backend/tests/test_chat_stream.py`
  - `frontend/src/lib/sse.js` with `sse.test.js`
  - `frontend/src/lib/renderChatText.jsx` with `renderChatText.test.jsx`
  - `frontend/src/lib/chatLimits.js`
  - `frontend/src/services/api.test.js`
- **Reuse, no change**
  - `backend/app/schemas/chat.py`
  - `backend/app/core/rate_limit.py`
  - `backend/app/core/errors.py`
  - `backend/app/services/chat_prompt.py`
  - `frontend/src/context/ChatContext.jsx`

## Status
In progress: code complete on `feat/chat-streaming`; manual checks on a deployed preview still to do.

- **Tests:** pytest 94/94, including 14 new stream tests in `tests/test_chat_stream.py`; the existing `test_chat_api.py` passes unchanged. Vitest 179/179. ruff and eslint are clean.
- **R1.10, Groq SDK 1.7.0:** answer text arrives in `delta.content` and reasoning in `delta.reasoning`, so only `content` is forwarded. `AsyncStream.close()` is async.
- **Local live check (uvicorn + real Groq):** first `delta` at about 0.85 s, then incremental deltas and one `done`; no reasoning text in the stream.
- **Logging:** the per-request `chat_request` line appears under uvicorn. This needed an `app` logger handler in `app/main.py`, because uvicorn only configures its own loggers.
- **Bundle (NFR3):** the ChatWidget chunk went from 2.88 to 5.69 KB gzipped, and the main `index` chunk went from 13.14 to 12.39 KB. Net growth is about 2.1 KB, within the 3 KB budget.
- **Deviations from the text above:**
  - The streaming client lives in `frontend/src/services/chatApi.js` (with `askAI`), not `api.js`, so it stays in the lazily loaded chat chunk. `api.js` only exports `resolvedBaseUrl`.
  - The log uses `aria-live="off"` (see R4.7).
- **Still to do (manual):**
  - On a Vercel preview, check whether the `/api` rewrite passes chunks through unbuffered.
  - Time to first token p50 over 10 samples.
  - NVDA/VoiceOver hears each finished reply once.
  - iOS Safari: no zoom on focus; input stays visible with the keyboard open.
  - Tab moves on past the dialog.

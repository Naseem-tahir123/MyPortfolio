# 01 — Hygiene and Hotfixes

## Goal
Fix the defects that are wrong today, before any new feature is built on top of them. Why: the live site shows blank project descriptions, the chatbot names the wrong model, the frontend silently calls localhost when the env var is misnamed, and `/admin` deep links will 404 on Vercel.

## Scope
**In scope**
- Fix `Projects.jsx` to render `project.description` (B1).
- Change the chat model to the one the UI promises, or update the UI copy to match the model actually used (B4). Pick one and document it.
- Remove `from http import client` and `echo=True` from `backend/app/core/database.py` (B5). Read `DATABASE_URL` from env only.
- Read `VITE_API_BASE_URL` and fall back to `VITE_API_URL`. Throw a visible dev warning if neither is set. Do not silently fall back to localhost in production builds (B6).
- Add `frontend/vercel.json` with a SPA fallback rewrite to `/index.html`.
- Add `backend/.env.example` and `frontend/.env.example`.
- Fix the README: React 19, port 3000, correct file tree, correct env var names, correct model name.
- Remove unused `React` imports and stray "in future" comments.
- Remove `animate-in` classes or install `tw-animate-css` (pick one; recommended: remove and let spec 05 define motion).
- Tighten the `/chat` endpoint: cap `question` at 1000 chars, cap `history` at 10 items, validate history roles to `user` or `assistant` only (B4 partial; full hardening is spec 11).
- Stop returning raw exception text from `/chat` and `/health`. Log server-side and return a generic message.

**Out of scope**
- Authentication (spec 03). CORS redesign (spec 03). Rate limiting (spec 11). Design changes (spec 05).

## Dependencies
None. This is the first spec.

## Technical approach

### Files to modify
- `frontend/src/components/Projects.jsx`: line 67 `project.short_description` → `project.description`.
- `frontend/src/services/api.js`: `const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || import.meta.env.VITE_API_URL;` then throw a clear error at module load if undefined in `import.meta.env.PROD`. In dev, default to `http://localhost:8000/api/v1` with a `console.warn`.
- `backend/app/core/database.py`: remove `echo=True`. Add `pool_pre_ping=True`.
- `backend/app/api/chat.py`: fix model; validate payload; generic error messages.
- `backend/app/api/health.py`: generic error body; log details.
- `backend/app/schemas/chat.py`: add `max_length` to `question`, `max_items` to `history`, and `Literal["user","assistant"]` for role.
- `frontend/src/components/ChatWidget.jsx`, `VideoModel.jsx`: remove `animate-in` classes.
- `frontend/src/components/Hero.jsx`: no change in this spec (wiring is spec 11).
- `README.md`: correct the stated facts.

### Files to create
- `frontend/vercel.json`:
  ```json
  { "rewrites": [{ "source": "/(.*)", "destination": "/index.html" }] }
  ```
  Note: spec 15 will add the `/api/*` proxy rewrite. Do not add it here.
- `backend/.env.example` with `DATABASE_URL=`, `GROQ_API_KEY=`, `PROJECT_NAME=`.
- `frontend/.env.example` with `VITE_API_BASE_URL=`.

### Model decision
Recommend keeping the currently configured model string only if it is verified to exist in Groq's catalogue at implementation time. Otherwise, use the Llama 3.3 70B id used in the README. Document the final choice in the README.

## Acceptance criteria
- [ ] Each project card on `/` shows its `description` text. No blank description.
- [ ] `grep -r "short_description" frontend/src` returns no results.
- [ ] `grep -r "echo=True" backend/app` returns no results.
- [ ] Production build with neither `VITE_API_BASE_URL` nor `VITE_API_URL` set fails the build or throws at startup with a readable message.
- [ ] Visiting `/some/unknown/path` on the deployed frontend serves the SPA, not a Vercel 404.
- [ ] `POST /api/v1/chat` with a 1001-character question returns 422.
- [ ] `POST /api/v1/chat` with a history item of role `system` returns 422.
- [ ] Forcing a Groq error returns a generic message; the response body does not contain the exception class or stack text.
- [ ] `backend/.env.example` and `frontend/.env.example` exist and list every variable the code reads.
- [ ] README matches the code: React 19, port 3000, env var names, model name.
- [ ] No `animate-in` class remains in `frontend/src`.

## Testing and verification
1. `cd frontend && npm run build` succeeds with no warnings about missing env.
2. `cd frontend && npm run dev` opens on port 3000. Project cards show descriptions (run backend locally or point `VITE_API_BASE_URL` to the deployed API).
3. `cd backend && uv run uvicorn app.main:app --reload` starts without the SQL echo output.
4. Use `curl` or `/docs` to send the oversize and bad-role chat requests; confirm 422.
5. Trigger a Groq failure with an invalid key; confirm the generic error body.
6. After deploy to a Vercel preview: open `/x/y/z` and confirm the app loads.

## Status
Not started

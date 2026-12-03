# 03 — Admin Authentication

## Goal
Make sure only Naseem can write content. Today `POST /projects` and `POST /skills` are open to anyone (B2), and CORS allows any origin with credentials (B3). Why: the admin dashboard is pointless if the API stays public, and the current CORS setting cannot support cookie auth safely.

## Scope
**In scope**
- `admin_users` table with a single admin row (email + argon2 password hash).
- Login endpoint `POST /api/v1/auth/login` that sets an httpOnly, `Secure`, `SameSite=Strict` session cookie containing a signed JWT.
- `POST /api/v1/auth/logout` clears the cookie.
- `GET /api/v1/auth/me` returns the current admin or 401.
- Dependency `require_admin` applied to every write route and every `/admin/*` route.
- Lock existing `POST /projects` and `POST /skills` behind `require_admin`.
- Login rate limiting: 5 attempts per IP per 15 minutes, in-memory (acceptable for a single personal site; document the limitation).
- CSRF protection: double-submit token. Login returns a `csrf_token` in a readable cookie; mutating requests must echo it in `X-CSRF-Token`.
- CORS: `allow_origins` read from env `CORS_ORIGINS` (comma-separated). `allow_credentials=True` only with explicit origins. Remove `*`.
- Admin bootstrap CLI: `python -m app.scripts.create_admin` reads `ADMIN_EMAIL` and `ADMIN_PASSWORD` from env, creates or updates the admin. No public signup.

**Out of scope**
- Multiple admins, roles, password reset by email, 2FA (listed as future options). UI (spec 09).

## Dependencies
- 02 (adds the `admin_users` migration to the same Alembic chain).

## Technical approach

### Libraries (add to `backend/pyproject.toml`)
- `argon2-cffi` for password hashing.
- `pyjwt` for tokens.
- No passlib, no python-jose.

### Files to create
- `backend/app/models/admin_user.py`: `AdminUser(id, email unique, password_hash, created_at)`.
- `backend/app/core/security.py`: `hash_password`, `verify_password`, `create_access_token(sub, exp=8h)`, `decode_token`, `new_csrf_token`.
- `backend/app/core/rate_limit.py`: simple in-memory sliding window keyed by IP.
- `backend/app/api/auth.py`: login, logout, me.
- `backend/app/api/deps.py`: add `require_admin` (reads cookie, verifies JWT, checks CSRF header on non-GET).
- `backend/app/scripts/create_admin.py`.
- Alembic revision `003_admin_users.py`.

### Config (`backend/app/core/config.py`)
- `JWT_SECRET` (required in production, min 32 chars; fail startup if missing when `ENV=production`).
- `CORS_ORIGINS` (default `http://localhost:3000`).
- `COOKIE_DOMAIN` (optional).
- `ENV` (`development|production`).

### Cookies
- `access_token`: httpOnly, Secure (prod), SameSite=Strict, path `/`, max-age 8 h.
- `csrf_token`: not httpOnly, same flags otherwise.

### Route protection
- Every `POST`, `PUT`, `PATCH`, `DELETE` under `/api/v1/` except `/auth/login` requires `require_admin`.
- `GET` public endpoints remain public (spec 02).

## Acceptance criteria
- [ ] `POST /api/v1/projects` without a cookie returns 401. Same for `/skills`.
- [ ] Valid login sets `access_token` (httpOnly, Secure in prod, SameSite=Strict) and `csrf_token`.
- [ ] Wrong password returns 401 with a generic message; response time is similar for unknown email.
- [ ] Sixth failed login from the same IP within 15 minutes returns 429.
- [ ] A mutating request with a valid cookie but a missing or wrong `X-CSRF-Token` returns 403.
- [ ] A mutating request with cookie and matching CSRF token succeeds.
- [ ] `CORS_ORIGINS` unset in production fails startup. Response header `Access-Control-Allow-Origin` is never `*`.
- [ ] Logout clears both cookies.
- [ ] `create_admin` run twice updates the password instead of creating a duplicate row.
- [ ] Password hashes are argon2; no plaintext password stored or logged.
- [ ] Expired or tampered JWT returns 401.

## Testing and verification
1. pytest (spec 14 harness): tests for each acceptance item above using FastAPI `TestClient`.
2. Manual: `curl -i -X POST /api/v1/auth/login -d ...` and inspect `Set-Cookie` flags.
3. Manual: `curl -X POST /api/v1/projects` without cookie → 401.
4. Check `Access-Control-Allow-Origin` with `curl -H "Origin: https://evil.example"` → no allow header.

## Status
In progress: code complete; every acceptance item verified with TestClient against a throwaway SQLite DB. Not yet run: `alembic upgrade head` on Postgres/Neon, and committed pytest tests (spec 14 harness). `/chat` stays public on purpose (spec 11), the one exception to the write-route rule.

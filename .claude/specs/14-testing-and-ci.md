# 14 — Testing and CI

## Goal
Add an automated safety net: backend tests for auth and CRUD, frontend tests for the critical helpers and components, lint for both sides, and a GitHub Actions workflow that runs them on every push. Why: the repo has no tests, no lint, and no CI, and the admin work adds security-sensitive code that needs regression coverage.

## Scope
**In scope**
- Backend: `pytest` with `pytest-asyncio` not needed (sync app). `TestClient` with a test Postgres database (Neon branch or local Docker). Fixtures for admin login and CSRF.
- Backend lint: `ruff` (check and format) configured in `pyproject.toml`.
- Frontend: `vitest` + `@testing-library/react` + `jsdom`. One smoke test per key component.
- Frontend lint: ESLint flat config with `eslint-plugin-react-hooks` and `eslint-plugin-jsx-a11y`. Prettier optional, off by default.
- GitHub Actions workflow `.github/workflows/ci.yml`: two jobs (backend, frontend) on push and PR to `main`. Caches uv and npm.
- Test database for CI: a Postgres service container in the workflow (no Neon secret needed in CI).
- Coverage report printed; no coverage threshold in v1 (set after first run).

**Out of scope**
- End-to-end browser tests (Playwright suite). Visual regression. Load testing.

## Dependencies
- 03 and 04 (auth and admin API to test). Frontend tests can start after 05.

## Technical approach

### Backend
- `backend/tests/conftest.py`: creates schema from Alembic `upgrade head` against `TEST_DATABASE_URL`; yields `TestClient`; fixture `admin_client` logs in with test credentials set via env.
- `backend/tests/test_auth.py`: login success, wrong password, rate limit, logout, `/me`.
- `backend/tests/test_admin_projects.py`: CRUD, reorder, slug collision, URL validation, draft visibility.
- `backend/tests/test_admin_skills.py`: CRUD, duplicate name 409, reorder.
- `backend/tests/test_public.py`: profile and published-only lists.
- `backend/tests/test_chat.py`: validation (no Groq call; mock the client).

### Frontend
- `frontend/vitest.config.js` with jsdom environment.
- `frontend/src/lib/parseCaseStudy.test.js`.
- `frontend/src/components/Skills.test.jsx` (grouping).
- `frontend/src/admin/components/TagInput.test.jsx`.
- `frontend/src/admin/RequireAuth.test.jsx` (mocked `/auth/me`).

### CI workflow outline
```yaml
name: CI
on:
  push: { branches: [main] }
  pull_request: { branches: [main] }
jobs:
  backend:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:16
        env: { POSTGRES_PASSWORD: test, POSTGRES_DB: test }
        ports: ["5432:5432"]
    defaults: { run: { working-directory: backend } }
    steps:
      - uses: actions/checkout@v4
      - uses: astral-sh/setup-uv@v5
      - run: uv sync --frozen
      - run: uv run ruff check . && uv run ruff format --check .
      - run: uv run pytest
        env: { TEST_DATABASE_URL: "postgresql+psycopg://postgres:test@localhost:5432/test", JWT_SECRET: "ci-test-secret-at-least-32-chars-long" }
  frontend:
    runs-on: ubuntu-latest
    defaults: { run: { working-directory: frontend } }
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with: { node-version: 20, cache: npm, cache-dependency-path: frontend/package-lock.json }
      - run: npm ci
      - run: npm run lint
      - run: npm test
      - run: npm run build
```

## Acceptance criteria
- [ ] `uv run pytest` passes locally and in CI, with at least one test per admin endpoint group and each auth acceptance item from spec 03.
- [ ] `uv run ruff check .` passes with zero errors.
- [ ] `npm test` passes and includes `parseCaseStudy`, `Skills` grouping, `TagInput`, and `RequireAuth`.
- [ ] `npm run lint` passes with zero errors (warnings allowed only if listed in a baseline file).
- [ ] CI workflow runs on a PR and blocks merge on failure (branch protection is a manual setting; note in the PR).
- [ ] CI does not require any production secret.
- [ ] A deliberately broken test causes the workflow to fail (verified once on a throwaway branch).

## Testing and verification
1. Run each command locally before pushing.
2. Open a draft PR to trigger the workflow; confirm both jobs green.
3. Introduce a failing assertion on a throwaway branch; confirm red, then revert.

## Status
Done. Local verification passed (ruff, pytest on Postgres, ESLint, Vitest, build). CI run and branch protection: see PR.

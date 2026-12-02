# 02 — Data Model

## Goal
Give the content tables the fields the new public site and admin need: stable slugs, display order, publish status, timestamps, and a single Profile record for the hero, about, and contact content. Why: the current `Project` and `Skill` models cannot be reordered, linked by URL, or hidden without deleting, and hero and contact text has no table at all.

## Scope
**In scope**
- New `profile` table (singleton row, `id = 1`).
- `projects`: add `slug` (unique), `status` (`draft|published`), `sort_order` (int), `cover_image_url` (nullable), `created_at`, `updated_at`, `long_description` is NOT added (the existing `case_study` field is reused). Rename nothing; keep `description` and `case_study`.
- `skills`: add `sort_order`, `status`, `created_at`, `updated_at`.
- Alembic migration for all of the above.
- Seed script that inserts the current portfolio content (from the existing DB rows and the hardcoded hero/footer text) so the site looks the same after migration.
- Public read endpoints: `GET /api/v1/profile`, `GET /api/v1/projects` (published only, ordered), `GET /api/v1/skills` (published only, ordered), `GET /api/v1/projects/{slug}`.
- Pydantic schemas: `ProfileRead`, `ProfileUpdate`, `ProjectRead`, `ProjectCreate`, `ProjectUpdate`, `SkillRead`, `SkillCreate`, `SkillUpdate`.

**Out of scope**
- Writes and auth (specs 03, 04). Frontend changes (specs 06, 07). Experience and education tables (out of v1 scope).

## Dependencies
- 01 (fixed env and no `echo`, so migrations run cleanly).

## Technical approach

### Models
`backend/app/models/profile.py`
- `Profile`: `id` (int, PK, always 1), `name`, `headline`, `tagline` (Text), `about` (Text, Markdown-lite paragraphs separated by blank lines), `location`, `email`, `phone` (nullable), `linkedin_url`, `github_url`, `resume_url` (nullable), `available_for_work` (bool), `updated_at`.

`backend/app/models/project.py` additions:
- `slug: String(120), unique, index`. Generated from title on create, editable.
- `status: String(16), default "draft", index`.
- `sort_order: Integer, default 0, index`.
- `cover_image_url: String(500), nullable`.
- `created_at`, `updated_at`: `DateTime(timezone=True)`, server default `now()`, `updated_at` with `onupdate`.

`backend/app/models/skill.py` additions:
- `status`, `sort_order`, `created_at`, `updated_at`.

### Migration
- One Alembic revision `002_profile_and_content_fields.py`.
- Add columns with defaults, backfill `slug` from title (lowercase, hyphenated, unique suffix on collision), set `status = 'published'` for existing rows so the live site does not empty out.
- Create `profile` table.

### Seed
`backend/app/core/seed.py` with a function `seed_profile_if_empty(db)`. Values come from the hero and footer text currently in JSX and from `ai_context.py` profile block. Run through `python -m app.core.seed`. Idempotent.

### Public API
`backend/app/api/public.py` (or extend `projects.py`, `skills.py`):
- `GET /profile` → `ProfileRead`, 404 if missing.
- `GET /projects` → published only, ordered by `sort_order, id`.
- `GET /projects/{slug}` → published only, 404 otherwise.
- `GET /skills` → published only, ordered by `sort_order, id`.

Note: `GET /projects` currently returns all rows. Change to published-only. Existing clients keep working because all migrated rows are published.

### Files to modify
- `backend/app/models/__init__.py`: import `Profile`.
- `backend/app/schemas/project.py`, `skill.py`: add new fields and Read/Create/Update variants.
- `backend/app/api/projects.py`, `skills.py`: switch to `select()` style; filter by status on GET.
- `backend/app/main.py`: register profile router.

## Acceptance criteria
- [ ] `alembic upgrade head` on an empty DB creates all tables; on a copy of current prod data it succeeds with no data loss.
- [ ] Every existing project and skill row keeps its id, title, and content, and has a non-null unique slug and `status = published`.
- [ ] `GET /api/v1/profile` returns the seeded profile with all fields.
- [ ] `GET /api/v1/projects` returns published rows sorted by `sort_order`, then `id`.
- [ ] A row with `status = draft` does not appear in `GET /projects` or `GET /skills` and returns 404 at `GET /projects/{slug}`.
- [ ] `slug` is unique; creating two projects with the same title produces `slug` and `slug-2`.
- [ ] `updated_at` changes on update; `created_at` does not.
- [ ] Running the seed twice does not duplicate the profile row.
- [ ] Alembic downgrade of the new revision removes new columns cleanly.

## Testing and verification
1. Local Postgres (or a Neon dev branch): `alembic upgrade head`, then `alembic downgrade -1`, then `alembic upgrade head`.
2. Run `python -m app.core.seed` twice; check `SELECT count(*) FROM profile` returns 1.
3. `curl /api/v1/profile`, `/api/v1/projects`, `/api/v1/projects/<slug>`, and `/api/v1/skills`. Check JSON shapes against `ProfileRead` and `ProjectRead`.
4. Add pytest tests (spec 14 will set up the harness; this spec adds `tests/test_public_api.py` with the cases above, or a manual checklist if spec 14 is not yet done).

## Status
In progress: code complete and verified on local Postgres 18 (upgrade, downgrade, re-upgrade, seed twice, 27/27 API checks). Blocked on the Neon dev-branch run: no dev branch URL was available.

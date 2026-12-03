# 04 — Admin API

## Goal
Give the admin full CRUD for projects and skills, reordering, publish toggling, and profile editing, all behind auth. Why: the dashboard (specs 09–10) needs these endpoints, and the current API can only create.

## Scope
**In scope**
- Projects: `GET /admin/projects` (includes drafts), `POST`, `PATCH /{id}`, `DELETE /{id}`, `POST /reorder`.
- Skills: `GET /admin/skills`, `POST`, `PATCH /{id}`, `DELETE /{id}`, `POST /reorder`.
- Profile: `GET /admin/profile`, `PUT /admin/profile`.
- Validation: slug uniqueness, URL format checks, length limits.
- Consistent error shape: `{ "detail": "...", "code": "..." }`.

**Out of scope**
- Image upload (spec 16). Blog/testimonials (not planned for v1). Audit log.

## Dependencies
- 03 (auth), 02 (models and schemas).

## Technical approach

### Routes (`backend/app/api/admin.py`, router prefix `/admin`, all `Depends(require_admin)`)
| Method | Path | Body | Response |
|---|---|---|---|
| GET | `/admin/projects` | — | `list[ProjectRead]` incl. drafts |
| POST | `/admin/projects` | `ProjectCreate` | 201 `ProjectRead` |
| PATCH | `/admin/projects/{id}` | `ProjectUpdate` (all optional) | `ProjectRead` |
| DELETE | `/admin/projects/{id}` | — | 204 |
| POST | `/admin/projects/reorder` | `{ "ids": [int] }` | 204 |
| GET | `/admin/skills` | — | `list[SkillRead]` |
| POST | `/admin/skills` | `SkillCreate` | 201 |
| PATCH | `/admin/skills/{id}` | `SkillUpdate` | `SkillRead` |
| DELETE | `/admin/skills/{id}` | — | 204 |
| POST | `/admin/skills/reorder` | `{ "ids": [int] }` | 204 |
| GET | `/admin/profile` | — | `ProfileRead` |
| PUT | `/admin/profile` | `ProfileUpdate` | `ProfileRead` |

Legacy `POST /projects` and `POST /skills` (public paths from before) are removed or aliased to the admin versions with auth. Decide in implementation; document it.

### Behaviour
- `reorder` takes the full ordered list of ids; server assigns `sort_order = index`. Ids not in the list keep their order and go to the end; unknown ids return 422.
- `DELETE` on a project: hard delete. Cascading delete does not apply (no child tables yet). Return 404 if missing.
- `slug` regenerates only if the title changes and the admin does not supply a slug explicitly.
- `tech_stack`: max 12 items, each max 40 chars, deduplicated case-insensitively.
- `github_url`, `live_url`, `demo_video_url`: must be `https://` or empty. Reject `javascript:` and `data:` schemes.
- Skill `name` unique case-insensitively. Enforce with a `lower(name)` unique index in the migration.

### Files
- `backend/app/api/admin.py` (new).
- `backend/app/services/content.py`: slug generation, reorder logic, URL validation. This fills the currently empty `app/services/` folder.
- `backend/app/schemas/*.py`: add `Update` variants with all fields optional and `model_config = ConfigDict(extra="forbid")`.

## Acceptance criteria
- [ ] Every `/admin/*` route returns 401 without a cookie and 403 without a CSRF token on writes.
- [ ] `POST /admin/projects` creates a draft by default; `status=published` makes it appear on the public `GET /projects`.
- [ ] `PATCH` with an unknown field returns 422 (`extra=forbid`).
- [ ] `DELETE` removes the row; the public endpoint no longer returns it.
- [ ] `reorder` with `[3,1,2]` results in `sort_order` 0,1,2 for ids 3,1,2; public list order matches.
- [ ] Slug collision on create appends `-2`.
- [ ] `javascript:alert(1)` as `live_url` returns 422.
- [ ] Duplicate skill name (different case) returns 409.
- [ ] `PUT /admin/profile` updates `updated_at`; public `GET /profile` reflects the change immediately.

## Testing and verification
1. pytest with `TestClient` and a test database (spec 14). One test per acceptance item.
2. Manual pass in `/docs` (Swagger) after logging in through `/auth/login`.
3. Run the public-API checks from spec 02 after each admin write.

## Status
Done. Legacy `POST /projects` and `POST /skills` removed (not aliased): writes exist only under `/admin`.

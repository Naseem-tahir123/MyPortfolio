# 15 — Deploy and Launch

## Goal
Deploy the finished system safely on Vercel's free tier with Neon: two projects (frontend and backend) behind one origin via a rewrite, documented env variables, migrations run before traffic, a one-time admin bootstrap, and a rollback procedure. Why: today there is no `vercel.json`, no documented env list, and the SPA deep links and cross-origin cookies do not work.

## Scope
**In scope**
- Frontend Vercel project: root `frontend/`, build command `npm run build`, output `dist`.
- Backend Vercel project: root `backend/`, FastAPI preset (pinned Python 3.12 per existing commit).
- Same-origin routing: `frontend/vercel.json` rewrites `/api/:path*` to the backend project URL, and `/(.*)` to `/index.html` as SPA fallback (fallback added in spec 01; API rewrite here).
- Env checklist for both projects.
- Migration step: run `alembic upgrade head` as a deploy step or documented manual step against Neon before the new backend goes live.
- Admin bootstrap runbook: run `python -m app.scripts.create_admin` once with env vars, then unset them.
- Rollback: Vercel instant rollback to the previous deployment; migrations are forward-only, with a documented downgrade for spec 02 and 03.
- Domain: keep `naseemtahir-ai.vercel.app`. Custom domain is optional and out of scope.
- Preview deployments: each PR gets a preview; preview uses a Neon preview branch if the user creates one (optional).

**Out of scope**
- Paid hosting, CDN configuration beyond Vercel defaults, email sending.

## Dependencies
- All specs 01–14 for a full launch. Partial launch possible after 01–04 and 06–07.

## Technical approach

### Frontend `vercel.json` (final)
```json
{
  "rewrites": [
    { "source": "/api/:path*", "destination": "https://<backend-project>.vercel.app/api/:path*" },
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```
Order matters: API rewrite first. Replace `<backend-project>` with the real URL at deploy time. Do not commit the real URL if the user prefers; use a Vercel env-based approach or keep it in the file (it is public).

### Backend env (Vercel project settings)
| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Neon pooled connection string |
| `GROQ_API_KEY` | yes | Groq key |
| `JWT_SECRET` | yes | 32+ random chars |
| `CORS_ORIGINS` | yes | `https://naseemtahir-ai.vercel.app` |
| `ENV` | yes | `production` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | bootstrap only | Remove after first run |

### Frontend env (Vercel project settings)
| Variable | Required | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | optional | Default `/api/v1` when served via the rewrite |

### Runbook: first deploy
1. Create a Neon branch or confirm the production branch.
2. Set backend env vars. Deploy backend.
3. Run migrations: `DATABASE_URL=<prod> uv run alembic upgrade head` from a local shell (or a one-off Vercel job if available).
4. Run seed: `uv run python -m app.core.seed`.
5. Run admin bootstrap with `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then remove those env vars and redeploy.
6. Set frontend `vercel.json` with the backend URL. Deploy frontend.
7. Smoke test: `/`, `/projects`, `/projects/<slug>`, `/admin/login`, `/api/v1/profile`, login, one edit, logout.

### Rollback
- Frontend or backend bad deploy: Vercel dashboard → Deployments → Promote the previous good deployment.
- Migration problem: run the documented downgrade (`alembic downgrade -1`) for the last revision only, then roll back the code.

## Acceptance criteria
- [ ] `https://naseemtahir-ai.vercel.app/api/v1/profile` returns JSON through the frontend origin.
- [ ] Login sets cookies that work on the frontend origin (no cross-origin cookie issues).
- [ ] `https://naseemtahir-ai.vercel.app/projects/<slug>` loads directly, not 404.
- [ ] `ENV=production` with missing `JWT_SECRET` fails backend startup (tested in a preview).
- [ ] No secret is committed; `.env.example` lists all required vars (spec 01).
- [ ] Admin bootstrap env vars are removed from Vercel after first run (checked in dashboard).
- [ ] Rollback to the previous deployment restores the prior site in under 5 minutes (tested once on a preview).
- [ ] `robots.txt` and `sitemap.xml` are served from the frontend origin.

## Testing and verification
1. Preview deployment from a PR; run the smoke test list against the preview URL.
2. Production smoke test after promoting.
3. Trigger a deliberate bad deploy on a preview to confirm rollback steps.

## Status
Code and docs done: `frontend/vercel.json` API rewrite (backend hostname is a `BACKEND-PROJECT` placeholder), same-origin `/api/v1` default, `docs/DEPLOY.md` runbook. Pending, needs the owner: real backend URL, Vercel env vars, production migration/seed/admin bootstrap, and the deployed-site acceptance checks.

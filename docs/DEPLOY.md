# Deploy and launch runbook

Two Vercel projects (free tier) plus Neon Postgres, served from one origin:
`https://naseemtahir-ai.vercel.app` (frontend) proxies `/api/*` to the backend project, so
the `SameSite=Strict` admin cookies work.

## Projects

| | Root directory | Preset | Build |
|---|---|---|---|
| Frontend | `frontend` | Vite | `npm run build`, output `dist` |
| Backend | `backend` | FastAPI (Python 3.12, see `backend/.python-version`) | default |

## Environment variables

Backend (Vercel project settings):

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Neon pooled connection string (`postgresql+psycopg://...?sslmode=require`) |
| `GROQ_API_KEY` | yes | Groq key |
| `BLOB_READ_WRITE_TOKEN` | no | Vercel Blob read/write token for admin image uploads (backend only). Without it, `POST /admin/uploads` returns 503 |
| `JWT_SECRET` | yes | 32+ random chars: `python -c "import secrets; print(secrets.token_urlsafe(48))"` |
| `CORS_ORIGINS` | yes | `https://naseemtahir-ai.vercel.app` |
| `ENV` | yes | `production` (startup fails without `JWT_SECRET` / `CORS_ORIGINS`) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | bootstrap only | Never set these on Vercel; run the script locally (below) |

Frontend: `VITE_API_BASE_URL` is optional and should stay **unset** in production (the app uses
`/api/v1` through the rewrite). `PRERENDER_API_URL` (absolute `https://<backend>.vercel.app/api/v1`)
is optional and build-only, so sitemap/prerender can include published projects.

## First deploy

1. Create or confirm the Neon production branch.
2. Set backend env vars in Vercel and deploy the backend.
3. Migrate, from `backend/` in a local shell:
   `DATABASE_URL=<prod> uv run alembic upgrade head`
4. Seed: `DATABASE_URL=<prod> uv run python -m app.core.seed`
5. Create the admin locally (credentials stay out of Vercel):
   `DATABASE_URL=<prod> ADMIN_EMAIL=... ADMIN_PASSWORD=... uv run python -m app.scripts.create_admin`
6. In `frontend/vercel.json`, replace `BACKEND-PROJECT` with the backend project's real
   hostname and commit. Deploy the frontend.
7. Smoke test: `/`, `/projects`, `/projects/<slug>`, `/admin/login`, `/api/v1/profile`,
   `/robots.txt`, `/sitemap.xml`, login, one edit, logout.

Run migrations before promoting a backend that needs them.

## Preview deployments

Each PR gets a preview. Optionally create a Neon branch and point the preview's `DATABASE_URL`
at it. Run the smoke list against the preview URL. To check the production guard, deploy a
preview with `ENV=production` and no `JWT_SECRET`; startup must fail.

## Rollback

- Bad deploy (either project): Vercel dashboard, Deployments, promote the previous good deployment.
- Bad migration: from `backend/`, `DATABASE_URL=<prod> uv run alembic downgrade -1` (last
  revision only), then roll back the code. Migrations are forward-only otherwise; downgrades exist
  for `003` (admin users, drops the table and its admins) and `002` (profile/content fields, drops
  the added columns and their data). Take a Neon branch/snapshot first.

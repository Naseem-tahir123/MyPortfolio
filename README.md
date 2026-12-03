# Naseem Tahir — AI Engineer Portfolio

A full-stack AI engineering portfolio featuring production-oriented LLM systems, hybrid RAG pipelines, and a cloud-native backend.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-naseemtahir--ai.vercel.app-10b981?style=for-the-badge\&logo=vercel\&logoColor=white)](https://naseemtahir-ai.vercel.app)
[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=for-the-badge\&logo=fastapi\&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/Frontend-React%2019-61DAFB?style=for-the-badge\&logo=react\&logoColor=black)](https://react.dev/)
[![PostgreSQL](https://img.shields.io/badge/Database-Neon%20PostgreSQL-336791?style=for-the-badge\&logo=postgresql\&logoColor=white)](https://neon.tech/)
[![Groq](https://img.shields.io/badge/AI%20Engine-Groq%20GPT--OSS%2020B-F05032?style=for-the-badge\&logo=ai\&logoColor=white)](https://groq.com/)
[![Tailwind CSS](https://img.shields.io/badge/Styling-Tailwind%20CSS-38B2AC?style=for-the-badge\&logo=tailwind-css\&logoColor=white)](https://tailwindcss.com/)

**[Live Portfolio](https://naseemtahir-ai.vercel.app)** · **[API Documentation](https://naseemtahir-ai.vercel.app/docs)** · **[LinkedIn](https://linkedin.com/in/naseem-tahir-balti)**

## Overview

This project is more than a static portfolio. It is a full-stack application designed to demonstrate practical AI engineering, backend architecture, and production-ready development practices.

### Key Features

* **Full-stack architecture:** React 19 + Vite frontend with a FastAPI backend.
* **Database-driven content:** Skills, projects, and metadata stored in Neon PostgreSQL using SQLAlchemy 2.0.
* **Grounded AI assistant:** Groq-powered GPT-OSS 20B agent that answers questions using a curated engineering knowledge base.
* **Hybrid RAG experience:** Demonstrates retrieval-based AI systems, including pgvector and BM25 concepts.
* **Migration management:** Version-controlled database schema changes with Alembic.
* **Performance-focused UI:** On-demand project videos and a responsive, component-based interface.

## Architecture

```text
React 19 + Vite + Tailwind CSS
              │
              ▼
       FastAPI REST API
              │
       ┌──────┴──────┐
       ▼             ▼
Neon PostgreSQL   Groq GPT-OSS 20B
SQLAlchemy 2.0   Grounded AI Agent
Alembic          Conversation History
```

## Engineering Highlights

### Grounded AI Agent

* Endpoint: `/api/v1/chat`
* Powered by Groq and `openai/gpt-oss-20b`.
* Limits: questions up to 1000 characters, up to 10 history items, history roles limited to `user` and `assistant`.
* Uses curated system context to provide relevant, experience-based responses.
* Maintains a sliding conversation history to preserve context within token limits.
* Includes optimistic UI updates and automatic chat scrolling.

### Project Case Studies

Projects are presented using an engineering-focused format:

**Problem → Approach → Architecture & Guardrails → Result**

Featured examples include:

* **Arca AI:** Internal HR chatbot using hybrid RAG and security guardrails.
* **TBB Travel Assistant:** FAQ retrieval system built with PostgreSQL, pgvector, and Cohere embeddings.

### Database & Backend

* SQLAlchemy 2.0 declarative models.
* Alembic migrations for version-controlled schema changes.
* FastAPI dependency injection for database session management.
* Pydantic V2 for request validation and response serialization.

## Tech Stack

| Layer           | Technology              |
| --------------- | ----------------------- |
| Frontend        | React 19, Vite          |
| Styling         | Tailwind CSS            |
| Icons & Media   | Lucide React            |
| HTTP Client     | Axios                   |
| Backend         | FastAPI, Uvicorn        |
| Validation      | Pydantic V2             |
| Database        | Neon PostgreSQL         |
| ORM             | SQLAlchemy 2.0          |
| Migrations      | Alembic                 |
| AI              | Groq Cloud SDK, GPT-OSS 20B |
| Package Manager | uv                      |
| Deployment      | Vercel                  |

## Project Structure

```text
MyPortfolio/
├── .claude/specs/            # Build specs for the portfolio upgrade
├── backend/
│   ├── alembic/              # Database migrations
│   ├── app/
│   │   ├── api/              # API routes (health, auth, admin, projects, skills, profile, chat)
│   │   ├── core/             # Configuration, database, AI context
│   │   ├── models/           # SQLAlchemy models
│   │   ├── schemas/          # Pydantic schemas
│   │   ├── services/         # Content rules (slugs, reorder, validation)
│   │   └── main.py           # FastAPI application
│   ├── .env.example
│   ├── pyproject.toml
│   └── requirements.txt
│
└── frontend/
    ├── src/
    │   ├── components/       # UI components
    │   ├── pages/            # Application pages
    │   ├── services/         # API communication
    │   ├── App.jsx
    │   └── main.jsx
    ├── .env.example
    ├── index.html
    ├── vercel.json           # SPA fallback rewrite
    └── vite.config.js
```

## API Reference

All endpoints are prefixed with `/api/v1`.

| Method | Endpoint     | Description                     |
| ------ | ------------ | ------------------------------- |
| GET    | `/health`    | Check API and database health   |
| GET    | `/skills`    | Published skills, in order      |
| GET    | `/projects`  | Published projects, in order    |
| GET    | `/projects/{slug}` | One published project     |
| GET    | `/profile`   | The site profile                |
| POST   | `/chat`      | Ask the AI assistant a question |

### Admin endpoints

All need the admin session cookie; writes also need the `X-CSRF-Token` header (see *Admin authentication* below).

| Method | Endpoint | Body | Response |
| ------ | -------- | ---- | -------- |
| GET | `/admin/projects` | — | all projects, drafts included |
| POST | `/admin/projects` | `ProjectCreate` | 201, draft unless `status: "published"` |
| PATCH | `/admin/projects/{id}` | any subset of the fields | updated project |
| DELETE | `/admin/projects/{id}` | — | 204 (hard delete) |
| POST | `/admin/projects/reorder` | `{"ids": [3, 1, 2]}` | 204 |
| GET / POST | `/admin/skills` | — / `SkillCreate` | list / 201 |
| PATCH / DELETE | `/admin/skills/{id}` | `SkillUpdate` / — | skill / 204 |
| POST | `/admin/skills/reorder` | `{"ids": [...]}` | 204 |
| GET / PUT | `/admin/profile` | — / any subset of the profile fields | profile |

* The old public `POST /projects` and `POST /skills` are removed; use the `/admin` routes.
* Reorder: listed ids get `sort_order` 0..n-1; unlisted rows keep their order after them; unknown or repeated ids are a 422.
* Slugs come from the title (a clash gets `-2`, `-3`, ...) and change when the title changes, unless a slug is sent. An explicit slug that is taken is a 409.
* URLs must be `https://` or empty. `tech_stack`: at most 12 items of 40 characters, deduplicated ignoring case. Skill names are unique ignoring case (409). Unknown fields are a 422.
* Every error body is `{"detail": "...", "code": "..."}`; validation errors add an `errors` list with one entry per field.

Interactive Swagger documentation is available at `/docs`.

## Local Development

### Prerequisites

* Python 3.11+
* Node.js 18+
* uv and npm
* PostgreSQL database or a Neon connection string
* Groq API key

### 1. Clone the Repository

```bash
git clone https://github.com/Naseem-tahir123/naseem-ai-portfolio.git
cd naseem-ai-portfolio
```

### 2. Configure the Backend

```bash
cd backend
uv venv
source .venv/bin/activate  # Windows: .venv\Scripts\activate
uv sync
```

Create `backend/.env` (a template is in `backend/.env.example`):

```env
PROJECT_NAME="Naseem AI Portfolio API"
DATABASE_URL="postgresql+psycopg://<username>:<password>@<host>/<dbname>?sslmode=require"
GROQ_API_KEY="gsk_your_groq_api_key_here"
ENV=development
JWT_SECRET=""      # 32+ chars; optional in development, required in production
CORS_ORIGINS=""    # comma-separated origins; defaults to localhost:3000 in development
COOKIE_DOMAIN=""   # optional
```

`DATABASE_URL` has no default and must be set. With `ENV=production` the API refuses to start unless `JWT_SECRET` (at least 32 characters) and `CORS_ORIGINS` are set; `*` is never accepted as an origin. Never commit real values.

Run migrations:

```bash
alembic upgrade head
```

Create the admin account (credentials come from the environment only, never from a file; run it again to change the password):

```bash
# bash
ADMIN_EMAIL="you@example.com" ADMIN_PASSWORD="a-long-password" python -m app.scripts.create_admin
# PowerShell
$env:ADMIN_EMAIL="you@example.com"; $env:ADMIN_PASSWORD="a-long-password"; python -m app.scripts.create_admin
```

Start the API:

```bash
uvicorn app.main:app --reload --port 8000
```

* API: http://127.0.0.1:8000
* Swagger Docs: http://127.0.0.1:8000/docs

#### Admin authentication

* `POST /api/v1/auth/login` with `{"email", "password"}` sets two cookies: `access_token` (httpOnly JWT, 8 hours) and `csrf_token` (readable). The CSRF token is also returned in the response body.
* `GET /api/v1/auth/me` returns the admin (and CSRF token) or 401. `POST /api/v1/auth/logout` clears both cookies.
* Every `POST`/`PUT`/`PATCH`/`DELETE` except `/auth/login` and the public `/chat` requires the session cookie plus an `X-CSRF-Token` header equal to the CSRF token (401 without a valid session, 403 on a bad token).
* Login is limited to 5 failed attempts per IP per 15 minutes (429 after that). The limit is kept in memory: it resets on restart and is per process. Behind a proxy, run uvicorn with `--proxy-headers --forwarded-allow-ips=<proxy ip>` so the real client IP is used.
* Cookies are `SameSite=Strict`, so the browser sends them only when the frontend and API share a site (for example `example.com` and `api.example.com`). Plan the deploy domains accordingly.

### 3. Configure the Frontend

Open a new terminal:

```bash
cd frontend
npm install
```

Optional: create `.env.local` (a template is in `frontend/.env.example`):

```env
VITE_API_BASE_URL=http://localhost:8000/api/v1
```

If unset in development, the app falls back to `http://localhost:8000/api/v1` and logs a warning. Production builds fail without `VITE_API_BASE_URL` (or the legacy `VITE_API_URL`).

Start the development server:

```bash
npm run dev
```

The frontend will be available at `http://localhost:3000`.

## Deployment

The project is designed for deployment on Vercel as two integrated projects.

### Backend

* **Root Directory:** `backend`
* **Framework Preset:** Other
* **Required Environment Variables:**

  * `DATABASE_URL`
  * `GROQ_API_KEY`
  * `ENV=production`
  * `JWT_SECRET` (32+ random characters)
  * `CORS_ORIGINS` (the frontend's origin)

### Frontend

* **Root Directory:** `frontend`
* **Framework Preset:** Vite
* **Required Environment Variable:**

```env
VITE_API_BASE_URL=https://your-backend-api.vercel.app/api/v1
```

The frontend's `vercel.json` rewrites unknown paths to `index.html`, so deep links such as `/admin` load the SPA instead of a 404.

## Author

**Naseem Tahir**
AI Engineer — LLMs, RAG Systems & Applied Machine Learning

* **Location:** Islamabad, Pakistan
* **Email:** [naseemtahir507@gmail.com](mailto:naseemtahir507@gmail.com)
* **LinkedIn:** [linkedin.com/in/naseem-tahir-balti](https://linkedin.com/in/naseem-tahir-balti)
* **GitHub:** [github.com/Naseem-tahir123](https://github.com/Naseem-tahir123)
* **Portfolio:** [naseemtahir-ai.vercel.app](https://naseemtahir-ai.vercel.app)

## License

This project is licensed under the MIT License.

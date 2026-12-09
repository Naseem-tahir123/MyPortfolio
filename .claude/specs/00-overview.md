# Portfolio Upgrade — Overview

Status legend: every spec starts as `Not started`. Update the `Status` line in each spec file as work progresses (`In progress`, `Done`, `Blocked: <reason>`).

## 1. Analysis summary

### Live site (https://naseemtahir-ai.vercel.app)
- Vite + React single-page app. HTML shell is `<title>Portfolio</title>` plus an empty `<div id="root">`.
- No meta description, Open Graph, Twitter card, favicon, canonical, or JSON-LD.
- `/robots.txt` and `/sitemap.xml` return 404.
- Crawlers and link-preview bots see no content. All text loads after JavaScript runs.
- Bundle is about 100 KB gzipped JS, which is acceptable. Nothing is code-split.
- Visual design is a generic dark navy (`#0b1220`) with emerald (`#10b981`) accent, centred hero, badge, and card grid. It reads as a template.
- Hero copy claims "Building Production-Ready AI Systems" and "Chat with my Resume", but the resume button has no handler.
- Visual findings come from the source code. I could not render the page screenshot in this session.

### Codebase (`MyPortfolio/`, git repo, branch `main`)
- `frontend/`: React 19, Vite 8, Tailwind CSS 4 (CSS-first `@theme`), react-router-dom 7, axios, lucide-react, react-icons. Plain JavaScript, no TypeScript, no lint, no tests.
- `backend/`: FastAPI 0.141, SQLAlchemy 2 (sync), Alembic, psycopg 3, Pydantic 2, Groq SDK, uv. Deployed as a Vercel FastAPI preset.
- Content storage: skills and projects are in Neon Postgres. Hero, navbar, footer, and contact data are hardcoded in JSX. The full CV is hardcoded in `backend/app/core/ai_context.py` and will drift once content is editable.
- No `vercel.json`, no `.env.example`, no CI, no `.claude/` folder, no `CLAUDE.md`.

### Bugs and risks found
| # | Where | Problem | Severity |
|---|---|---|---|
| B1 | `frontend/src/components/Projects.jsx:67` | Renders `project.short_description`; API returns `description`. Card description is always blank. | High |
| B2 | `backend/app/api/projects.py`, `skills.py` | `POST` endpoints have no auth. Anyone can write to the live DB. | Critical |
| B3 | `backend/app/main.py` | CORS `allow_origins=["*"]` with `allow_credentials=True`. Invalid for cookie auth. | High |
| B4 | `backend/app/api/chat.py` | Model `openai/gpt-oss-20b` contradicts README and UI (Llama 3.3 70B). No rate limit, no length cap, history roles unvalidated, raw exception text returned to client. | High |
| B5 | `backend/app/core/database.py` | `echo=True` logs all SQL in production. No pool settings for serverless/Neon. | Medium |
| B6 | `frontend/src/services/api.js` | Env var `VITE_API_BASE_URL` but README documents `VITE_API_URL`. Falls back silently to `localhost:8000`. | Medium |
| B7 | `frontend/src/components/ChatWidget.jsx`, `VideoModel.jsx` | Use `animate-in fade-in` classes from a plugin that is not installed. Entrance animations do nothing. | Low |
| B8 | `frontend/src/components/Hero.jsx` | "Chat with my Resume" button has no `onClick`. | Medium |
| B9 | `frontend/src/App.jsx` | Navbar, Footer, and ChatWidget are outside `<Routes>`, so they render on every route. No layout concept for `/admin`. | Medium |
| B10 | Repo root | No `vercel.json`. SPA deep links (`/admin`, `/projects/:slug`) will 404 on Vercel. | High |
| B11 | Accessibility | Chat and video modal lack dialog semantics, focus management, Escape handling. Small text (8–11 px) and low-contrast gray text. No skip link. No reduced-motion handling. | Medium |
| B12 | `README.md` | Outdated: React 18 (actually 19), port 5173 (actually 3000), missing files listed, "asynchronous" backend (actually sync). | Low |

### SEO and performance gaps
- Missing: meta description, OG/Twitter tags, favicon, `robots.txt`, `sitemap.xml`, JSON-LD, canonical URL.
- Client-only rendering means search engines see no name, role, or projects.
- No image assets at all. No OG image.

## 2. Enhancement list (prioritized)

### Must-have
- **Fix the blank project description (B1).** Broken content on the main showcase.
- **Lock down write APIs (B2) and CORS (B3).** Required before any admin exists.
- **Fix SPA routing and deploy config (B10, B6).** Required for `/admin` and case-study URLs.
- **Editorial design system (spec 05).** The user chose an editorial, technical-minimal direction. Current look is generic.
- **Restructured public site with a hero that states what Naseem does, a case-study-first project index, and a real About section (specs 06–07).**
- **SEO basics: meta, OG, favicon, robots, sitemap, prerendered HTML (spec 12).** Today the site is invisible to crawlers.
- **Admin auth and dashboard for Projects, Skills, and Profile (specs 03, 04, 09, 10).**

### Should-have
- Contact section with real CTA and resume link (spec 08).
- Chatbot hardening and prompt generated from DB; wire the hero CTA (spec 11).
- Accessibility and performance pass: focus, ARIA, contrast, lazy video, code-split (spec 13).
- Automated tests and CI for the backend auth/CRUD and frontend smoke tests (spec 14).

### Nice-to-have
- Image upload for project covers via Vercel Blob free tier (spec 16).
- Blog, testimonials, experience timeline, chatbot knowledge editor (out of scope for v1; revisit after spec 10).

## 3. Architecture

### Options considered
| Option | Summary | Pros | Cons | Cost |
|---|---|---|---|---|
| **A. Extend existing FastAPI + Neon (chosen)** | Add an admin user table, argon2 password hashing, JWT in an httpOnly cookie, CRUD endpoints, `/admin` routes in the React app. Vercel rewrite makes `/api/*` same-origin. | Reuses working stack. Full control. $0. Fits Alembic and SQLAlchemy already in place. | We build the admin UI ourselves. More code to maintain. | $0 |
| B. Headless CMS (Sanity or Payload) | Content lives in a hosted CMS. Public site fetches from it. | Good editing UX out of the box. | Second data store. Chatbot context split across systems. Vendor lock-in and free-tier limits. | $0–paid at scale |
| C. Migrate to Next.js full-stack | Rewrite as Next.js with SSR and admin in the same app. | Best SEO and SSR. | Largest rewrite. Discards working FastAPI backend. | $0 |

### Recommendation: Option A
- **Why:** The stack already has Neon Postgres, SQLAlchemy models, Alembic migrations, and a deployed FastAPI backend. Keeping it avoids a rewrite. Free tier is sufficient for a personal portfolio.
- **Public site data flow:** React app fetches `GET /api/v1/profile`, `/skills`, `/projects`. Responses are cached in memory by a small API layer.
- **Admin data flow:** `/admin/*` React routes call `/api/v1/admin/*` with an httpOnly `SameSite=Strict` cookie, guarded by `require_admin`.
- **Same-origin:** `vercel.json` on the frontend rewrites `/api/*` to the backend project, so the cookie works without CORS credentials. CORS is still restricted to the site origin for safety.
- **SEO:** static meta, OG, and JSON-LD in `index.html`. Home page is prerendered at build time from the public API (spec 12).
- **Chatbot:** `SYSTEM_PROMPT` is generated from DB profile, skills, and projects, so it no longer drifts (spec 11).
- **Visual direction:** editorial and technical-minimal. Light and dark mode. Serif or grotesk display type with a monospace accent. Case-study-first project index (spec 05).

### Free-tier budget note
- Vercel Hobby, Neon free, Groq free tier. Image uploads use Vercel Blob free tier if spec 16 is implemented. No paid services in any spec.

## 4. Spec list

| # | File | Goal (short) | Priority |
|---|---|---|---|
| 01 | `01-hygiene-and-hotfixes.md` | Fix B1, B4 (model name, caps), B5, B6, B10, env template, README | Must |
| 02 | `02-data-model.md` | Profile singleton, project and skill ordering, slugs, timestamps, public read API, seed | Must |
| 03 | `03-admin-auth.md` | Admin user, argon2, JWT cookie, CSRF, login rate limit, `require_admin`, lock POSTs (B2, B3) | Must |
| 04 | `04-admin-api.md` | Update, delete, reorder, publish toggle for projects and skills; profile update | Must |
| 05 | `05-design-system.md` | Editorial tokens, fonts, light/dark, type scale, primitives, motion | Must |
| 06 | `06-public-shell-hero-about.md` | Layout routes, nav, footer, hero, About section, loading states | Must |
| 07 | `07-projects-and-case-studies.md` | Project index and `/projects/:slug` case-study pages | Must |
| 08 | `08-skills-and-contact.md` | Grouped skills, contact section, resume link | Should |
| 09 | `09-admin-ui-shell.md` | `/admin` layout, login page, protected routes, API client | Must |
| 10 | `10-admin-ui-content.md` | Projects, skills, and profile editors | Must |
| 11 | `11-chatbot-hardening.md` | Rate limit, validation, DB-generated prompt, widget a11y, hero CTA | Should |
| 12 | `12-seo-and-prerender.md` | Meta, OG, Twitter, favicon, robots, sitemap, JSON-LD, prerender | Must |
| 13 | `13-a11y-and-performance.md` | Focus, ARIA, contrast, code-split, lazy media, Lighthouse target | Should |
| 14 | `14-testing-and-ci.md` | pytest for auth and CRUD, Vitest smoke, lint, GitHub Actions | Should |
| 15 | `15-deploy-and-launch.md` | Two-project Vercel config, env checklist, migrations, admin bootstrap, rollback | Must |
| 16 | `16-media-uploads.md` | Optional image uploads via Vercel Blob | Nice |
| 17 | `17-chatbot-streaming-and-ux.md` | Token streaming, chat bug fixes, widget UX | Should |

## 5. Implementation order

1. 01 Hygiene and hotfixes
2. 02 Data model
3. 03 Admin auth
4. 04 Admin API
5. 05 Design system (can run in parallel with 02–04)
6. 06 Public shell, hero, about
7. 07 Projects and case studies
8. 08 Skills and contact
9. 09 Admin UI shell
10. 10 Admin UI content
11. 11 Chatbot hardening
12. 12 SEO and prerender
13. 13 Accessibility and performance
14. 14 Testing and CI (start earlier if desired, after 03)
15. 15 Deploy and launch
16. 16 Media uploads (optional)
17. 17 Chatbot streaming and UX (after 11; deployed checks need 15)

## 6. Dependency graph

```
01 ──► 02 ──► 03 ──► 04 ──► 09 ──► 10 ──► 16
 │      │             ▲
 │      └──► 11 ◄─────┘ (needs 02, 04)
 │      └──► 08 ◄── 05
 └──► 05 ──► 06 ──► 07 ──► 12 ──► 13
            ▲        ▲
            └── 02 ──┘
14 needs 03, 04 (may start early)
15 needs all of the above
```

Explicit list:
- 02 ← 01
- 03 ← 02
- 04 ← 03
- 05 ← 01
- 06 ← 02, 05
- 07 ← 02, 05, 06
- 08 ← 02, 05
- 09 ← 03, 04, 05
- 10 ← 09
- 11 ← 02, 04
- 12 ← 06, 07, 08
- 13 ← 06–10
- 14 ← 03, 04
- 15 ← all
- 16 ← 10
- 17 ← 11 (deployed streaming check needs 15)

## 7. Open decisions (confirm before the related spec starts)
- **Font licences:** free Google Fonts only, unless the user has a paid licence.
- **Admin bootstrap:** first admin created via a one-time CLI script (`python -m app.scripts.create_admin`) reading env vars. No public signup.
- **Resume file:** user must supply a PDF or a URL. Spec 08 uses a configurable URL.
- **Contact form:** spec 08 ships a `mailto:` CTA only. A form needs an email provider (free tier, to be chosen) and is deferred.

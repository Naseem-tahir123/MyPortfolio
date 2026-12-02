# 07 — Projects and Case Studies

## Goal
Present projects as case studies: an index of published projects and a detail page per project at `/projects/:slug`, with the Problem → Approach → Architecture & Guardrails → Result structure the README already promises. Why: the current cards show only a short line and a fixed insight block; there are no shareable project URLs, and the blank-description bug (B1) is a visible symptom of this.

## Scope
**In scope**
- Projects index section on `/` (cards) and link to full index `/projects` (same component, full list).
- Case-study page `/projects/:slug`: title, summary, tech stack, sections (`problem`, `approach`, `architecture`, `result`), links (code, live, video), next/previous project.
- Video: "Watch demo" opens the existing modal (fixed for accessibility in spec 13). Embeds limited to allowed hosts (YouTube, Vimeo, or direct `.mp4` on HTTPS).
- Featured projects are shown first on the home page.
- Data: case-study sections stored in `projects.case_study` as Markdown-lite with `## Problem`, `## Approach`, `## Architecture`, `## Result` headings. Parsed client-side into sections.

**Out of scope**
- Full Markdown renderer with images and code blocks (spec 16 decision if needed). Comments. Analytics.

## Dependencies
- 02 (slug and published data), 05 (design system), 06 (public layout and loading states).

## Technical approach

### Files to create
- `frontend/src/pages/ProjectsIndex.jsx`: full list with tag filter (client-side).
- `frontend/src/pages/ProjectDetail.jsx`: fetches `getProject(slug)`; 404 state for unknown slug.
- `frontend/src/components/ProjectCard.jsx`: editorial card (title, one-line description, tags, featured marker, link to detail).
- `frontend/src/lib/parseCaseStudy.js`: splits `case_study` on `## ` headings into `{ problem, approach, architecture, result }`; unknown headings go to `extra`. Unit tested (spec 14).
- `frontend/src/components/VideoEmbed.jsx`: validates host against allowlist before rendering iframe.

### Files to modify
- `frontend/src/components/Projects.jsx`: becomes the home section that renders the first 4 featured cards and a "All projects" link. Uses `ProjectCard`.
- `frontend/src/App.jsx`: add `/projects` and `/projects/:slug` routes under `PublicLayout`.
- `frontend/src/services/api.js`: `getProject(slug)`.

### Video allowlist
- `https://www.youtube.com/embed/...`, `https://player.vimeo.com/video/...`, and direct URLs ending in `.mp4` or `.webm` on HTTPS.
- Any other host: render an outbound link instead of an iframe.

### Routing detail
- `/projects/:slug` with an unknown slug renders a 404 view with a link back to `/projects`.
- Page `<title>` set per project (spec 12 provides the helper).

## Acceptance criteria
- [ ] Home projects section shows featured projects first, then others, up to 4 cards, with a link to `/projects`.
- [ ] Every card shows a non-empty description (B1 regression check).
- [ ] `/projects` lists all published projects; tag filter narrows results; filter state is in the URL query (`?tag=`).
- [ ] `/projects/<slug>` shows title, tags, all four case-study sections, and available links.
- [ ] Unknown slug shows a 404 view with a link back; HTTP status from the API is 404.
- [ ] Next/previous links move in `sort_order`.
- [ ] `parseCaseStudy` returns the four sections for a well-formed input and keeps unknown headings in `extra`.
- [ ] A video URL from a non-allowlisted host is not embedded; an outbound link is shown.
- [ ] Each detail page has a unique `<title>` and meta description (spec 12 verifies).

## Testing and verification
1. Unit tests for `parseCaseStudy` and the video allowlist (spec 14 Vitest).
2. Manual: open two projects, confirm sections and links; open a bad slug.
3. Manual: set a project to `draft` in the DB; confirm it disappears from index and returns 404 on detail.
4. Keyboard: cards are focusable and the link is the card's accessible name.

## Status
Not started

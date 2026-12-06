# 12 — SEO and Prerender

## Goal
Make the site discoverable and shareable: per-page titles and meta descriptions, Open Graph and Twitter cards, favicon, `robots.txt`, `sitemap.xml`, JSON-LD for the person and projects, and prerendered HTML for the public routes so crawlers and link previews see real content. Why: the live site has none of these, and today crawlers see an empty `<div id="root">`.

## Scope
**In scope**
- Head defaults in `frontend/index.html`: title, description, theme colour, favicon set, OG and Twitter defaults, canonical placeholder.
- Per-route head management with a small helper (no new library needed; `document.head` updates in a `useDocumentMeta` hook).
- JSON-LD `Person` on home; `CreativeWork` or `SoftwareSourceCode` per project detail page.
- `frontend/public/robots.txt` allowing public routes and disallowing `/admin`.
- `frontend/public/sitemap.xml`: generated at build by a small Node script from the public API (`/projects`, `/projects/:slug` list), fallback to static home and projects index if API is unreachable.
- OG image: 1200×630 PNG in `frontend/public/og/default.png`. Created by the user or as a simple generated asset; not a blocker if placeholder.
- Prerender at build for `/`, `/projects`, and each published `/projects/:slug`, using `puppeteer` or `playwright` in a build script, or a static-export step. Choose the lighter option at implementation time; default to Playwright already in the user's toolchain.
- `<noscript>` fallback text with name and one-line summary in `index.html`.

**Out of scope**
- Server-side rendering framework migration. Blog SEO. Analytics setup.

## Dependencies
- 06 (public routes exist), 07 (project pages), 08 (skills and contact content on home).

## Technical approach

### Files to create
- `frontend/public/robots.txt`:
  ```
  User-agent: *
  Allow: /
  Disallow: /admin
  Sitemap: https://naseemtahir-ai.vercel.app/sitemap.xml
  ```
- `frontend/public/favicon.svg`, `apple-touch-icon.png`, `site.webmanifest`.
- `frontend/src/lib/seo.js`: builds meta objects for home, projects index, project detail, admin (`noindex`).
- `frontend/src/hooks/useDocumentMeta.js`.
- `frontend/scripts/build-sitemap.mjs`, `frontend/scripts/prerender.mjs`.

### Files to modify
- `frontend/index.html`: head defaults, `<noscript>`, theme-colour meta, preconnect to API origin.
- `frontend/package.json`: add `"build": "node scripts/build-sitemap.mjs && vite build && node scripts/prerender.mjs"`. Playwright is a dev dependency only.
- Each page: call `useDocumentMeta`.

### Head values (home)
- Title: "Naseem Tahir — AI Engineer (LLMs, RAG, FastAPI)"
- Description: built from `profile.tagline`, max 160 characters.
- OG type `website`, OG image `/og/default.png`, Twitter card `summary_large_image`.

### JSON-LD (home)
```json
{ "@context": "https://schema.org", "@type": "Person", "name": "Naseem Tahir", "jobTitle": "AI Engineer", "email": "mailto:<from profile>", "sameAs": ["<linkedin>", "<github>"] }
```
Values come from the profile at build time.

### Prerender rules
- Output one `index.html` per public route under `dist/`.
- Wait for `[data-ready]` attribute on `<main>` before capturing (added in spec 06).
- Admin routes are not prerendered.

## Acceptance criteria
- [ ] View source of `/` (after deploy) contains the `<h1>` text and the description. No empty `#root`.
- [ ] `/robots.txt` returns 200 and disallows `/admin`.
- [ ] `/sitemap.xml` returns 200 and lists `/`, `/projects`, and each published project URL.
- [ ] Each project detail page has a unique `<title>` and `<meta name="description">`.
- [ ] OG tags validate in the Facebook Sharing Debugger or opengraph.xyz for `/` and one project page (manual check).
- [ ] JSON-LD validates in Google's Rich Results Test (structured data).
- [ ] Favicon loads with no 404 in the network tab.
- [ ] Admin pages include `<meta name="robots" content="noindex">`.
- [ ] Lighthouse SEO score is 95 or higher on `/`.
- [ ] A project with `status = draft` is not in the sitemap and its page is not prerendered.

## Testing and verification
1. `npm run build` produces `dist/index.html`, `dist/projects/index.html`, and one folder per published project.
2. `npm run preview`; `curl` `/` and grep for the H1 text.
3. Validate `/robots.txt` and `/sitemap.xml` by eye.
4. Run Lighthouse SEO audit on `/` and one project page.

## Status
Done. Prerender uses playwright-core (no bundled browser download); see scripts/prerender.mjs.

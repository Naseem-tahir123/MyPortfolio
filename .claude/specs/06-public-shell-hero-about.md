# 06 — Public Shell, Hero, and About

## Goal
Restructure the public site around layout routes, a new editorial hero that states what Naseem does in one sentence, and an About section driven by the Profile API. Why: the current hero is generic and hardcoded; the navbar, footer, and chat widget wrap every route, which blocks an `/admin` shell; there is no About section.

## Scope
**In scope**
- `PublicLayout` route wrapper: navbar, footer, skip link, `<main>` landmark. Chat widget mounted here.
- `AdminLayout` placeholder route (empty shell; real UI in spec 09) so routing is in place.
- Routes: `/` (home), `/projects/:slug` (spec 07 supplies content), `/admin/*` (spec 09).
- Navbar: wordmark from `profile.name`; links to About, Projects, Skills, Contact (anchors on home); theme toggle; mobile menu with `aria-expanded` and focus trap.
- Hero: eyebrow from `profile.available_for_work`; headline; tagline; two CTAs ("View projects" and "Read about me" or "Contact"). Remove the "Powered by" strip and the dead resume button (resume wiring is spec 08/11).
- About section: `profile.about` rendered as paragraphs; small facts list (location, education line from profile).
- Loading: skeleton blocks sized to final content (no spinner-only states). Error: one shared `ErrorState` with `role="alert"` and retry.
- Shared `useApi` hook or `services/queries.js` with in-memory cache and abort on unmount.

**Out of scope**
- Project cards and case-study pages (spec 07). Skills and contact sections (spec 08). SEO head tags (spec 12).

## Dependencies
- 02 (profile API), 05 (design system primitives).

## Technical approach

### Files to create
- `frontend/src/layouts/PublicLayout.jsx`, `frontend/src/layouts/AdminLayout.jsx`.
- `frontend/src/components/SkipLink.jsx`.
- `frontend/src/components/About.jsx`.
- `frontend/src/components/ErrorState.jsx`, `Skeleton` (from spec 05).
- `frontend/src/hooks/useApi.js`: `{ data, error, loading, retry }`, uses AbortController.
- `frontend/src/services/api.js`: add `getProfile()`.

### Files to modify
- `frontend/src/App.jsx`: replace the flat `<Routes>` and the wrapper div with nested routes under `PublicLayout` and `AdminLayout`.
- `frontend/src/components/Navbar.jsx`: use `profile.name`; remove hardcoded contact links (move to Footer, which reads profile).
- `frontend/src/components/Hero.jsx`: rewrite per above.
- `frontend/src/components/Footer.jsx`: read email, GitHub, LinkedIn from profile. Keep `id="contact"` on the footer for the anchor.
- `frontend/src/pages/Home.jsx`: compose `Hero`, `About`, `Skills` (spec 08), `Projects` (spec 07).

### Hero copy source
Text comes from `profile.headline` and `profile.tagline`. The seed (spec 02) uses the current copy as default so the first deploy looks the same in content, but the visual design changes.

## Acceptance criteria
- [ ] Navbar, footer, and chat widget appear on `/` and not on `/admin` (once spec 09 exists).
- [ ] Skip link is the first focusable element and moves focus to `#main`.
- [ ] Hero shows `profile.headline` and `profile.tagline` from the API, not hardcoded strings.
- [ ] About renders paragraphs split on blank lines.
- [ ] While the profile request is pending, a skeleton with the same height as the hero is visible; no layout jump larger than 40 px when data arrives.
- [ ] If the API fails, an `ErrorState` with a retry button appears; retry triggers a new request.
- [ ] Mobile menu: opens with Enter, closes with Escape, `aria-expanded` toggles, focus returns to the menu button on close.
- [ ] No request fires twice on mount in StrictMode dev build (abort or cache handles it).
- [ ] No console errors on `/`.

## Testing and verification
1. `npm run dev` with the backend running; check hero and about show API content.
2. Stop the backend; confirm ErrorState and retry.
3. Keyboard-only walk-through: Tab order, skip link, mobile menu.
4. Check that `/admin` route renders `AdminLayout` (empty shell) without public navbar.
5. Vitest smoke test (spec 14): renders `Hero` with mocked profile.

## Status
Implemented. Routes: `/` and `/projects/:slug` (placeholder until spec 07) under `PublicLayout`, a `*` 404 page, and `/admin/*` under a lazy-loaded placeholder `AdminLayout`. Profile data comes from `useProfile()` (`services/queries.js` over `hooks/useApi.js`): one shared request for Navbar, Hero, About and Footer, cached in memory, aborted when the last reader unmounts (deferred one tick so StrictMode does not send a second request). Only the Hero shows `ErrorState`, to avoid repeated alerts; the other sections keep their skeletons until retry succeeds. The profile has no education field, so the About facts are role, location and availability. Hero eyebrow: "Available for new work" when `available_for_work` is true, otherwise name and location. Navbar links follow page order (About, Skills, Projects, Contact). The Vitest smoke test waits for spec 14. Still to verify manually: keyboard walk-through, backend-down retry, layout shift on load.

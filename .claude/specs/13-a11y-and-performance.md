# 13 — Accessibility and Performance

## Goal
Bring the public site to a measurable accessibility and performance bar: fix the known a11y gaps, split the bundle, lazy-load media, and set a Lighthouse target. Why: the source audit found contrast failures, missing dialog semantics, no reduced-motion handling, and a single 306 KB JS bundle with no code splitting.

## Scope
**In scope**
- Fix every a11y issue listed in the analysis (contrast, labels, dialog semantics, focus, ARIA on icon buttons, `aria-expanded`, alt text where images are added).
- Video modal: `role="dialog"`, `aria-modal`, focus trap, Escape, focus restore, backdrop as button.
- Route-level code splitting: admin routes lazy-loaded; public project detail and chat widget lazy-loaded.
- Lazy-load demo videos: `preload="none"`, poster image, load on click.
- Image optimisation: any new images use `width`, `height`, `loading="lazy"`, `decoding="async"`, and AVIF or WebP with fallback.
- Font loading: subset and `font-display: swap` (done in spec 05; verify here).
- Performance budget: home route JS under 180 KB gzipped; LCP under 2.5 s on a simulated mid-range phone; CLS under 0.1.
- Remove unused dependencies: `autoprefixer`, `postcss` (Tailwind v4 Vite plugin does not need them). Check `react-icons` usage and drop unused icon sets.

**Out of scope**
- Server-side rendering. Service worker. Offline support.

## Dependencies
- 06, 07, 08, 09, 10 (the surfaces to audit), 05 (tokens for contrast fixes).

## Technical approach

### Files to modify
- `frontend/src/components/VideoModel.jsx` (kept misspelled name; rename to `VideoModal.jsx` in this spec and update imports): dialog element, focus trap, restore.
- `frontend/src/components/Navbar.jsx`: `aria-expanded`, `aria-controls`, `aria-label` on icon links (not `title`).
- `frontend/src/components/ChatWidget.jsx`: any remaining items not covered by spec 11.
- `frontend/vite.config.js`: `build.rollupOptions.output.manualChunks` for vendor splits (react, router, icons, axios).
- `frontend/src/App.jsx`: `React.lazy` for admin and detail routes, `Suspense` fallback is a skeleton.

### Contrast
- Replace `text-gray-500` on dark and any `text-[8px]`–`text-[11px]` with at least 12 px and tokens from spec 05.

### Budget check
- `npx vite build` output reviewed; bundle sizes recorded in the PR description.

## Acceptance criteria
- [ ] Every interactive element has an accessible name (verified with axe DevTools: zero critical or serious violations on `/`, `/projects`, `/projects/<slug>`).
- [ ] Video modal: focus moves into it on open, Tab cycles inside, Escape closes, focus returns to the trigger.
- [ ] Navbar mobile toggle announces expanded state.
- [ ] No text below 12 px and no body text below 4.5:1 contrast.
- [ ] Admin code is not in the public home route's initial JS chunk (check `dist/assets` manifest).
- [ ] Home route initial JS is under 180 KB gzipped.
- [ ] Demo videos do not download until the user clicks "Watch demo".
- [ ] Lighthouse on `/` (mobile, simulated throttling): Performance ≥ 90, Accessibility ≥ 95, Best Practices ≥ 95, SEO ≥ 95.
- [ ] `autoprefixer` and `postcss` removed from `package.json` if unused, and the build still passes.

## Testing and verification
1. `npm run build` and record chunk sizes.
2. axe DevTools on the three public routes.
3. Lighthouse mobile run on `/` and `/projects/<slug>`.
4. Keyboard-only walkthrough of the video modal and mobile nav.
5. Test with reduced-motion emulation (spec 05 verification).

## Status
Not started

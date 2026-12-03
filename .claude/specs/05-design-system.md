# 05 — Design System

## Goal
Replace the generic dark-navy and emerald look with an editorial, technical-minimal system: strong typography, generous whitespace, a restrained palette, light and dark modes, and motion that respects user preferences. Why: the current site reads as a template. The user chose this direction in the planning session.

## Scope
**In scope**
- Design tokens in `frontend/src/index.css` via Tailwind v4 `@theme`: colour, type, spacing, radius, shadow, motion.
- Light and dark themes via `data-theme` attribute on `<html>`, with a toggle. Default follows `prefers-color-scheme`, stored choice in `localStorage`.
- Typography: display serif or grotesk for headings, sans for body, mono for technical labels. Free Google Fonts only (see overview, open decisions).
- Layout primitives in `frontend/src/components/ui/`: `Container`, `Section`, `Eyebrow`, `Heading`, `Button`, `Tag`, `Card`, `Divider`, `Skeleton`.
- Motion tokens: durations 150 / 300 / 600 ms; one easing curve. Entrance animations use CSS only. Respect `prefers-reduced-motion`.
- Replace `animate-in` usages (done in spec 01) with the new tokens.
- Remove the `ring-` and `shadow-primary` glow effects currently in use.
- Document the system in `frontend/src/components/ui/README.md` (short).

**Out of scope**
- Using these components in pages (specs 06–08, 09–10). Admin visual polish beyond reuse of primitives.

## Dependencies
- 01 (removes broken `animate-in` classes first).

## Technical approach

### Palette (starting point, refine during implementation against contrast checks)
| Token | Light | Dark |
|---|---|---|
| `--color-bg` | `#faf9f6` | `#0e0f11` |
| `--color-surface` | `#ffffff` | `#16181c` |
| `--color-text` | `#15171a` | `#eceae4` |
| `--color-muted` | `#5b6068` | `#9ba0a8` |
| `--color-line` | `#e4e2dc` | `#2a2d33` |
| `--color-accent` | `#0f766e` | `#5eead4` |

Accent is teal in both modes. Brand primary emerald is retired except as an accent option. Every text/background pair must meet WCAG AA (4.5:1 body, 3:1 large text).

### Type scale
- Display: `clamp(2.75rem, 6vw, 5.5rem)`, line-height 1.02, tracking -0.02em.
- H2: `clamp(1.75rem, 3vw, 2.5rem)`.
- Body: 1.0625rem (17 px), line-height 1.65. Minimum body size 16 px.
- Eyebrow / mono labels: 0.75rem minimum (12 px), uppercase, tracking 0.12em.

### Files
- `frontend/src/index.css`: `@theme` tokens, `[data-theme="dark"]` overrides, base styles, reduced-motion block.
- `frontend/index.html`: load fonts with `<link rel="preconnect">` and `display=swap`. Set `data-theme` before paint via a tiny inline script to prevent flash.
- `frontend/src/components/ui/*.jsx`: primitives.
- `frontend/src/components/ThemeToggle.jsx`: accessible toggle with `aria-pressed`.

### Reduced motion
```css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; scroll-behavior: auto !important; }
}
```

## Acceptance criteria
- [ ] Light and dark themes both render all primitives; toggle persists across reloads.
- [ ] No flash of wrong theme on first paint (verified by throttled reload).
- [ ] All text/background pairs pass WCAG AA; checked with a contrast script or browser devtools for at least body, muted, and accent on both themes.
- [ ] Body text is at least 16 px on mobile and desktop.
- [ ] No `animate-in`, `shadow-primary`, or `bg-primary` classes remain in `frontend/src`.
- [ ] With `prefers-reduced-motion: reduce`, no transition or animation exceeds 10 ms.
- [ ] Fonts load with `display=swap`; no layout shift larger than 0.05 CLS from font swap on the home page.
- [ ] Primitives have no hardcoded hex colours; they use tokens only.

## Testing and verification
1. Visual check in `npm run dev` at 375 px, 768 px, and 1440 px, both themes.
2. Use devtools "Emulate CSS prefers-reduced-motion" and confirm animations stop.
3. Run Lighthouse accessibility audit on `/`; target score of 95 or higher.
4. Grep check for removed classes.

## Status
Implemented. Palette kept as specified: every text/background pair passes AA (lowest: light accent on bg, 5.20:1). Added `on-accent` and `danger` tokens (both pass AA). Fonts: Fraunces (display), Inter (body), JetBrains Mono (labels). Existing components remapped to tokens; the full page restyle is in specs 06–08. Still to verify manually: no theme flash on a throttled reload, font-swap CLS, Lighthouse a11y score.

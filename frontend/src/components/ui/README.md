# UI primitives

Editorial, technical-minimal design system (spec 05). Tokens live in `src/index.css`; primitives here use tokens only, never hex values.

## Tokens

| Group | Tokens | Tailwind usage |
|---|---|---|
| Colour | `bg`, `surface`, `text`, `muted`, `line`, `accent`, `on-accent`, `danger` | `bg-bg`, `bg-surface`, `text-text`, `text-muted`, `border-line`, `text-accent`, `bg-accent text-on-accent`, `text-danger` |
| Type | `font-display` (Fraunces), `font-sans` (Inter), `font-mono` (JetBrains Mono) | `font-display` … |
| Size | `display`, `h2`, `h3`, `body` (17px), `label` (12px, 0.12em tracking) | `text-display`, `text-label` … |
| Spacing | `--spacing-section`, `--container-content`, `--container-prose` | `py-(--spacing-section)` |
| Radius | `sm` 4px, `md` 8px, `lg` 12px | `rounded-md` |
| Shadow | `card` (neutral, no glow) | `shadow-card` |
| Motion | `--duration-fast/base/slow` = 150/300/600ms, `ease-standard`, `animate-enter` | `duration-(--duration-base) ease-standard` |

Light is the default; `[data-theme="dark"]` on `<html>` swaps the colour tokens. The `dark:` variant is bound to the same attribute.

### Contrast (WCAG 2.x)

| Pair | Light | Dark |
|---|---|---|
| text / bg | 17.06 | 15.94 |
| muted / bg | 6.01 | 7.29 |
| muted / surface | 6.33 | 6.76 |
| accent / bg | 5.20 | 12.96 |
| accent / surface | 5.47 | 12.01 |
| on-accent / accent | 5.20 | 12.96 |
| danger / bg | 6.24 | 9.88 |

All pass AA for body text (4.5:1). `line` is for decorative hairlines only (≈1.3:1); don't use it as the sole boundary of an input.

## Theme

- `index.html` sets `data-theme` before paint from `localStorage.theme`, falling back to `prefers-color-scheme`.
- `components/ThemeToggle.jsx` flips it, persists the choice, and follows OS changes until the user chooses.

## Components

```jsx
import { Section, Eyebrow, Heading, Button, Tag, Card, Divider, Skeleton } from './ui';

<Section id="work" bordered>
  <Eyebrow>Selected work</Eyebrow>
  <Heading size="h2">Case studies</Heading>
  <Card interactive>
    <Tag>FastAPI</Tag>
  </Card>
  <Button href="#contact">Get in touch</Button>
  <Button variant="secondary">Resume</Button>
</Section>
```

| Component | Props |
|---|---|
| `Container` | `as`, `width`: `content` \| `prose` |
| `Section` | `id`, `bordered`, `width` |
| `Eyebrow` | `as`, `accent` (default true) |
| `Heading` | `size`: `display` \| `h2` \| `h3`, `as` |
| `Button` | `variant`: `primary` \| `secondary` \| `ghost`, `size`: `sm` \| `md` \| `lg`, `href` renders `<a>` |
| `Tag` | `as`, `accent` |
| `Card` | `as`, `interactive` |
| `Divider` | `decorative` (default true) |
| `Skeleton` | size via `className` |

## Motion

Entrance animation is CSS only: `animate-enter`. All motion stops under `prefers-reduced-motion: reduce` (global rule in `index.css`).

# 08 — Skills and Contact

## Goal
Present skills grouped by category in an editorial layout, and give visitors a clear contact path: email CTA, LinkedIn, GitHub, and a resume download. Why: the current skills grid is a flat list of chips with no hierarchy, and the only contact is a footer link. The "Chat with my Resume" button does nothing today, so a working resume link is needed.

## Scope
**In scope**
- Skills section grouped by `category`, ordered by `sort_order` within group. Core strengths marked with a subtle indicator (not a glow).
- Contact section (`id="contact"`) with heading, short line on availability (from `profile.available_for_work`), primary `mailto:` button, LinkedIn and GitHub links, and a resume link if `profile.resume_url` is set.
- Resume: link to `profile.resume_url` opened in a new tab with `rel="noopener noreferrer"`. The file is supplied by the user (URL or uploaded to `frontend/public/` later).
- Footer contact summary replaced by reference to the contact section.

**Out of scope**
- Contact form and email delivery (deferred; needs a free email provider chosen by the user). Skill proficiency levels. Charts.

## Dependencies
- 02 (skills and profile data), 05 (design system).

## Technical approach

### Files to create
- `frontend/src/components/Skills.jsx` (rewrite): groups skills with `Object.groupBy`-equivalent logic (use a plain reduce for compatibility). Renders one `Card` per category with tags inside.
- `frontend/src/components/Contact.jsx`: section component reading profile.

### Files to modify
- `frontend/src/pages/Home.jsx`: order Hero, About, Skills, Projects, Contact.
- `frontend/src/components/Footer.jsx`: keep copyright, remove duplicated contact block; link to `#contact`.

### Data
- No schema change. Uses `skill.category`, `skill.is_core_strength`, `skill.sort_order`, and `profile` fields from spec 02.
- Category order: by the lowest `sort_order` in that group, so the admin controls the sequence through skill order.

### Accessibility
- Each category is a `<section>` with an `<h3>`. Core-strength marker has text ("Core") not colour alone.
- Email link text includes the address so screen readers announce it.

## Acceptance criteria
- [ ] Skills are grouped; category headings appear in the order of their lowest `sort_order`.
- [ ] Core strengths show the text "Core" (not colour only).
- [ ] Contact section is reachable from the navbar anchor `#contact`.
- [ ] Email link is `mailto:` with the profile email; visible text includes the address.
- [ ] Resume link is absent when `resume_url` is null; present with `target="_blank"` and `rel="noopener noreferrer"` when set.
- [ ] LinkedIn and GitHub links open in new tabs with safe `rel`.
- [ ] `resume_url` and other links must be `https://` (validated in spec 04); no `javascript:` rendered.
- [ ] The dead "Chat with my Resume" button is no longer shown in the hero (spec 06); the chat widget remains the only AI entry point.

## Testing and verification
1. Manual: add skills in two categories via DB; confirm grouping and order.
2. Manual: set and clear `resume_url`; confirm link appears and disappears.
3. Keyboard: contact section tab order, email link focus ring visible.
4. Vitest: Skills grouping function with unsorted input.

## Status
Not started

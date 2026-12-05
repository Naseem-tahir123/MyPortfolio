# 10 — Admin UI Content Editors

## Goal
Let Naseem add, edit, reorder, publish, and delete projects and skills, and edit the profile, without touching code. Why: this is the point of the dashboard.

## Scope
**In scope**
- **Projects list:** table or card list with status badge (draft/published), featured flag, drag-free reorder (up/down buttons, keyboard accessible), delete with confirmation.
- **Project editor:** form for title, slug (auto, editable), short description, case study (textarea with `## Problem` template), tech stack (tag input), GitHub, live URL, demo video URL, featured, status, sort order. Save and "Save and publish". Live character counters.
- **Skills list:** grouped by category; add, edit, delete, reorder within category, core toggle.
- **Profile editor:** all fields from spec 02 incl. about (textarea), resume URL, availability toggle.
- Unsaved-changes warning on navigation.
- Toast or inline success and error messages with `role="status"` and `role="alert"`.
- Preview link: "View on site" opens the public page (drafts open with the preview token only if spec 16 adds it; for now, only published).

**Out of scope**
- Drag-and-drop reordering (keyboard buttons only in v1). Bulk actions. Revision history. Rich-text editor (plain textarea with Markdown-lite).

## Dependencies
- 09 (shell, API client), 04 (admin endpoints).

## Technical approach

### Files to create
- `frontend/src/admin/projects/ProjectsList.jsx`, `ProjectEditor.jsx`.
- `frontend/src/admin/skills/SkillsList.jsx`, `SkillEditor.jsx` (inline editing is acceptable).
- `frontend/src/admin/profile/ProfileEditor.jsx`.
- `frontend/src/admin/components/TagInput.jsx`, `ConfirmDialog.jsx` (uses `<dialog>` element, focus trap via native dialog), `FormField.jsx`.
- `frontend/src/admin/hooks/useUnsavedChanges.js` (blocks router navigation with `useBlocker` from react-router).

### Validation
- Client-side validation mirrors server rules from spec 04 (required title, URL https, tech stack limit). Server errors map to fields when `detail` includes the field name.

### Reorder behaviour
- Up and down buttons swap neighbours in local state, then call `POST .../reorder` with the full id list. On failure, revert and show an error.

### Files to modify
- `frontend/src/App.jsx`: routes under `/admin/projects`, `/admin/projects/new`, `/admin/projects/:id`, `/admin/skills`, `/admin/profile`.
- `frontend/src/admin/Dashboard.jsx`: link to each section.

## Acceptance criteria
- [ ] Create a project as draft; it does not appear on the public site. Publish it; it appears within one page refresh.
- [ ] Edit a project's description; the public project card and detail page show the change.
- [ ] Delete asks for confirmation; cancel leaves the item; confirm removes it from both admin and public lists.
- [ ] Moving a project up or down changes the public order after save.
- [ ] Slug field auto-fills from title for new projects and stops auto-filling once edited manually.
- [ ] Tech stack input adds on Enter, removes on Backspace or the remove button, and rejects duplicates.
- [ ] Navigating away with unsaved changes shows a confirmation.
- [ ] A server 422 error shows an inline message on the relevant field.
- [ ] Skills: add, rename, change category, toggle core, delete, reorder — each reflected on the public `/` skills section.
- [ ] Profile: change the headline and the about text; the hero and about on `/` update.
- [ ] All controls are keyboard operable; confirm dialog traps focus and returns focus on close.

## Testing and verification
1. Manual end-to-end script: create draft project → publish → edit → reorder → delete; check the public site at each step.
2. Vitest: `TagInput` add, duplicate rejection, and removal.
3. Vitest: `useUnsavedChanges` blocks navigation when dirty.
4. Lighthouse on `/admin/projects` is not required; check no console errors.

## Status
In progress: code complete. Vitest green (TagInput, useUnsavedChanges, ProjectEditor slug/422/publish, form helpers). Create → publish → edit → reorder → delete, skills and profile verified over HTTP through the Vite proxy against a throwaway SQLite backend (29/29). Still to do: a manual pass in a real browser (keyboard, dialog focus, unsaved-changes prompt, console errors). Note: `App.jsx` now uses `createBrowserRouter` because `useBlocker` needs a data router.

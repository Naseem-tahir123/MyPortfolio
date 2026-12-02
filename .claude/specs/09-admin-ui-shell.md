# 09 — Admin UI Shell

## Goal
Provide the `/admin` application shell: login page, protected routes, a sidebar layout, and a typed-ish API client that handles auth and CSRF. Why: specs 10 needs a working, secure frame before any editor is built, and the frame must keep admin UI separate from the public site.

## Scope
**In scope**
- `/admin/login`: email and password form, error messages, redirect back to requested page.
- `RequireAuth` route guard: calls `GET /auth/me`; redirects to login on 401.
- `AdminLayout`: header with name and logout, sidebar with links to Projects, Skills, Profile, and "View site".
- Logout button calls `POST /auth/logout`.
- `adminApi` client: sends `credentials: 'include'`, reads `csrf_token` cookie, sets `X-CSRF-Token` on non-GET, handles 401 by redirecting to login.
- Admin pages are `noindex` (spec 12 adds the meta tag).
- Mobile-friendly layout: sidebar collapses to top bar on small screens.

**Out of scope**
- Editors for projects, skills, profile (spec 10). Password reset. Multiple admins.

## Dependencies
- 03 (auth endpoints), 04 (admin API exists for later use), 05 (primitives).

## Technical approach

### Files to create
- `frontend/src/admin/LoginPage.jsx`.
- `frontend/src/admin/RequireAuth.jsx`.
- `frontend/src/admin/AdminLayout.jsx` (replaces the placeholder from spec 06).
- `frontend/src/admin/Dashboard.jsx`: landing page with counts (projects, skills, drafts) from `/admin/projects` and `/admin/skills`.
- `frontend/src/services/adminApi.js`: axios instance with `withCredentials: true`, request interceptor to add `X-CSRF-Token`, response interceptor for 401.
- `frontend/src/hooks/useAuth.js`: current admin state.

### Files to modify
- `frontend/src/App.jsx`: `/admin/login` outside `RequireAuth`; other `/admin/*` routes inside it.

### Same-origin requirement
- In production, the frontend and API must share an origin (spec 15 sets the `/api` rewrite). In dev, Vite proxies `/api` to `localhost:8000` (add `server.proxy` in `vite.config.js`; this is a config change owned by this spec).

### Security rules for the UI
- Never store the token in JS. Cookie is httpOnly.
- Do not show the login error reason (wrong email vs wrong password).
- Log out clears local state even if the request fails.

## Acceptance criteria
- [ ] Visiting `/admin` unauthenticated redirects to `/admin/login`, and after login returns to the original path.
- [ ] Wrong password shows one generic error message; the form stays filled with the email.
- [ ] After 5 failed attempts, the UI shows a rate-limit message from the 429 response.
- [ ] Logout returns to the login page and `/admin` is no longer accessible without logging in again.
- [ ] Every admin write request includes `X-CSRF-Token` matching the cookie.
- [ ] A 401 from any admin call redirects to login.
- [ ] Admin pages have `<meta name="robots" content="noindex">`.
- [ ] The public navbar and footer are absent on all `/admin` routes.
- [ ] Sidebar is usable at 375 px width (no horizontal scroll).
- [ ] Keyboard: login form submits with Enter; sidebar links are reachable; visible focus.

## Testing and verification
1. Manual: full login → dashboard → logout cycle in dev and in a preview deploy.
2. Manual: clear cookies mid-session and click a link; expect redirect.
3. Vitest: `RequireAuth` renders children when `/auth/me` mocked 200, redirects when 401.
4. Check that the admin bundle is not pulled into the public route (lazy import, verified in build output).

## Status
Not started

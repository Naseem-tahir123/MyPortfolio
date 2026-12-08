# 16 — Media Uploads (Optional)

## Goal
Let Naseem upload project cover images and a profile photo from the admin, stored on Vercel Blob's free tier, instead of pasting external URLs. Why: the site currently has no images at all, and project pages look flat without visuals. This spec is optional and can be dropped without affecting the others.

## Scope
**In scope**
- Vercel Blob storage for uploads (free tier). Token stored as `BLOB_READ_WRITE_TOKEN` env var.
- Backend endpoint `POST /api/v1/admin/uploads` (admin only): accepts `image/jpeg`, `image/png`, `image/webp`; max 3 MB; returns the public blob URL.
- Validation: check magic bytes, not only the content-type header. Reject SVG uploads.
- Admin UI: file picker in project editor (cover image) and profile editor (photo). Shows preview. Remove button clears the field.
- Public site: project card and detail show the cover with `width`, `height`, `loading="lazy"`, and alt text from the project title.
- Profile photo (optional) on About section.

**Out of scope**
- Video uploads (videos stay as external URLs). Image editing or cropping. Gallery with multiple images.

## Dependencies
- 10 (admin editors exist), 13 (image performance conventions).

## Technical approach

### Backend
- `backend/app/api/uploads.py`: `require_admin`; reads `UploadFile`, enforces size with a streaming read cap, checks magic bytes (`\xFF\xD8\xFF` JPEG, `\x89PNG` PNG, `RIFF....WEBP` WebP), uploads via Vercel Blob REST API using `httpx` (already a dependency via the Groq SDK).
- Returns `{ "url": "<blob url>" }`.
- Add `cover_image_url` and `photo_url` to the schemas if not already present (spec 02 adds `cover_image_url`; add `photo_url` to profile in this spec's migration).

### Frontend
- `frontend/src/admin/components/ImageField.jsx`: input type file, client-side size and type check, calls upload, shows preview.
- Project editor and profile editor use `ImageField`.

### Config
- `BLOB_READ_WRITE_TOKEN` (backend only). Document in `.env.example` and spec 15.

## Acceptance criteria
- [ ] Uploading a 2 MB PNG returns a URL; the image loads from the Blob domain.
- [ ] Uploading a 4 MB file returns 413.
- [ ] Uploading an SVG or a text file renamed to `.png` returns 415.
- [ ] Non-admin upload returns 401.
- [ ] Project card shows the cover image with explicit dimensions and lazy loading.
- [ ] Removing the cover in the editor sets `cover_image_url` to null and the public card shows the placeholder.
- [ ] No upload token appears in any client bundle (grep the built JS for the token value).

## Testing and verification
1. pytest: size limit, magic-byte rejection, auth. Mock the Blob HTTP call.
2. Manual: upload through the admin, check the public card.
3. Grep the `dist/` JS for `BLOB_READ_WRITE_TOKEN` value; expect no match.

## Status
Done. Backend and admin UI implemented. Left to do by hand: create a Vercel Blob store, set `BLOB_READ_WRITE_TOKEN` on the backend project, and upload through the live admin.

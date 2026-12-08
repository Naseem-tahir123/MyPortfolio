"""Admin image upload to Vercel Blob. Returns the public URL of the stored file.

Only JPEG, PNG and WebP up to 3 MB are accepted. The file type is decided by
its magic bytes, never by the filename or Content-Type alone, so SVG (which
can carry scripts) and renamed text files are rejected.
"""

import uuid

import httpx
from fastapi import APIRouter, Depends, File, UploadFile, status
from pydantic import BaseModel

from app.api.deps import require_admin
from app.core.config import settings
from app.core.errors import APIError

router = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])

MAX_UPLOAD_BYTES = 3 * 1024 * 1024
CHUNK_SIZE = 64 * 1024
BLOB_API_URL = "https://blob.vercel-storage.com"
BLOB_TIMEOUT_SECONDS = 20

# Content-Type header -> file extension
ALLOWED_TYPES = {"image/jpeg": "jpg", "image/png": "png", "image/webp": "webp"}


class UploadResponse(BaseModel):
    url: str


def detect_image_type(head: bytes) -> str | None:
    """Content type from the leading bytes, or None if it is not JPEG/PNG/WebP."""
    if head.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if head.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if head[:4] == b"RIFF" and head[8:12] == b"WEBP":
        return "image/webp"
    return None


def read_capped(upload: UploadFile) -> bytes:
    """Read the whole file, stopping with 413 as soon as it passes the size cap."""
    chunks: list[bytes] = []
    total = 0
    while chunk := upload.file.read(CHUNK_SIZE):
        total += len(chunk)
        if total > MAX_UPLOAD_BYTES:
            raise APIError(
                status.HTTP_413_CONTENT_TOO_LARGE,
                f"Image must be {MAX_UPLOAD_BYTES // (1024 * 1024)} MB or smaller",
                "file_too_large",
            )
        chunks.append(chunk)
    return b"".join(chunks)


def put_blob(data: bytes, content_type: str, pathname: str) -> str:
    """Store `data` in Vercel Blob (public) and return its URL."""
    try:
        res = httpx.put(
            f"{BLOB_API_URL}/{pathname}",
            content=data,
            headers={
                "Authorization": f"Bearer {settings.BLOB_READ_WRITE_TOKEN}",
                "x-content-type": content_type,
                "x-add-random-suffix": "1",
                "x-api-version": "7",
            },
            timeout=BLOB_TIMEOUT_SECONDS,
        )
        res.raise_for_status()
        return res.json()["url"]
    except (httpx.HTTPError, KeyError, ValueError):
        raise APIError(status.HTTP_502_BAD_GATEWAY, "Could not store the image", "upload_failed") from None


@router.post("/uploads", response_model=UploadResponse)
def upload_image(file: UploadFile = File(...)):
    if not settings.BLOB_READ_WRITE_TOKEN:
        raise APIError(status.HTTP_503_SERVICE_UNAVAILABLE, "Image uploads are not configured", "uploads_disabled")
    if file.content_type not in ALLOWED_TYPES:
        raise _unsupported()

    data = read_capped(file)
    detected = detect_image_type(data[:16])
    # The header and the real bytes must agree, and both must be an allowed type.
    if detected is None or detected != file.content_type:
        raise _unsupported()

    url = put_blob(data, detected, f"uploads/{uuid.uuid4().hex}.{ALLOWED_TYPES[detected]}")
    return {"url": url}


def _unsupported() -> APIError:
    return APIError(
        status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Only JPEG, PNG and WebP images are allowed", "unsupported_media_type"
    )

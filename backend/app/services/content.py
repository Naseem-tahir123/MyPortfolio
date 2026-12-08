"""Content rules shared by the admin API and its schemas: slugs, reordering,
URL and tech-stack validation."""

import re
import unicodedata
from typing import Sequence, TypeVar
from urllib.parse import urlsplit

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.project import Project

# Capped so that a "-NNN" collision suffix always fits the 120-char column.
MAX_SLUG_BASE_LENGTH = 100

TECH_STACK_MAX_ITEMS = 12
TECH_STACK_ITEM_MAX_LENGTH = 40


# --- Slugs -----------------------------------------------------------------


def slugify(text: str) -> str:
    """'Arca AI: Hybrid RAG!' -> 'arca-ai-hybrid-rag'."""
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")
    return slug[:MAX_SLUG_BASE_LENGTH].rstrip("-") or "project"


def slug_taken(db: Session, slug: str, exclude_id: int | None = None) -> bool:
    stmt = select(Project.id).where(Project.slug == slug)
    if exclude_id is not None:
        stmt = stmt.where(Project.id != exclude_id)
    return db.scalar(stmt) is not None


def unique_slug(db: Session, base: str, exclude_id: int | None = None) -> str:
    """Return `base` if free, otherwise `base-2`, `base-3`, ... (first free one)."""
    candidate, n = base, 2
    while slug_taken(db, candidate, exclude_id):
        candidate = f"{base}-{n}"
        n += 1
    return candidate


# --- Validation (used by the schemas) --------------------------------------


def validate_https_url(value: str | None) -> str | None:
    """Allow only absolute https:// URLs, or empty (returned as None).

    Rejects every other scheme, including javascript: and data:, because these
    values are rendered as links on the public site.
    """
    if value is None:
        return None
    value = value.strip()
    if not value:
        return None
    if any(ch.isspace() or ord(ch) < 0x20 for ch in value):
        raise ValueError("URL must not contain spaces or control characters")
    parts = urlsplit(value)
    if parts.scheme.lower() != "https" or not parts.netloc:
        raise ValueError("URL must start with https://")
    return value


def clean_tech_stack(items: list[str]) -> list[str]:
    """Strip, drop blanks, dedupe case-insensitively (first spelling wins), then check limits."""
    seen: set[str] = set()
    cleaned: list[str] = []
    for raw in items:
        item = raw.strip()
        if not item:
            continue
        if len(item) > TECH_STACK_ITEM_MAX_LENGTH:
            raise ValueError(f"Each tech stack item must be at most {TECH_STACK_ITEM_MAX_LENGTH} characters")
        key = item.casefold()
        if key not in seen:
            seen.add(key)
            cleaned.append(item)
    if len(cleaned) > TECH_STACK_MAX_ITEMS:
        raise ValueError(f"Tech stack can have at most {TECH_STACK_MAX_ITEMS} items")
    return cleaned


# --- Ordering --------------------------------------------------------------


class ReorderError(ValueError):
    pass


Row = TypeVar("Row")


def apply_reorder(rows: Sequence[Row], ids: list[int]) -> None:
    """Set sort_order on `rows` from the ordered `ids`.

    Listed ids get 0..n-1 in the given order. Rows not listed keep their
    relative order and follow after them. Unknown or repeated ids raise
    ReorderError and change nothing.
    """
    if len(set(ids)) != len(ids):
        raise ReorderError("Each id may appear only once")
    by_id = {row.id: row for row in rows}
    unknown = [i for i in ids if i not in by_id]
    if unknown:
        raise ReorderError(f"Unknown ids: {', '.join(map(str, unknown))}")

    listed = set(ids)
    rest = sorted((r for r in rows if r.id not in listed), key=lambda r: (r.sort_order, r.id))
    for index, row in enumerate([by_id[i] for i in ids] + rest):
        row.sort_order = index

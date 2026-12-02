import re
import unicodedata

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.project import Project

# Capped so that a "-NNN" collision suffix always fits the 120-char column.
MAX_BASE_LENGTH = 100


def slugify(text: str) -> str:
    """'Arca AI: Hybrid RAG!' -> 'arca-ai-hybrid-rag'."""
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")
    return slug[:MAX_BASE_LENGTH].rstrip("-") or "project"


def unique_slug(db: Session, base: str, exclude_id: int | None = None) -> str:
    """Return `base` if free, otherwise `base-2`, `base-3`, ... (first free one)."""
    candidate, n = base, 2
    while True:
        stmt = select(Project.id).where(Project.slug == candidate)
        if exclude_id is not None:
            stmt = stmt.where(Project.id != exclude_id)
        if db.scalar(stmt) is None:
            return candidate
        candidate = f"{base}-{n}"
        n += 1

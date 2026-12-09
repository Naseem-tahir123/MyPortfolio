"""Seed the singleton profile row with the current site content.

Run from backend/:  python -m app.core.seed
Safe to run repeatedly: it inserts only if id = 1 is missing.

Projects and skills are not seeded here: the Alembic migration keeps the
existing rows and marks them published, so the live content is unchanged.
"""

from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.models.profile import Profile

PROFILE_ID = 1

# Taken from the hardcoded Hero, Footer, and Navbar text, and the profile
# block in app/core/ai_context.py. Phone and resume are left empty:
# GET /profile is public, and neither value is on the live site.
SEED_PROFILE = {
    "name": "Naseem Tahir",
    "headline": "Applied AI Engineer",
    "tagline": "Building Production-Ready AI Systems",
    "about": (
        "I'm an Applied AI Engineer specializing in LLMs, Hybrid RAG, and secure FastAPI backends. "
        "I turn AI research into real-world software.\n\n"
        "My work focuses on production RAG, hybrid search (vector + BM25), guardrails for PII "
        "redaction and prompt injection, and FastAPI backends."
    ),
    "location": "Islamabad, Pakistan",
    "email": "naseemtahir507@gmail.com",
    "phone": None,
    "linkedin_url": "https://linkedin.com/in/naseem-tahir-balti",
    "github_url": "https://github.com/Naseem-tahir123",
    "resume_url": None,
    "photo_url": None,
    # Not stated anywhere in the source, so it starts off. Set it in the admin later.
    "available_for_work": False,
}


def seed_profile_if_empty(db: Session) -> bool:
    """Insert the profile row if it is missing. Returns True if a row was inserted."""
    stmt = (
        insert(Profile)
        .values(id=PROFILE_ID, **SEED_PROFILE)
        .on_conflict_do_nothing(index_elements=["id"])
        .returning(Profile.id)  # RETURNING tells us whether a row was inserted; rowcount is not reliable here
    )
    inserted = db.execute(stmt).first() is not None
    db.commit()
    return inserted


def main() -> None:
    db = SessionLocal()
    try:
        inserted = seed_profile_if_empty(db)
        print("Profile seeded." if inserted else "Profile already exists; nothing to do.")
    finally:
        db.close()


if __name__ == "__main__":
    main()

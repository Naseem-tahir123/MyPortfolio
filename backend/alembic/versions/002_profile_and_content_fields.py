"""Profile singleton, project and skill ordering, slugs, status, timestamps

Revision ID: 002_profile_and_content_fields
Revises: 16ff70395a60
Create Date: 2026-12-03

"""
import re
import unicodedata
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "002_profile_and_content_fields"
down_revision: Union[str, None] = "16ff70395a60"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


# Kept local to the migration on purpose: a migration must not change
# behaviour when app code changes later.
def _slugify(text: str, row_id: int) -> str:
    ascii_text = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_text.lower()).strip("-")
    return slug[:100].rstrip("-") or f"project-{row_id}"


def _unique(base: str, used: set[str]) -> str:
    candidate, n = base, 2
    while candidate in used:
        candidate = f"{base}-{n}"
        n += 1
    return candidate


def upgrade() -> None:
    # --- New singleton table. Seeded later by app/core/seed.py. ---
    op.create_table(
        "profile",
        sa.Column("id", sa.Integer(), autoincrement=False, nullable=False),
        sa.Column("name", sa.String(length=100), nullable=False),
        sa.Column("headline", sa.String(length=200), nullable=False),
        sa.Column("tagline", sa.Text(), nullable=False),
        sa.Column("about", sa.Text(), nullable=False),
        sa.Column("location", sa.String(length=100), nullable=False),
        sa.Column("email", sa.String(length=254), nullable=False),
        sa.Column("phone", sa.String(length=40), nullable=True),
        sa.Column("linkedin_url", sa.String(length=250), nullable=False),
        sa.Column("github_url", sa.String(length=250), nullable=False),
        sa.Column("resume_url", sa.String(length=500), nullable=True),
        sa.Column("available_for_work", sa.Boolean(), nullable=False, server_default=sa.text("false")),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint("id"),
    )

    # --- projects: new columns. Existing rows get defaults first. ---
    op.add_column("projects", sa.Column("slug", sa.String(length=120), nullable=True))
    op.add_column("projects", sa.Column("status", sa.String(length=16), nullable=False, server_default="draft"))
    op.add_column("projects", sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("projects", sa.Column("cover_image_url", sa.String(length=500), nullable=True))
    op.add_column("projects", sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.add_column("projects", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))

    # Backfill: a slug from each title, and status published so the live site keeps its content.
    conn = op.get_bind()
    used: set[str] = set()
    rows = conn.execute(sa.text("SELECT id, title FROM projects ORDER BY id")).all()
    for row in rows:
        slug = _unique(_slugify(row.title, row.id), used)
        used.add(slug)
        conn.execute(
            sa.text("UPDATE projects SET slug = :slug, status = 'published' WHERE id = :id"),
            {"slug": slug, "id": row.id},
        )

    op.alter_column("projects", "slug", existing_type=sa.String(length=120), nullable=False)
    op.create_index("ix_projects_slug", "projects", ["slug"], unique=True)
    op.create_index("ix_projects_status", "projects", ["status"], unique=False)
    op.create_index("ix_projects_sort_order", "projects", ["sort_order"], unique=False)

    # --- skills: new columns. Existing rows become published. ---
    op.add_column("skills", sa.Column("status", sa.String(length=16), nullable=False, server_default="draft"))
    op.add_column("skills", sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0"))
    op.add_column("skills", sa.Column("created_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.add_column("skills", sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.execute("UPDATE skills SET status = 'published'")
    op.create_index("ix_skills_status", "skills", ["status"], unique=False)
    op.create_index("ix_skills_sort_order", "skills", ["sort_order"], unique=False)


def downgrade() -> None:
    # Reverses upgrade. Data in the new columns and the profile row is lost.
    op.drop_index("ix_skills_sort_order", table_name="skills")
    op.drop_index("ix_skills_status", table_name="skills")
    op.drop_column("skills", "updated_at")
    op.drop_column("skills", "created_at")
    op.drop_column("skills", "sort_order")
    op.drop_column("skills", "status")

    op.drop_index("ix_projects_sort_order", table_name="projects")
    op.drop_index("ix_projects_status", table_name="projects")
    op.drop_index("ix_projects_slug", table_name="projects")
    op.drop_column("projects", "updated_at")
    op.drop_column("projects", "created_at")
    op.drop_column("projects", "cover_image_url")
    op.drop_column("projects", "sort_order")
    op.drop_column("projects", "status")
    op.drop_column("projects", "slug")

    op.drop_table("profile")

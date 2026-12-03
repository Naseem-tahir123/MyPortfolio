"""Skill names unique case-insensitively

Revision ID: 004_skill_name_ci_unique
Revises: 003_admin_users
Create Date: 2026-12-04

"""
from typing import Sequence, Union

from alembic import context, op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "004_skill_name_ci_unique"
down_revision: Union[str, None] = "003_admin_users"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Fail with a readable message instead of a bare index error if existing
    # rows already clash (e.g. "Python" and "python"). Skipped in --sql mode,
    # where there is no database to query.
    clashes = []
    if not context.is_offline_mode():
        clashes = op.get_bind().execute(sa.text(
            "SELECT lower(name) AS n, count(*) AS c FROM skills GROUP BY lower(name) HAVING count(*) > 1"
        )).all()
    if clashes:
        names = ", ".join(row.n for row in clashes)
        raise RuntimeError(
            f"Skills with names differing only in case must be merged or renamed first: {names}"
        )

    # lower(name) unique covers exact-match uniqueness too, so the old unique
    # index becomes a plain lookup index.
    op.drop_index("ix_skills_name", table_name="skills")
    op.create_index("ix_skills_name", "skills", ["name"], unique=False)
    op.create_index("uq_skills_name_lower", "skills", [sa.text("lower(name)")], unique=True)


def downgrade() -> None:
    op.drop_index("uq_skills_name_lower", table_name="skills")
    op.drop_index("ix_skills_name", table_name="skills")
    op.create_index("ix_skills_name", "skills", ["name"], unique=True)

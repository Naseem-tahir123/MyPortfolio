"""Add profile.photo_url

Revision ID: 005_profile_photo_url
Revises: 004_skill_name_ci_unique
Create Date: 2026-12-08

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "005_profile_photo_url"
down_revision: Union[str, None] = "004_skill_name_ci_unique"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("profile", sa.Column("photo_url", sa.String(length=500), nullable=True))


def downgrade() -> None:
    op.drop_column("profile", "photo_url")

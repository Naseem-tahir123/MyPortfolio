from datetime import datetime

from sqlalchemy import DateTime, Index, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Skill(Base):
    __tablename__ = "skills"
    # mapped_column is a new way to define columns in SQLAlchemy 2.0, providing better type safety and clarity.
    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)

    # Unique case-insensitively, via the lower(name) index below.
    name: Mapped[str] = mapped_column(String(50), index=True)
    # Categories like "AI/ML", "Web Development", "Data Science", etc. can be used to group skills and make it easier for users to navigate through the portfolio.
    category: Mapped[str] = mapped_column(String(50))

    # Top skill flag to indicate if the skill is a core strength of the user. This can be used to highlight key skills in the portfolio.
    is_core_strength: Mapped[bool] = mapped_column(default  =False)

    # "draft" or "published". Only published rows are served publicly.
    status: Mapped[str] = mapped_column(
        String(16), default="draft", server_default="draft", index=True
    )
    sort_order: Mapped[int] = mapped_column(
        Integer, default=0, server_default="0", index=True
    )

    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )


# Case-insensitive uniqueness: "Python" and "python" cannot both exist.
Index("uq_skills_name_lower", func.lower(Skill.name), unique=True)

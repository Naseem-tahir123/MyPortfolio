from datetime import datetime

from sqlalchemy import Boolean, DateTime, Integer, String, Text, func, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Profile(Base):
    """Singleton row. Only id = 1 is ever used; see app/core/seed.py."""

    __tablename__ = "profile"

    # autoincrement off: the row is always addressed as id 1, never allocated.
    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=False)
    name: Mapped[str] = mapped_column(String(100))
    headline: Mapped[str] = mapped_column(String(200))
    tagline: Mapped[str] = mapped_column(Text)
    # Markdown-lite: paragraphs separated by blank lines.
    about: Mapped[str] = mapped_column(Text)
    location: Mapped[str] = mapped_column(String(100))
    email: Mapped[str] = mapped_column(String(254))
    phone: Mapped[str | None] = mapped_column(String(40), nullable=True)
    linkedin_url: Mapped[str] = mapped_column(String(250))
    github_url: Mapped[str] = mapped_column(String(250))
    resume_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    available_for_work: Mapped[bool] = mapped_column(Boolean, default=False, server_default=text("false"))
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )

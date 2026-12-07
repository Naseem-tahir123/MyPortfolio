from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, Integer, String, Text, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Project(Base):
    __tablename__ = "projects"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    title: Mapped[str] = mapped_column(String(100), unique=True, index=True)
    # Generated from the title on create (app/services/content.py), editable later.
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True)
    description: Mapped[str] = mapped_column(String(500))
    case_study: Mapped[str] = mapped_column(Text)
    tech_stack: Mapped[list[str]] = mapped_column(JSON, default=list)
    github_url: Mapped[str | None] = mapped_column(String(250), nullable=True)
    demo_video_url: Mapped[str | None] = mapped_column(String(250), nullable=True)
    live_url: Mapped[str | None] = mapped_column(String(250), nullable=True)
    cover_image_url: Mapped[str | None] = mapped_column(String(500), nullable=True)

    is_featured: Mapped[bool] = mapped_column(Boolean, default=False)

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

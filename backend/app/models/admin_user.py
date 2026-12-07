from datetime import datetime

from sqlalchemy import DateTime, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AdminUser(Base):
    """The single site admin. Created by `python -m app.scripts.create_admin`."""
    __tablename__ = "admin_users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    # Stored lowercased; see app.core.security.normalize_email.
    email: Mapped[str] = mapped_column(String(254), unique=True)
    # argon2id hash. The plaintext password is never stored or logged.
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now()
    )

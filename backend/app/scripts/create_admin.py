"""Create or update the single site admin.

Usage (from backend/, after `alembic upgrade head`):

    PowerShell:  $env:ADMIN_EMAIL="you@example.com"; $env:ADMIN_PASSWORD="..."; python -m app.scripts.create_admin
    bash:        ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... python -m app.scripts.create_admin

Credentials are read from the process environment only, never from a file in
the repo. Running it again updates the existing admin's email and password,
so there is always at most one admin row. There is no public signup.
"""

import os
import sys

from sqlalchemy import select

from app.core.database import SessionLocal
from app.core.security import hash_password, normalize_email
from app.models.admin_user import AdminUser

MIN_PASSWORD_LENGTH = 12


def main() -> int:
    email = normalize_email(os.environ.get("ADMIN_EMAIL", ""))
    password = os.environ.get("ADMIN_PASSWORD", "")

    if not email or "@" not in email:
        print("ADMIN_EMAIL must be set to an email address.", file=sys.stderr)
        return 1
    if len(password) < MIN_PASSWORD_LENGTH:
        print(f"ADMIN_PASSWORD must be set and at least {MIN_PASSWORD_LENGTH} characters.", file=sys.stderr)
        return 1

    password_hash = hash_password(password)
    with SessionLocal() as db:
        # Prefer the row with this email; otherwise reuse the existing admin
        # (single-admin site), so a changed email does not add a second row.
        admin = db.scalar(select(AdminUser).where(AdminUser.email == email))
        if admin is None:
            admin = db.scalar(select(AdminUser).order_by(AdminUser.id).limit(1))

        if admin is None:
            db.add(AdminUser(email=email, password_hash=password_hash))
            action = "Created"
        else:
            admin.email = email
            admin.password_hash = password_hash
            action = "Updated"
        db.commit()

    # Never print the password or its hash.
    print(f"{action} admin {email}.")
    return 0


if __name__ == "__main__":
    sys.exit(main())

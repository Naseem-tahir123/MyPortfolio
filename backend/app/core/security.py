"""Password hashing, session tokens and CSRF tokens for admin auth."""

import secrets
from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import InvalidHashError, VerificationError, VerifyMismatchError

from app.core.config import settings

JWT_ALGORITHM = "HS256"
ACCESS_TOKEN_TTL = timedelta(hours=8)

_hasher = PasswordHasher()  # argon2id with the library's current defaults

# Hash of a random password, used to spend the same time on unknown emails as
# on wrong passwords. Built at import so even the first request is not faster.
_dummy_hash: str = _hasher.hash(secrets.token_urlsafe(32))


def normalize_email(email: str) -> str:
    return email.strip().lower()


def hash_password(password: str) -> str:
    return _hasher.hash(password)


def verify_password(password_hash: str, password: str) -> bool:
    try:
        return _hasher.verify(password_hash, password)
    except (VerifyMismatchError, VerificationError, InvalidHashError):
        return False


def password_needs_rehash(password_hash: str) -> bool:
    return _hasher.check_needs_rehash(password_hash)


def burn_verify_time(password: str) -> None:
    """Run a verify that always fails, so unknown emails cost as much as wrong passwords."""
    verify_password(_dummy_hash, password)


def new_csrf_token() -> str:
    return secrets.token_urlsafe(32)


def create_access_token(sub: str, csrf: str, exp: timedelta = ACCESS_TOKEN_TTL) -> str:
    now = datetime.now(tz=timezone.utc)
    payload = {
        "sub": sub,
        "iat": now,
        "exp": now + exp,
        # Binds the CSRF token to this session: a csrf_token cookie planted by
        # someone else will not match the claim.
        "csrf": csrf,
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=JWT_ALGORITHM)


def decode_token(token: str) -> dict[str, Any] | None:
    """Return the claims, or None if the token is expired, tampered or malformed."""
    try:
        return jwt.decode(
            token,
            settings.JWT_SECRET,
            algorithms=[JWT_ALGORITHM],
            options={"require": ["sub", "exp", "iat", "csrf"]},
        )
    except jwt.InvalidTokenError:
        return None

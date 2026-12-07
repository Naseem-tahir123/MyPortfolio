import hmac
from typing import Generator

from fastapi import Depends, Request, status
from sqlalchemy.orm import Session

from app.core.database import SessionLocal
from app.core.errors import APIError
from app.core.security import decode_token
from app.models.admin_user import AdminUser

ACCESS_COOKIE = "access_token"
CSRF_COOKIE = "csrf_token"
CSRF_HEADER = "X-CSRF-Token"
SAFE_METHODS = {"GET", "HEAD", "OPTIONS"}


def get_db() -> Generator:
    # Open a new database session
    db = SessionLocal()
    try:
        # Provide the database session to the API endpoint
        yield db
    finally:
        # Close the database session after the request is completed
        db.close()


def client_ip(request: Request) -> str:
    """Rate-limit key. See app/core/rate_limit.py for the reverse-proxy caveat."""
    return request.client.host if request.client else "unknown"


def _unauthorized() -> APIError:
    return APIError(status.HTTP_401_UNAUTHORIZED, "Not authenticated", "not_authenticated")


def require_admin(request: Request, db: Session = Depends(get_db)) -> AdminUser:
    """Allow the request only for the logged-in admin.

    401 when the session cookie is missing, expired or tampered with, or the
    admin no longer exists. On non-GET requests, 403 unless X-CSRF-Token
    matches both the csrf_token cookie and the token bound into the JWT.
    """
    token = request.cookies.get(ACCESS_COOKIE)
    if not token:
        raise _unauthorized()
    claims = decode_token(token)
    if claims is None:
        raise _unauthorized()

    try:
        admin_id = int(claims["sub"])
    except (TypeError, ValueError):
        raise _unauthorized() from None
    admin = db.get(AdminUser, admin_id)
    if admin is None:
        raise _unauthorized()

    if request.method not in SAFE_METHODS:
        header = request.headers.get(CSRF_HEADER, "")
        cookie = request.cookies.get(CSRF_COOKIE, "")
        bound = str(claims["csrf"])
        if not (
            header
            and hmac.compare_digest(header, cookie)
            and hmac.compare_digest(header, bound)
        ):
            raise APIError(status.HTTP_403_FORBIDDEN, "CSRF token missing or invalid", "csrf_invalid")

    return admin

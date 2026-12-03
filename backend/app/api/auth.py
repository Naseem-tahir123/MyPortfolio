from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import ACCESS_COOKIE, CSRF_COOKIE, get_db, require_admin
from app.core.config import settings
from app.core.rate_limit import login_limiter
from app.core.security import (
    ACCESS_TOKEN_TTL,
    burn_verify_time,
    create_access_token,
    decode_token,
    hash_password,
    new_csrf_token,
    normalize_email,
    password_needs_rehash,
    verify_password,
)
from app.models.admin_user import AdminUser
from app.schemas.auth import AdminRead, LoginRequest

router = APIRouter(prefix="/auth")

# One message for unknown email and wrong password, so neither is revealed.
INVALID_CREDENTIALS = "Invalid email or password"


def _cookie_options() -> dict:
    return {
        "secure": settings.is_production,
        "samesite": "strict",
        "path": "/",
        "domain": settings.COOKIE_DOMAIN or None,
    }


def _client_ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


@router.post("/login", response_model=AdminRead)
def login(payload: LoginRequest, request: Request, response: Response, db: Session = Depends(get_db)):
    ip = _client_ip(request)
    retry_after = login_limiter.retry_after(ip)
    if retry_after is not None:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Try again later.",
            headers={"Retry-After": str(retry_after)},
        )

    admin = db.scalar(select(AdminUser).where(AdminUser.email == normalize_email(payload.email)))
    if admin is None:
        burn_verify_time(payload.password)
        valid = False
    else:
        valid = verify_password(admin.password_hash, payload.password)

    if not valid:
        login_limiter.hit(ip)
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail=INVALID_CREDENTIALS)

    login_limiter.reset(ip)
    if password_needs_rehash(admin.password_hash):
        admin.password_hash = hash_password(payload.password)
        db.commit()

    csrf = new_csrf_token()
    token = create_access_token(sub=str(admin.id), csrf=csrf)
    max_age = int(ACCESS_TOKEN_TTL.total_seconds())
    response.set_cookie(ACCESS_COOKIE, token, max_age=max_age, httponly=True, **_cookie_options())
    response.set_cookie(CSRF_COOKIE, csrf, max_age=max_age, httponly=False, **_cookie_options())
    return AdminRead(id=admin.id, email=admin.email, csrf_token=csrf)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(response: Response, _admin: AdminUser = Depends(require_admin)):
    for name, httponly in ((ACCESS_COOKIE, True), (CSRF_COOKIE, False)):
        response.delete_cookie(name, httponly=httponly, **_cookie_options())


@router.get("/me", response_model=AdminRead)
def me(request: Request, admin: AdminUser = Depends(require_admin)):
    # require_admin has already validated the token.
    claims = decode_token(request.cookies[ACCESS_COOKIE])
    return AdminRead(id=admin.id, email=admin.email, csrf_token=claims["csrf"])

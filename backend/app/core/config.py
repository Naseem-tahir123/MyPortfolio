import logging
import secrets
from typing import Literal

from pydantic import model_validator
from pydantic_settings import BaseSettings

logger = logging.getLogger(__name__)

# Used only when ENV=development and CORS_ORIGINS is unset. Vite serves the
# frontend on 127.0.0.1:3000 (see frontend/vite.config.js), and browsers treat
# localhost and 127.0.0.1 as different origins, so both are allowed.
DEV_CORS_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000"
JWT_SECRET_MIN_LENGTH = 32


class Settings(BaseSettings):
    PROJECT_NAME: str = "Naseem Tahir Portfolio"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    # Required. Read from the environment or backend/.env; there is no default.
    DATABASE_URL: str
    GROQ_API_KEY: str = ""
    # Vercel Blob read/write token for admin image uploads. Backend only; when
    # empty, POST /admin/uploads answers 503.
    BLOB_READ_WRITE_TOKEN: str = ""

    # development | production. Production turns on Secure cookies and makes
    # JWT_SECRET and CORS_ORIGINS mandatory.
    ENV: Literal["development", "production"] = "development"
    # Signs session JWTs. Required in production, at least 32 characters.
    # Never commit a real value; set it in backend/.env or the host's env.
    JWT_SECRET: str = ""
    # Comma-separated list of exact origins allowed to call the API with
    # cookies. "*" is rejected. Required in production.
    CORS_ORIGINS: str | None = None
    # Optional cookie Domain attribute. Leave unset to scope cookies to the
    # API host only.
    COOKIE_DOMAIN: str | None = None

    class Config:
        env_file = ".env"
        # backend/.env may hold keys for other tools (e.g. ADMIN_EMAIL);
        # ignore them instead of failing.
        extra = "ignore"

    @model_validator(mode="after")
    def _check_security_settings(self) -> "Settings":
        is_prod = self.ENV == "production"

        if self.JWT_SECRET:
            if len(self.JWT_SECRET) < JWT_SECRET_MIN_LENGTH:
                raise ValueError(f"JWT_SECRET must be at least {JWT_SECRET_MIN_LENGTH} characters.")
        elif is_prod:
            raise ValueError("JWT_SECRET is required when ENV=production.")
        else:
            # Development only: a per-process secret. Sessions end whenever
            # the server restarts; set JWT_SECRET in backend/.env to avoid that.
            self.JWT_SECRET = secrets.token_urlsafe(48)
            logger.warning(
                "JWT_SECRET is not set; using a random secret for this process. "
                "Admin sessions will not survive a restart."
            )

        if not (self.CORS_ORIGINS or "").strip():
            if is_prod:
                raise ValueError("CORS_ORIGINS is required when ENV=production.")
            self.CORS_ORIGINS = DEV_CORS_ORIGINS
        if "*" in self.cors_origins:
            raise ValueError("CORS_ORIGINS must list explicit origins; '*' cannot be used with cookies.")
        return self

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip().rstrip("/") for o in (self.CORS_ORIGINS or "").split(",") if o.strip()]

    @property
    def is_production(self) -> bool:
        return self.ENV == "production"


# Create a single settings instance to use thoughout the application.
# Invalid security settings raise here, so the app fails at startup.
settings = Settings()

import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api import admin, auth, chat, health, projects, skills, uploads
from app.api import profile as profile_api
from app.core.config import settings
from app.core.errors import register_error_handlers
from app.models import *  # Import all models

# uvicorn configures only its own loggers, so app INFO lines (such as the
# per-request chat_request line) would be dropped. Send them to stderr.
_app_logger = logging.getLogger("app")
if not _app_logger.handlers:
    _handler = logging.StreamHandler()
    _handler.setFormatter(logging.Formatter("%(levelname)s %(name)s: %(message)s"))
    _app_logger.addHandler(_handler)
    _app_logger.setLevel(logging.INFO)

# Initialize the FastAPI application
app = FastAPI(title=settings.PROJECT_NAME, version=settings.VERSION, openapi_url=f"{settings.API_V1_STR}/openapi.json")

# Every error body is {"detail": "...", "code": "..."} (app/core/errors.py).
register_error_handlers(app)

# Add CORS middleware to the application.
# Explicit origins only (from CORS_ORIGINS; config rejects "*"), because the
# admin session is a cookie and credentials must never go to any origin.
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Content-Type", "X-CSRF-Token"],
    # Lets the chat widget read the wait time on a 429.
    expose_headers=["Retry-After"],
)

# Include the routes in the FastAPI application
app.include_router(auth.router, prefix=settings.API_V1_STR, tags=["Auth"])
app.include_router(health.router, prefix=settings.API_V1_STR, tags=["Health"])
app.include_router(projects.router, prefix=settings.API_V1_STR, tags=["Projects"])
app.include_router(skills.router, prefix=settings.API_V1_STR, tags=["Skills"])
app.include_router(admin.router, prefix=settings.API_V1_STR, tags=["Admin"])
app.include_router(uploads.router, prefix=settings.API_V1_STR, tags=["Admin"])
app.include_router(profile_api.router, prefix=settings.API_V1_STR, tags=["Profile"])
app.include_router(chat.router, prefix=settings.API_V1_STR, tags=["AI Assistant"])


@app.get("/")
def root():
    return {"message": "Welcome to Naseem's Portfolio Backend!"}

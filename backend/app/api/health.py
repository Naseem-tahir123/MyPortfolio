import logging

from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.config import settings

logger = logging.getLogger(__name__)

# APIRouter allows us to organize and keep our routes in separate files.
router = APIRouter()


@router.get("/health")
def health_check(db: Session = Depends(get_db)):
    # Try to test the database connection
    try:
        # Execute a raw SQL query to verify that the database is accessible
        db.execute(text("SELECT 1"))
        db_status = "connected"
    except Exception:
        # Log the details server-side; do not expose driver or connection text.
        logger.exception("Health check: database query failed")
        db_status = "disconnected"

    return {
        "status": "ok",
        "project_name": settings.PROJECT_NAME,
        "message": "Naseem's Portfolio Backend is running smoothly!",
        "database_status": db_status,
    }

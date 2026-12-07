from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.project import Project
from app.schemas.project import ProjectRead

# Public, read-only. Writes live under /admin/projects (app/api/admin.py).
router = APIRouter()

# 1. GET PUBLISHED PROJECTS (GET Method)
@router.get("/projects", response_model=list[ProjectRead])
def get_all_projects(db: Session = Depends(get_db)):
    stmt = (
        select(Project)
        .where(Project.status == "published")
        .order_by(Project.sort_order, Project.id)
    )
    return db.scalars(stmt).all()

# 2. GET ONE PUBLISHED PROJECT BY SLUG (GET Method)
@router.get("/projects/{slug}", response_model=ProjectRead)
def get_project_by_slug(slug: str, db: Session = Depends(get_db)):
    stmt = select(Project).where(Project.slug == slug, Project.status == "published")
    project = db.scalar(stmt)
    if project is None:
        # Drafts also return 404, so their existence is not revealed.
        raise HTTPException(status_code=404, detail="Project not found")
    return project

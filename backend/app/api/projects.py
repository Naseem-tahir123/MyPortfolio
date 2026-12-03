from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from app.api.deps import get_db, require_admin
from app.core.slug import slugify, unique_slug
from app.models.project import Project
from app.schemas.project import ProjectCreate, ProjectRead

router = APIRouter()

# 1. CREATE PROJECT (POST Method)
@router.post("/projects", response_model=ProjectRead, dependencies=[Depends(require_admin)])
def create_project(project: ProjectCreate, db: Session = Depends(get_db)):
    # Check if the project already exists
    existing_project = db.scalar(select(Project).where(Project.title == project.title))
    if existing_project:
        raise HTTPException(
            status_code=400,
            detail = f"Project already exists"
        )

    data = project.model_dump()
    requested_slug = data.pop("slug")
    if requested_slug:
        # An explicit slug must be free; we do not silently rename it.
        slug = slugify(requested_slug)
        if db.scalar(select(Project.id).where(Project.slug == slug)) is not None:
            raise HTTPException(status_code=400, detail="Slug already in use")
    else:
        slug = unique_slug(db, slugify(project.title))

    # Convert Pydantic schema to SQLAlchemy model
    new_project = Project(**data, slug=slug)
    db.add(new_project) # Add to the database session
    db.commit() # Save changes
    db.refresh(new_project) # Fetch the latest data (with new ID) from the DB
    return new_project

# 2. GET PUBLISHED PROJECTS (GET Method)
@router.get("/projects", response_model=list[ProjectRead])
def get_all_projects(db: Session = Depends(get_db)):
    stmt = (
        select(Project)
        .where(Project.status == "published")
        .order_by(Project.sort_order, Project.id)
    )
    return db.scalars(stmt).all()

# 3. GET ONE PUBLISHED PROJECT BY SLUG (GET Method)
@router.get("/projects/{slug}", response_model=ProjectRead)
def get_project_by_slug(slug: str, db: Session = Depends(get_db)):
    stmt = select(Project).where(Project.slug == slug, Project.status == "published")
    project = db.scalar(stmt)
    if project is None:
        # Drafts also return 404, so their existence is not revealed.
        raise HTTPException(status_code=404, detail="Project not found")
    return project

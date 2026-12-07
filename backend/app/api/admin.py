"""Admin CRUD for projects, skills and the profile. Every route needs the
admin session (and the CSRF header on writes) via the router dependency."""

from fastapi import APIRouter, Depends, Response, status
from pydantic import Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, require_admin
from app.core.errors import APIError
from app.core.seed import PROFILE_ID
from app.models.profile import Profile
from app.models.project import Project
from app.models.skill import Skill
from app.schemas.common import WriteModel
from app.schemas.profile import ProfileRead, ProfileUpdate
from app.schemas.project import ProjectCreate, ProjectRead, ProjectUpdate
from app.schemas.skill import SkillCreate, SkillRead, SkillUpdate
from app.services.content import ReorderError, apply_reorder, slug_taken, slugify, unique_slug

router = APIRouter(prefix="/admin", dependencies=[Depends(require_admin)])


class ReorderRequest(WriteModel):
    ids: list[int] = Field(max_length=1000)


# --- helpers ----------------------------------------------------------------


def _not_found(what: str) -> APIError:
    return APIError(status.HTTP_404_NOT_FOUND, f"{what} not found", "not_found")


def _commit(db: Session, conflict: APIError) -> None:
    """Commit; a unique-constraint race that slipped past the checks becomes `conflict`."""
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise conflict from None


def _next_sort_order(db: Session, model) -> int:
    max_order = db.scalar(select(func.max(model.sort_order)))
    return 0 if max_order is None else max_order + 1


def _reorder(db: Session, model, ids: list[int]) -> None:
    rows = db.scalars(select(model)).all()
    try:
        apply_reorder(rows, ids)
    except ReorderError as exc:
        raise APIError(status.HTTP_422_UNPROCESSABLE_CONTENT, str(exc), "invalid_reorder") from exc
    db.commit()


def _title_conflict() -> APIError:
    return APIError(status.HTTP_409_CONFLICT, "A project with this title already exists", "title_taken")


def _slug_conflict() -> APIError:
    return APIError(status.HTTP_409_CONFLICT, "Slug already in use", "slug_taken")


def _check_title_free(db: Session, title: str, exclude_id: int | None = None) -> None:
    stmt = select(Project.id).where(Project.title == title)
    if exclude_id is not None:
        stmt = stmt.where(Project.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise _title_conflict()


def _explicit_slug(db: Session, requested: str, exclude_id: int | None = None) -> str:
    # An explicit slug must be free: the admin chose it, so it is not renamed.
    slug = slugify(requested)
    if slug_taken(db, slug, exclude_id):
        raise _slug_conflict()
    return slug


def _skill_name_conflict() -> APIError:
    return APIError(status.HTTP_409_CONFLICT, "A skill with this name already exists", "skill_name_taken")


def _check_skill_name_free(db: Session, name: str, exclude_id: int | None = None) -> None:
    stmt = select(Skill.id).where(func.lower(Skill.name) == name.lower())
    if exclude_id is not None:
        stmt = stmt.where(Skill.id != exclude_id)
    if db.scalar(stmt) is not None:
        raise _skill_name_conflict()


# --- projects ---------------------------------------------------------------


@router.get("/projects", response_model=list[ProjectRead])
def list_projects(db: Session = Depends(get_db)):
    # Drafts included.
    return db.scalars(select(Project).order_by(Project.sort_order, Project.id)).all()


@router.post("/projects", response_model=ProjectRead, status_code=status.HTTP_201_CREATED)
def create_project(payload: ProjectCreate, db: Session = Depends(get_db)):
    _check_title_free(db, payload.title)
    data = payload.model_dump()
    requested_slug = data.pop("slug")
    slug = _explicit_slug(db, requested_slug) if requested_slug else unique_slug(db, slugify(payload.title))
    if data["sort_order"] is None:
        data["sort_order"] = _next_sort_order(db, Project)

    project = Project(**data, slug=slug)
    db.add(project)
    _commit(db, APIError(status.HTTP_409_CONFLICT, "Title or slug already in use", "conflict"))
    db.refresh(project)
    return project


@router.post("/projects/reorder", status_code=status.HTTP_204_NO_CONTENT)
def reorder_projects(payload: ReorderRequest, db: Session = Depends(get_db)):
    _reorder(db, Project, payload.ids)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/projects/{project_id}", response_model=ProjectRead)
def update_project(project_id: int, payload: ProjectUpdate, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if project is None:
        raise _not_found("Project")

    changes = payload.model_dump(exclude_unset=True)
    title_changed = "title" in changes and changes["title"] != project.title
    if title_changed:
        _check_title_free(db, changes["title"], exclude_id=project.id)

    if "slug" in changes:
        changes["slug"] = _explicit_slug(db, changes["slug"], exclude_id=project.id)
    elif title_changed:
        # Regenerate only when the title changes and no slug was supplied.
        changes["slug"] = unique_slug(db, slugify(changes["title"]), exclude_id=project.id)

    for field, value in changes.items():
        setattr(project, field, value)
    _commit(db, APIError(status.HTTP_409_CONFLICT, "Title or slug already in use", "conflict"))
    db.refresh(project)
    return project


@router.delete("/projects/{project_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_project(project_id: int, db: Session = Depends(get_db)):
    project = db.get(Project, project_id)
    if project is None:
        raise _not_found("Project")
    db.delete(project)  # hard delete; no child tables yet
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- skills -----------------------------------------------------------------


@router.get("/skills", response_model=list[SkillRead])
def list_skills(db: Session = Depends(get_db)):
    return db.scalars(select(Skill).order_by(Skill.sort_order, Skill.id)).all()


@router.post("/skills", response_model=SkillRead, status_code=status.HTTP_201_CREATED)
def create_skill(payload: SkillCreate, db: Session = Depends(get_db)):
    _check_skill_name_free(db, payload.name)
    data = payload.model_dump()
    if data["sort_order"] is None:
        data["sort_order"] = _next_sort_order(db, Skill)

    skill = Skill(**data)
    db.add(skill)
    _commit(db, _skill_name_conflict())
    db.refresh(skill)
    return skill


@router.post("/skills/reorder", status_code=status.HTTP_204_NO_CONTENT)
def reorder_skills(payload: ReorderRequest, db: Session = Depends(get_db)):
    _reorder(db, Skill, payload.ids)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.patch("/skills/{skill_id}", response_model=SkillRead)
def update_skill(skill_id: int, payload: SkillUpdate, db: Session = Depends(get_db)):
    skill = db.get(Skill, skill_id)
    if skill is None:
        raise _not_found("Skill")

    changes = payload.model_dump(exclude_unset=True)
    if "name" in changes:
        _check_skill_name_free(db, changes["name"], exclude_id=skill.id)

    for field, value in changes.items():
        setattr(skill, field, value)
    _commit(db, _skill_name_conflict())
    db.refresh(skill)
    return skill


@router.delete("/skills/{skill_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_skill(skill_id: int, db: Session = Depends(get_db)):
    skill = db.get(Skill, skill_id)
    if skill is None:
        raise _not_found("Skill")
    db.delete(skill)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --- profile ----------------------------------------------------------------


@router.get("/profile", response_model=ProfileRead)
def get_profile(db: Session = Depends(get_db)):
    profile = db.get(Profile, PROFILE_ID)
    if profile is None:
        raise _not_found("Profile")
    return profile


@router.put("/profile", response_model=ProfileRead)
def update_profile(payload: ProfileUpdate, db: Session = Depends(get_db)):
    # Fields left out keep their value (the body is ProfileUpdate, all optional).
    profile = db.get(Profile, PROFILE_ID)
    if profile is None:
        raise _not_found("Profile")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(profile, field, value)
    # Set explicitly: onupdate only fires when some column actually changed.
    profile.updated_at = func.now()
    db.commit()
    db.refresh(profile)
    return profile

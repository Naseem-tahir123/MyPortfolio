from app.core.seed import PROFILE_ID, SEED_PROFILE
from app.models.profile import Profile
from app.models.project import Project
from app.models.skill import Skill


def add_profile(db, **overrides) -> Profile:
    profile = Profile(id=PROFILE_ID, **{**SEED_PROFILE, **overrides})
    db.add(profile)
    db.commit()
    return profile


def add_project(db, title: str, status: str = "published", **overrides) -> Project:
    fields = {
        "slug": title.lower().replace(" ", "-"),
        "description": f"{title} summary.",
        "case_study": f"{title} case study.",
        "tech_stack": ["Python", "FastAPI"],
        "status": status,
        **overrides,
    }
    project = Project(title=title, **fields)
    db.add(project)
    db.commit()
    return project


def add_skill(db, name: str, category: str = "Backend", status: str = "published", **overrides) -> Skill:
    skill = Skill(name=name, category=category, status=status, **overrides)
    db.add(skill)
    db.commit()
    return skill


def seed_content(db) -> None:
    """Profile, two published projects, one draft, published and draft skills."""
    add_profile(db)
    add_project(db, "Arca AI", sort_order=0, is_featured=True,
                description="Internal HR chatbot with hybrid RAG.")
    add_project(db, "TBB Travel Assistant", sort_order=1)
    add_project(db, "Secret Draft Project", status="draft", sort_order=2,
                description="Unreleased work that must stay private.")
    add_skill(db, "Python", "Languages", sort_order=0, is_core_strength=True)
    add_skill(db, "FastAPI", "Backend", sort_order=1)
    add_skill(db, "pgvector", "Data", sort_order=2)
    add_skill(db, "Hidden Draft Skill", "Data", status="draft", sort_order=3)

from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.models.skill import Skill
from app.schemas.skill import SkillRead

# Public, read-only. Writes live under /admin/skills (app/api/admin.py).
router = APIRouter()


# GET PUBLISHED SKILLS (GET Method)
@router.get("/skills", response_model=List[SkillRead])
def get_all_skills(db: Session = Depends(get_db)):
    stmt = (
        select(Skill)
        .where(Skill.status == "published")
        .order_by(Skill.sort_order, Skill.id)
    )
    return db.scalars(stmt).all()

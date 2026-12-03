from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session
from typing import List

from app.api.deps import get_db, require_admin
from app.models.skill import Skill
from app.schemas.skill import SkillCreate, SkillRead

router = APIRouter()

# 1. CREATE SKILL (POST Method)
@router.post("/skills", response_model=SkillRead, dependencies=[Depends(require_admin)])
def create_skill(skill: SkillCreate, db: Session = Depends(get_db)):
    # Check if the skill already exists
    existing_skill = db.scalar(select(Skill).where(Skill.name == skill.name))
    if existing_skill:
        raise HTTPException(
            status_code=400,
            detail=f"Skill already exists"
        )

    # Convert Pydantic schema to SQLAlchemy model
    # .model_dump() converts the schema to a dictonary, (e.g., {"name":"Python","category":"Programming Language"})
    new_skill = Skill(**skill.model_dump())
    db.add(new_skill) # Add to the database session
    db.commit() # Save changes
    db.refresh(new_skill) # Fetch the latest data (with new ID) from the DB
    return new_skill


# 2. GET PUBLISHED SKILLS (GET Method)
@router.get("/skills", response_model=List[SkillRead])
def get_all_skills(db: Session = Depends(get_db)):
    stmt = (
        select(Skill)
        .where(Skill.status == "published")
        .order_by(Skill.sort_order, Skill.id)
    )
    return db.scalars(stmt).all()

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.core.seed import PROFILE_ID
from app.models.profile import Profile
from app.schemas.profile import ProfileRead

router = APIRouter()


# GET PROFILE (GET Method). The profile is a singleton row (id = 1).
@router.get("/profile", response_model=ProfileRead)
def get_profile(db: Session = Depends(get_db)):
    profile = db.get(Profile, PROFILE_ID)
    if profile is None:
        raise HTTPException(status_code=404, detail="Profile not found")
    return profile

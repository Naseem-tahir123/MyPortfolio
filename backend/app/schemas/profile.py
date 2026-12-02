from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict


class ProfileBase(BaseModel):
    name: str
    headline: str
    tagline: str
    about: str
    location: str
    email: str
    phone: Optional[str] = None
    linkedin_url: str
    github_url: str
    resume_url: Optional[str] = None
    available_for_work: bool = False


class ProfileUpdate(BaseModel):
    name: Optional[str] = None
    headline: Optional[str] = None
    tagline: Optional[str] = None
    about: Optional[str] = None
    location: Optional[str] = None
    email: Optional[str] = None
    phone: Optional[str] = None
    linkedin_url: Optional[str] = None
    github_url: Optional[str] = None
    resume_url: Optional[str] = None
    available_for_work: Optional[bool] = None


class ProfileRead(ProfileBase):
    id: int
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

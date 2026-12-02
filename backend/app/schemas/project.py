from datetime import datetime
from typing import List, Literal, Optional

from pydantic import BaseModel, ConfigDict

Status = Literal["draft", "published"]


class ProjectBase(BaseModel):
    title: str
    description: str
    case_study: str
    tech_stack: List[str]
    github_url: Optional[str] = None # Optional means this field can be null
    demo_video_url: Optional[str] = None
    live_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    is_featured: bool = False


class ProjectCreate(ProjectBase):
    # Optional: if omitted, the slug is generated from the title.
    slug: Optional[str] = None
    status: Status = "draft"
    sort_order: int = 0


class ProjectUpdate(BaseModel):
    # Every field optional: a PATCH-style update only sends what changes.
    title: Optional[str] = None
    description: Optional[str] = None
    case_study: Optional[str] = None
    tech_stack: Optional[List[str]] = None
    github_url: Optional[str] = None
    demo_video_url: Optional[str] = None
    live_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    is_featured: Optional[bool] = None
    slug: Optional[str] = None
    status: Optional[Status] = None
    sort_order: Optional[int] = None


class ProjectRead(ProjectBase):
    id: int
    slug: str
    status: Status
    sort_order: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

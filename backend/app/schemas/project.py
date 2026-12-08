from datetime import datetime
from typing import Annotated, List, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field

from app.schemas.common import HttpsUrl, PartialModel, SortOrder, Status, Text, WriteModel
from app.services.content import clean_tech_stack

# Raw list is bounded too, so a huge payload is rejected before cleaning.
TechStack = Annotated[List[str], Field(max_length=100), AfterValidator(clean_tech_stack)]
Slug = Text(120)


class ProjectBase(BaseModel):
    # Plain types: used for responses, where stored rows are returned as they are.
    title: str
    description: str
    case_study: str
    tech_stack: List[str]
    github_url: Optional[str] = None  # Optional means this field can be null
    demo_video_url: Optional[str] = None
    live_url: Optional[str] = None
    cover_image_url: Optional[str] = None
    is_featured: bool = False


class ProjectCreate(WriteModel):
    title: Text(100)
    description: Text(500)
    case_study: Text(50_000)
    tech_stack: TechStack = []
    github_url: HttpsUrl(250) = None
    demo_video_url: HttpsUrl(250) = None
    live_url: HttpsUrl(250) = None
    cover_image_url: HttpsUrl(500) = None
    is_featured: bool = False
    # Optional: if omitted, the slug is generated from the title.
    slug: Optional[Slug] = None
    status: Status = "draft"
    # Optional: if omitted, the project goes to the end of the list.
    sort_order: Optional[SortOrder] = None


class ProjectUpdate(PartialModel):
    # Every field optional: a PATCH-style update only sends what changes.
    NOT_NULL = frozenset(
        {"title", "description", "case_study", "tech_stack", "is_featured", "slug", "status", "sort_order"}
    )

    title: Optional[Text(100)] = None
    description: Optional[Text(500)] = None
    case_study: Optional[Text(50_000)] = None
    tech_stack: Optional[TechStack] = None
    github_url: HttpsUrl(250) = None
    demo_video_url: HttpsUrl(250) = None
    live_url: HttpsUrl(250) = None
    cover_image_url: HttpsUrl(500) = None
    is_featured: Optional[bool] = None
    slug: Optional[Slug] = None
    status: Optional[Status] = None
    sort_order: Optional[SortOrder] = None


class ProjectRead(ProjectBase):
    id: int
    slug: str
    status: Status
    sort_order: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

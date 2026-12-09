import re
from datetime import datetime
from typing import Annotated, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict

from app.schemas.common import HttpsUrl, PartialModel, Text

# Deliberately loose: one "@", a dot in the domain, no spaces.
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


def _check_email(value: str) -> str:
    if not _EMAIL_RE.match(value):
        raise ValueError("Enter a valid email address")
    return value


Email = Annotated[Text(254, min_length=3), AfterValidator(_check_email)]


def _empty_to_blank(value: Optional[str]) -> str:
    # linkedin_url / github_url columns are NOT NULL: "empty" is stored as "".
    return value or ""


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
    photo_url: Optional[str] = None
    available_for_work: bool = False


class ProfileUpdate(PartialModel):
    # Fields left out keep their current value.
    NOT_NULL = frozenset(
        {
            "name",
            "headline",
            "tagline",
            "about",
            "location",
            "email",
            "linkedin_url",
            "github_url",
            "available_for_work",
        }
    )

    name: Optional[Text(100)] = None
    headline: Optional[Text(200)] = None
    tagline: Optional[Text(1_000)] = None
    about: Optional[Text(20_000)] = None
    location: Optional[Text(100)] = None
    email: Optional[Email] = None
    phone: Optional[Annotated[Text(40, min_length=0), AfterValidator(lambda v: v or None)]] = None
    linkedin_url: Annotated[HttpsUrl(250), AfterValidator(_empty_to_blank)] = None
    github_url: Annotated[HttpsUrl(250), AfterValidator(_empty_to_blank)] = None
    resume_url: HttpsUrl(500) = None
    photo_url: HttpsUrl(500) = None
    available_for_work: Optional[bool] = None


class ProfileRead(ProfileBase):
    id: int
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)

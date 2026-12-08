"""Shared field types and helpers for request schemas."""

from typing import Annotated, ClassVar, Literal, Optional

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.services.content import validate_https_url

Status = Literal["draft", "published"]


def Text(max_length: int, min_length: int = 1):
    """A stripped string with length limits (limits match the DB columns)."""
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


def HttpsUrl(max_length: int):
    """https:// URL or empty (stored as None). Other schemes are rejected."""
    return Annotated[Optional[Annotated[str, Field(max_length=max_length)]], AfterValidator(validate_https_url)]


SortOrder = Annotated[int, Field(ge=0, le=1_000_000)]


class WriteModel(BaseModel):
    """Base for request bodies: unknown fields are a 422, not silently dropped."""

    model_config = ConfigDict(extra="forbid")


class PartialModel(WriteModel):
    """Base for PATCH-style bodies: every field optional.

    A field may be left out, but a column that cannot be NULL may not be sent
    as null. Subclasses list those in NOT_NULL.
    """

    NOT_NULL: ClassVar[frozenset[str]] = frozenset()

    @model_validator(mode="after")
    def _reject_null_for_required_columns(self):
        nulls = sorted(f for f in self.model_fields_set & self.NOT_NULL if getattr(self, f) is None)
        if nulls:
            raise ValueError(f"These fields cannot be null: {', '.join(nulls)}")
        return self

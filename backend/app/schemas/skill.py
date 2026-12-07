from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict

from app.schemas.common import PartialModel, SortOrder, Status, Text, WriteModel


# 1. Base Schema (Common fields, used for responses)
class SkillBase(BaseModel):
    name: str
    category: str
    is_core_strength: bool = False


# 2. Create Schema (For receiving data from the admin)
class SkillCreate(WriteModel):
    name: Text(50)
    category: Text(50)
    is_core_strength: bool = False
    status: Status = "draft"
    # Optional: if omitted, the skill goes to the end of the list.
    sort_order: Optional[SortOrder] = None


# 2b. Update Schema (every field optional)
class SkillUpdate(PartialModel):
    NOT_NULL = frozenset({"name", "category", "is_core_strength", "status", "sort_order"})

    name: Optional[Text(50)] = None
    category: Optional[Text(50)] = None
    is_core_strength: Optional[bool] = None
    status: Optional[Status] = None
    sort_order: Optional[SortOrder] = None


# 3. Read Schema (For sending data back to the user)
class SkillRead(SkillBase):
    id: int
    status: Status
    sort_order: int
    created_at: datetime
    updated_at: datetime
    # This line tells Pydantic that if the data comes in the form of a SQLAlchemy Model (Object),
    # It should automatically convert it to JSON.
    model_config = ConfigDict(from_attributes=True)

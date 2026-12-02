from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict

from app.schemas.project import Status

# 1. Base Schema (Common fields)
class SkillBase(BaseModel):
    name: str
    category: str
    is_core_strength: bool = False

# 2. Create Schema (For receiving data from the user)
class SkillCreate(SkillBase):
    status: Status = "draft"
    sort_order: int = 0

# 2b. Update Schema (every field optional)
class SkillUpdate(BaseModel):
    name: Optional[str] = None
    category: Optional[str] = None
    is_core_strength: Optional[bool] = None
    status: Optional[Status] = None
    sort_order: Optional[int] = None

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

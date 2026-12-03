from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=1024)


class AdminRead(BaseModel):
    id: int
    email: str
    # Same value as the csrf_token cookie. Returned in the body too, because a
    # frontend on another origin cannot read the API's cookies; it must send
    # this back in the X-CSRF-Token header on writes.
    csrf_token: str

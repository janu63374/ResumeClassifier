
from pydantic import BaseModel, EmailStr, Field, ConfigDict


class WorkspaceCreate(BaseModel):
    workspace_name: str = Field(min_length=2, max_length=150)
    company_name: str = Field(min_length=2, max_length=200)


class RecruiterRegister(BaseModel):
    full_name: str = Field(min_length=2, max_length=150)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    workspace: WorkspaceCreate


class RecruiterLogin(BaseModel):
    workspace_id: int = Field(gt=0)
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class RecruiterResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workspace_id: int
    full_name: str
    email: EmailStr
    role: str
    is_active: bool


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    recruiter: RecruiterResponse

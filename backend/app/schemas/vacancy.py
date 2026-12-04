
from pydantic import BaseModel, Field, ConfigDict
from datetime import datetime


class VacancyCreate(BaseModel):
    job_title: str = Field(min_length=2, max_length=200)
    job_description: str = Field(min_length=10)
    required_skills: str
    minimum_experience: int = Field(ge=0)
    employment_type: str = Field(min_length=2, max_length=100)
    location: str = Field(min_length=2, max_length=200)


class VacancyResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    workspace_id: int
    created_by: int
    job_title: str
    job_description: str
    required_skills: str
    minimum_experience: int
    employment_type: str
    location: str
    status: str
    created_at: datetime
    updated_at: datetime

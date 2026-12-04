
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.database.models import Vacancy
from backend.app.security import get_current_recruiter
from backend.app.schemas.vacancy import VacancyCreate, VacancyResponse

router = APIRouter(
    prefix="/api/vacancies",
    tags=["Vacancy Management"]
)


@router.post("/", response_model=VacancyResponse, status_code=201)
def create_vacancy(
    vacancy_data: VacancyCreate,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    vacancy = Vacancy(
        workspace_id=recruiter.workspace_id,
        created_by=recruiter.id,
        job_title=vacancy_data.job_title,
        job_description=vacancy_data.job_description,
        required_skills=vacancy_data.required_skills,
        minimum_experience=vacancy_data.minimum_experience,
        employment_type=vacancy_data.employment_type,
        location=vacancy_data.location,
        status="active"
    )

    db.add(vacancy)
    db.commit()
    db.refresh(vacancy)

    return vacancy


@router.get("/", response_model=list[VacancyResponse])
def get_vacancies(
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    vacancies = db.query(Vacancy).filter(
        Vacancy.workspace_id == recruiter.workspace_id
    ).order_by(Vacancy.created_at.desc()).all()

    return vacancies

@router.put("/{vacancy_id}", response_model=VacancyResponse)
def update_vacancy(
    vacancy_id: int,
    vacancy_data: VacancyCreate,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    vacancy = db.query(Vacancy).filter(
        Vacancy.id == vacancy_id,
        Vacancy.workspace_id == recruiter.workspace_id
    ).first()

    if not vacancy:
        raise HTTPException(
            status_code=404,
            detail="Vacancy not found"
        )

    vacancy.job_title = vacancy_data.job_title
    vacancy.job_description = vacancy_data.job_description
    vacancy.required_skills = vacancy_data.required_skills
    vacancy.minimum_experience = vacancy_data.minimum_experience
    vacancy.employment_type = vacancy_data.employment_type
    vacancy.location = vacancy_data.location

    db.commit()
    db.refresh(vacancy)

    return vacancy

@router.delete("/{vacancy_id}")
def delete_vacancy(
    vacancy_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    vacancy = db.query(Vacancy).filter(
        Vacancy.id == vacancy_id,
        Vacancy.workspace_id == recruiter.workspace_id
    ).first()

    if not vacancy:
        raise HTTPException(
            status_code=404,
            detail="Vacancy not found"
        )

    db.delete(vacancy)
    db.commit()

    return {
        "message": "Vacancy deleted successfully",
        "vacancy_id": vacancy_id
    }
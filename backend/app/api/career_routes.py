import json
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import APIRouter, Depends, File, Form, HTTPException, Request, UploadFile
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.database.models import (
    Workspace,
    Vacancy,
    Candidate,
    Application,
    AuditLog
)
from backend.app.services.document_parser import extract_resume_text
from backend.app.services.candidate_extractor import extract_total_experience

router = APIRouter(
    prefix="/api/public/careers",
    tags=["Public Career Applications"]
)

PROJECT_ROOT = Path(__file__).resolve().parents[3]
UPLOAD_DIR = PROJECT_ROOT / "data" / "uploads"

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
MAX_FILE_SIZE = 10 * 1024 * 1024


@router.get("/{workspace_id}/vacancies")
def get_public_vacancies(
    workspace_id: int,
    db: Session = Depends(get_db)
):
    workspace = db.query(Workspace).filter(
        Workspace.id == workspace_id
    ).first()

    if not workspace:
        raise HTTPException(
            status_code=404,
            detail="Company career page not found."
        )

    vacancies = db.query(Vacancy).filter(
        Vacancy.workspace_id == workspace_id,
        Vacancy.status == "active"
    ).order_by(Vacancy.created_at.desc()).all()

    return {
        "company": workspace.company_name,
        "workspace_id": workspace_id,
        "vacancies": [
            {
                "id": vacancy.id,
                "job_title": vacancy.job_title,
                "job_description": vacancy.job_description,
                "required_skills": vacancy.required_skills,
                "minimum_experience": vacancy.minimum_experience,
                "employment_type": vacancy.employment_type,
                "location": vacancy.location
            }
            for vacancy in vacancies
        ]
    }


@router.post("/{workspace_id}/apply")
async def submit_public_application(
    workspace_id: int,
    request: Request,
    vacancy_id: int = Form(...),
    full_name: str = Form(...),
    email: str = Form(...),
    phone: str | None = Form(default=None),
    location: str | None = Form(default=None),
    current_job_title: str | None = Form(default=None),
    total_experience: float | None = Form(default=None),
    skills: str | None = Form(default=None),
    resume: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    full_name = full_name.strip()
    email = email.strip().lower()

    if not full_name or not email:
        raise HTTPException(
            status_code=400,
            detail="Candidate name and email are required."
        )

    if total_experience is not None and total_experience < 0:
        raise HTTPException(
            status_code=400,
            detail="Experience cannot be negative."
        )

    workspace = db.query(Workspace).filter(
        Workspace.id == workspace_id
    ).first()

    if not workspace:
        raise HTTPException(
            status_code=404,
            detail="Company career page not found."
        )

    vacancy = db.query(Vacancy).filter(
        Vacancy.id == vacancy_id,
        Vacancy.workspace_id == workspace_id,
        Vacancy.status == "active"
    ).first()

    if not vacancy:
        raise HTTPException(
            status_code=404,
            detail="This vacancy is unavailable."
        )

    original_name = Path(resume.filename or "").name
    extension = Path(original_name).suffix.lower()

    if extension not in ALLOWED_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail="Only PDF and DOCX resumes are allowed."
        )

    content = await resume.read(MAX_FILE_SIZE + 1)

    if not content:
        raise HTTPException(
            status_code=400,
            detail="The uploaded resume is empty."
        )

    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="Resume size must not exceed 10 MB."
        )

    workspace_upload_dir = UPLOAD_DIR / f"workspace_{workspace_id}"
    workspace_upload_dir.mkdir(parents=True, exist_ok=True)

    stored_name = f"{uuid4().hex}{extension}"
    file_path = workspace_upload_dir / stored_name

    relative_resume_path = str(
        Path(f"workspace_{workspace_id}") / stored_name
    )

    candidate_experience = total_experience

    try:
        file_path.write_bytes(content)

        try:
            extracted_data = extract_resume_text(str(file_path))

            if candidate_experience is None:
                candidate_experience = extract_total_experience(
                    extracted_data.get("text","")
                )

        except Exception:
            pass

        candidate = db.query(Candidate).filter(
            Candidate.workspace_id == workspace_id,
            Candidate.email == email
        ).first()

        if candidate:
            candidate.full_name = full_name
            candidate.phone = phone
            candidate.location = location
            candidate.current_job_title = current_job_title

            if candidate_experience is not None:
                candidate.total_experience = candidate_experience
            candidate.skills = skills
            candidate.resume_path = relative_resume_path
        else:
            candidate = Candidate(
                workspace_id=workspace_id,
                full_name=full_name,
                email=email,
                phone=phone,
                location=location,
                current_job_title=current_job_title,
                total_experience=candidate_experience,
                skills=skills,
                resume_path=relative_resume_path
            )
            db.add(candidate)
            db.flush()

        application = Application(
            workspace_id=workspace_id,
            candidate_id=candidate.id,
            vacancy_id=vacancy.id,
            source="company_career",
            status="received",
            resume_path=relative_resume_path,
            applied_at=datetime.now(timezone.utc)
        )

        db.add(application)
        db.flush()

        audit_log = AuditLog(
            workspace_id=workspace_id,
            user_id=None,
            action="application_received",
            entity_type="application",
            entity_id=application.id,
            details=json.dumps({
                "candidate_id": candidate.id,
                "vacancy_id": vacancy.id,
                "source": "company_career"
            }),
            ip_address=request.client.host if request.client else None
        )

        db.add(audit_log)
        db.commit()
        db.refresh(application)

        return {
            "message": "Your application has been submitted successfully.",
            "application_id": application.id,
            "job_title": vacancy.job_title,
            "source": "company_career",
            "status": application.status,
            "applied_at": application.applied_at
        }

    except Exception:
        db.rollback()

        if file_path.exists():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail="Unable to submit your application. Please try again."
        )

    finally:
        await resume.close()

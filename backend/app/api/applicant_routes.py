import hashlib
import re
from difflib import SequenceMatcher
from datetime import datetime, timezone
import json
from pathlib import Path
from uuid import uuid4

from fastapi import (
    APIRouter,
    Body,
    Depends,
    File,
    Form,
    HTTPException,
    Request,
    UploadFile
)
from sqlalchemy import or_
from sqlalchemy.orm import Session
from backend.app.database.connection import get_db
from backend.app.database.models import (
    Application,
    Candidate,
    Vacancy,
    AuditLog,
    DuplicateReview
)
from backend.app.security import get_current_recruiter
from backend.app.services.document_parser import extract_resume_text
from backend.app.services.job_matcher import match_resume_to_job
from backend.app.services.candidate_scorer import score_candidate
from fastapi.responses import FileResponse
from backend.app.services.candidate_extractor import extract_total_experience
from backend.app.services.skill_extractor import extract_skills

router = APIRouter(
    prefix="/api/applicants",
    tags=["Applicant Inbox"]
)

PROJECT_ROOT = Path(__file__).resolve().parents[3]
UPLOAD_DIR = PROJECT_ROOT / "data" / "uploads"

ALLOWED_EXTENSIONS = {".pdf", ".docx"}
MAX_FILE_SIZE = 10 * 1024 * 1024

def normalize_text(value: str | None) -> str:
    if not value:
        return ""
    return re.sub(r"\s+", " ", value.strip().lower())


def calculate_resume_hash(file_path: Path) -> str | None:
    if not file_path.exists() or not file_path.is_file():
        return None

    sha256 = hashlib.sha256()

    try:
        with file_path.open("rb") as file:
            for chunk in iter(lambda: file.read(4096), b""):
                sha256.update(chunk)
        return sha256.hexdigest()
    except OSError:
        return None


def compare_candidates(candidate, existing_candidate):
    reasons = []
    score = 0.0

    candidate_email = normalize_text(candidate.email)
    existing_email = normalize_text(existing_candidate.email)

    candidate_phone = re.sub(r"\D", "", candidate.phone or "")
    existing_phone = re.sub(r"\D", "", existing_candidate.phone or "")

    candidate_name = normalize_text(candidate.full_name)
    existing_name = normalize_text(existing_candidate.full_name)

    if candidate_email and candidate_email == existing_email:
        score = max(score, 1.0)
        reasons.append("Exact email match")

    if (
        candidate_phone
        and existing_phone
        and candidate_phone == existing_phone
    ):
        score = max(score, 1.0)
        reasons.append("Exact phone match")

    if candidate_name and existing_name:
        name_similarity = SequenceMatcher(
            None,
            candidate_name,
            existing_name
        ).ratio()

        if name_similarity >= 0.85:
            score = max(score, name_similarity)
            reasons.append(
                f"Similar candidate names ({name_similarity:.0%})"
            )

    candidate_resume = None
    existing_resume = None

    if candidate.workspace_id == existing_candidate.workspace_id:
        workspace_dir = (
            UPLOAD_DIR / f"workspace_{candidate.workspace_id}"
        ).resolve()

        def get_safe_resume_path(resume_path):
            if not resume_path:
                return None

            resume_file = (UPLOAD_DIR / resume_path).resolve()

            try:
                resume_file.relative_to(workspace_dir)
            except ValueError:
                return None

            return resume_file if resume_file.is_file() else None

        candidate_resume = get_safe_resume_path(candidate.resume_path)
        existing_resume = get_safe_resume_path(existing_candidate.resume_path)

    if candidate_resume and existing_resume:
        candidate_hash = calculate_resume_hash(candidate_resume)
        existing_hash = calculate_resume_hash(existing_resume)

        if (
            candidate_hash
            and existing_hash
            and candidate_hash == existing_hash
        ):
            score = max(score, 1.0)
            reasons.append("Identical resume file (SHA-256)")

    return {
        "similarity_score": round(score, 4),
        "match_reasons": reasons
    }

ALLOWED_SOURCES = {
    "manual",
    "linkedin",
    "naukri",
    "indeed",
    "company_career",
    "email"
}


@router.post("/")
async def create_application(
    request: Request,
    vacancy_id: int = Form(...),
    full_name: str = Form(...),
    email: str | None = Form(default=None),
    phone: str | None = Form(default=None),
    location: str | None = Form(default=None),
    current_job_title: str | None = Form(default=None),
    total_experience: float | None = Form(default=None),
    skills: str | None = Form(default=None),
    source: str = Form(default="manual"),
    source_url: str | None = Form(default=None),
    external_application_id: str | None = Form(default=None),
    resume: UploadFile = File(...),
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    workspace_id = recruiter.workspace_id

    full_name = full_name.strip()
    email = email.strip().lower() if email and email.strip() else None
    source = source.strip().lower()

    if not full_name:
        raise HTTPException(
            status_code=400,
            detail="Candidate name is required."
        )

    if source not in ALLOWED_SOURCES:
        raise HTTPException(
            status_code=400,
            detail="Unsupported application source."
        )

    if total_experience is not None and total_experience < 0:
        raise HTTPException(
            status_code=400,
            detail="Experience cannot be negative."
        )

    vacancy = db.query(Vacancy).filter(
        Vacancy.id == vacancy_id,
        Vacancy.workspace_id == workspace_id
    ).first()

    if not vacancy:
        raise HTTPException(
            status_code=404,
            detail="Vacancy not found in your workspace."
        )

    if external_application_id:
        existing_application = db.query(Application).filter(
            Application.workspace_id == workspace_id,
            Application.source == source,
            Application.external_application_id == external_application_id
        ).first()

        if existing_application:
            raise HTTPException(
                status_code=409,
                detail="This external application has already been received."
            )

    stored_name = None
    file_path = None
    extraction_status = "not_provided"
    extracted_character_count = 0
    candidate_experience = total_experience
    skills = skills.strip() if skills and skills.strip() else None

    if resume and resume.filename:
        original_name = Path(resume.filename).name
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

        try:
            file_path.write_bytes(content)

            extracted_data = extract_resume_text(str(file_path))
            resume_text = extracted_data.get("text", "")

            # Extract total experience if not manually provided.
            if candidate_experience is None:
                candidate_experience = extract_total_experience(
                    resume_text
                )

            # Automatically extract skills from the uploaded resume
            # only when the recruiter has not manually supplied skills.
            if not skills and resume_text:
                extracted_skill_items = extract_skills(resume_text)

                extracted_skill_names = []
                seen_skills = set()

                for item in extracted_skill_items or []:
                    if isinstance(item, dict):
                        skill_name = item.get("skill")
                    elif isinstance(item, str):
                        skill_name = item
                    else:
                        continue

                    if not skill_name:
                        continue

                    skill_name = skill_name.strip()

                    if skill_name and skill_name.lower() not in seen_skills:
                        extracted_skill_names.append(skill_name)
                        seen_skills.add(skill_name.lower())

                if extracted_skill_names:
                    skills = ", ".join(extracted_skill_names)

            extracted_character_count = extracted_data.get(
                "character_count", 0
            )
            extraction_status = "success"

        except Exception:
            extraction_status = "failed"

    relative_resume_path = (
        str(Path(f"workspace_{workspace_id}") / stored_name)
        if stored_name else None
    )

    try:
        candidate = None

        if email:
            candidate = db.query(Candidate).filter(
                Candidate.workspace_id == workspace_id,
                Candidate.email == email
            ).first()

        if candidate:
            candidate.full_name = full_name
            if phone:
                candidate.phone = phone
            if location:
                candidate.location = location
            if current_job_title:
                candidate.current_job_title = current_job_title
            if candidate_experience is not None:
                candidate.total_experience = candidate_experience
            if skills:
                candidate.skills = skills
            if relative_resume_path:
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
            source=source,
            external_application_id=external_application_id,
            source_url=source_url,
            status="received",
            resume_path=relative_resume_path
        )

        db.add(application)
        db.flush()

        audit_log = AuditLog(
            workspace_id=workspace_id,
            user_id=recruiter.id,
            action="application_received",
            entity_type="application",
            entity_id=application.id,
            details=json.dumps({
                "candidate_id": candidate.id,
                "vacancy_id": vacancy.id,
                "source": source
            }),
            ip_address=request.client.host if request.client else None
        )

        db.add(audit_log)
        db.commit()
        db.refresh(application)

        return {
            "message": "Application received successfully.",
            "application_id": application.id,
            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "vacancy_id": vacancy.id,
            "job_title": vacancy.job_title,
            "source": source,
            "status": application.status,
            "resume_path": relative_resume_path,
            "extraction_status": extraction_status,
            "extracted_character_count": extracted_character_count
        }

    except Exception:
        db.rollback()

        if file_path and file_path.exists():
            file_path.unlink()

        raise HTTPException(
            status_code=500,
            detail="Unable to save the application."
        )

    finally:
        if resume:
            await resume.close()


@router.get("/")
def get_applicant_inbox(
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    applications = (
        db.query(Application, Candidate, Vacancy)
        .join(
            Candidate,
            Application.candidate_id == Candidate.id
        )
        .join(
            Vacancy,
            Application.vacancy_id == Vacancy.id
        )
        .filter(
            Application.workspace_id == recruiter.workspace_id,
            Candidate.workspace_id == recruiter.workspace_id,
            Vacancy.workspace_id == recruiter.workspace_id
        )
        .order_by(Application.received_at.desc())
        .all()
    )

    applicant_list = []

    for application, candidate, vacancy in applications:
        applicant_list.append({
            "application_id": application.id,
            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "email": candidate.email,
            "phone": candidate.phone,
            "location": candidate.location,
            "current_job_title": candidate.current_job_title,
            "experience": candidate.total_experience,
            "skills": candidate.skills,
            "vacancy_id": vacancy.id,
            "job_title": vacancy.job_title,
            "source": application.source,
            "status": application.status,
            "applied_at": application.applied_at,
            "received_at": application.received_at,
            "resume_path": application.resume_path
        })

    return applicant_list

@router.post("/{candidate_id}/check-duplicates")
def check_candidate_duplicates(
    candidate_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    workspace_id = recruiter.workspace_id

    candidate = db.query(Candidate).filter(
        Candidate.id == candidate_id,
        Candidate.workspace_id == workspace_id
    ).first()

    if not candidate:
        raise HTTPException(
            status_code=404,
            detail="Candidate not found in your workspace."
        )

    existing_candidates = db.query(Candidate).filter(
        Candidate.workspace_id == workspace_id,
        Candidate.id != candidate_id
    ).all()

    detected_duplicates = []

    try:
        for existing_candidate in existing_candidates:
            comparison = compare_candidates(
                candidate,
                existing_candidate
            )

            score = comparison["similarity_score"]
            reasons = comparison["match_reasons"]

            if score < 0.85 or not reasons:
                continue

            first_id = min(candidate.id, existing_candidate.id)
            second_id = max(candidate.id, existing_candidate.id)

            review = db.query(DuplicateReview).filter(
                DuplicateReview.workspace_id == workspace_id,
                DuplicateReview.candidate_id == first_id,
                DuplicateReview.possible_duplicate_id == second_id
            ).first()

            if not review:
                review = DuplicateReview(
                    workspace_id=workspace_id,
                    candidate_id=first_id,
                    possible_duplicate_id=second_id,
                    similarity_score=score,
                    match_reasons=json.dumps(reasons),
                    review_status="pending"
                )
                db.add(review)
            elif review.review_status == "pending":
                review.similarity_score = score
                review.match_reasons = json.dumps(reasons)

            detected_duplicates.append({
                "candidate_id": existing_candidate.id,
                "candidate_name": existing_candidate.full_name,
                "similarity_score": score,
                "match_reasons": reasons
            })

        db.commit()

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to complete duplicate detection."
        )

    return {
        "candidate_id": candidate.id,
        "candidate_name": candidate.full_name,
        "duplicates_found": len(detected_duplicates),
        "possible_duplicates": detected_duplicates
    }

@router.get("/duplicate-reviews")
def get_duplicate_reviews(
    review_status: str = "pending",
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    if review_status not in {
        "pending",
        "confirmed_duplicate",
        "not_duplicate",
        "all"
    }:
        raise HTTPException(
            status_code=400,
            detail="Invalid review status."
        )

    query = db.query(DuplicateReview).filter(
        DuplicateReview.workspace_id == recruiter.workspace_id
    )

    if review_status != "all":
        query = query.filter(
            DuplicateReview.review_status == review_status
        )

    reviews = query.order_by(
        DuplicateReview.created_at.desc()
    ).all()

    results = []

    for review in reviews:
        candidate = db.query(Candidate).filter(
            Candidate.id == review.candidate_id,
            Candidate.workspace_id == recruiter.workspace_id
        ).first()

        possible_duplicate = db.query(Candidate).filter(
            Candidate.id == review.possible_duplicate_id,
            Candidate.workspace_id == recruiter.workspace_id
        ).first()

        if not candidate or not possible_duplicate:
            continue

        try:
            reasons = json.loads(review.match_reasons or "[]")
        except (json.JSONDecodeError, TypeError):
            reasons = []

        results.append({
            "review_id": review.id,
            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "candidate_email": candidate.email,
            "possible_duplicate_id": possible_duplicate.id,
            "possible_duplicate_name": possible_duplicate.full_name,
            "possible_duplicate_email": possible_duplicate.email,
            "similarity_score": review.similarity_score,
            "match_reasons": reasons,
            "review_status": review.review_status,
            "reviewed_by": review.reviewed_by,
            "reviewed_at": review.reviewed_at,
            "created_at": review.created_at
        })

    return results

@router.put("/duplicate-reviews/{review_id}")
def update_duplicate_review(
    review_id: int,
    decision: str = Body(..., embed=True),
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    allowed_decisions = {
        "confirmed_duplicate",
        "not_duplicate"
    }

    if decision not in allowed_decisions:
        raise HTTPException(
            status_code=400,
            detail="Decision must be confirmed_duplicate or not_duplicate."
        )

    review = db.query(DuplicateReview).filter(
        DuplicateReview.id == review_id,
        DuplicateReview.workspace_id == recruiter.workspace_id
    ).first()

    if not review:
        raise HTTPException(
            status_code=404,
            detail="Duplicate review not found."
        )

    review.review_status = decision
    review.reviewed_by = recruiter.id
    review.reviewed_at = datetime.now(timezone.utc)

    try:
        db.commit()
        db.refresh(review)
    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update duplicate review."
        )

    return {
        "message": "Duplicate review updated successfully.",
        "review_id": review.id,
        "review_status": review.review_status,
        "reviewed_by": review.reviewed_by,
        "reviewed_at": review.reviewed_at
    }

@router.get("/{application_id}/resume")
def download_application_resume(
    application_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    application = db.query(Application).filter(
        Application.id == application_id,
        Application.workspace_id == recruiter.workspace_id
    ).first()

    if not application or not application.resume_path:
        raise HTTPException(
            status_code=404,
            detail="Resume not found for this application."
        )

    workspace_dir = (
        UPLOAD_DIR / f"workspace_{recruiter.workspace_id}"
    ).resolve()

    resume_file = (
        UPLOAD_DIR / application.resume_path
    ).resolve()

    try:
        resume_file.relative_to(workspace_dir)
    except ValueError:
        raise HTTPException(
            status_code=403,
            detail="Access to this resume is not allowed."
        )

    if not resume_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Resume file does not exist."
        )

    return FileResponse(
        path=str(resume_file),
        filename=resume_file.name,
        media_type="application/octet-stream"
    )



def _load_workspace_resume_for_phase3(
    application_id: int,
    db: Session,
    recruiter
):
    application = db.query(Application).filter(
        Application.id == application_id,
        Application.workspace_id == recruiter.workspace_id
    ).first()

    if not application or not application.resume_path:
        raise HTTPException(
            status_code=404,
            detail="Application or resume not found."
        )

    workspace_dir = (
        UPLOAD_DIR / f"workspace_{recruiter.workspace_id}"
    ).resolve()

    resume_file = (UPLOAD_DIR / application.resume_path).resolve()

    try:
        resume_file.relative_to(workspace_dir)
    except ValueError:
        raise HTTPException(
            status_code=403,
            detail="Resume is outside the recruiter's workspace."
        )

    if not resume_file.exists() or not resume_file.is_file():
        raise HTTPException(
            status_code=404,
            detail="Resume file not found."
        )

    resume_data = extract_resume_text(str(resume_file))
    resume_text = resume_data.get("text", "")

    if not resume_text.strip():
        raise HTTPException(
            status_code=400,
            detail="No readable text was extracted from this resume."
        )

    return resume_file.name, resume_text


@router.post("/{application_id}/skill-graph")
def applicant_skill_graph(
    application_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    from backend.app.services.skill_graph import generate_skill_graph

    try:
        filename, resume_text = _load_workspace_resume_for_phase3(
            application_id, db, recruiter
        )
        result = generate_skill_graph(resume_text)
        return {
            "application_id": application_id,
            "filename": filename,
            "skill_graph": result
        }
    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Skill graph generation failed: {str(error)}"
        )


@router.post("/{application_id}/career-timeline")
def applicant_career_timeline(
    application_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    from backend.app.services.career_timeline import extract_career_timeline

    try:
        filename, resume_text = _load_workspace_resume_for_phase3(
            application_id, db, recruiter
        )
        result = extract_career_timeline(resume_text)
        return {
            "application_id": application_id,
            "filename": filename,
            "career_timeline": result
        }
    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Career timeline analysis failed: {str(error)}"
        )


@router.post("/{application_id}/recommend-roles")
def applicant_recommended_roles(
    application_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    from backend.app.services.role_recommender import recommend_job_roles

    try:
        filename, resume_text = _load_workspace_resume_for_phase3(
            application_id, db, recruiter
        )
        result = recommend_job_roles(resume_text)
        return {
            "application_id": application_id,
            "filename": filename,
            "role_recommendations": result
        }
    except HTTPException:
        raise
    except ValueError as error:
        raise HTTPException(status_code=400, detail=str(error))
    except Exception as error:
        raise HTTPException(
            status_code=500,
            detail=f"Job-role recommendation failed: {str(error)}"
        )


@router.get("/intelligent-filter/{vacancy_id}")
def intelligent_filter_applicants(
    vacancy_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    workspace_id = recruiter.workspace_id

    vacancy = db.query(Vacancy).filter(
        Vacancy.id == vacancy_id,
        Vacancy.workspace_id == workspace_id,
        Vacancy.status == "active"
    ).first()

    if not vacancy:
        raise HTTPException(status_code=404, detail="Active vacancy not found.")

    applications = (
        db.query(Application, Candidate)
        .join(Candidate, Application.candidate_id == Candidate.id)
        .filter(
            Application.vacancy_id == vacancy_id,
            Application.workspace_id == workspace_id
        )
        .all()
    )

    results = []
    workspace_upload_dir = (UPLOAD_DIR / f"workspace_{workspace_id}").resolve()

    for application, candidate in applications:
        result = {
            "application_id": application.id,
            "candidate_id": candidate.id,
            "candidate_name": candidate.full_name,
            "email": candidate.email,
            "application_status": application.status,
            "experience": candidate.total_experience,
            "minimum_experience": vacancy.minimum_experience,
            "candidate_score": None,
            "matched_skills": [],
            "missing_skills": [],
            "experience_eligible": None,
            "recommendation": "Review Required",
            "reason": ""
        }

        if candidate.total_experience is not None:
            result["experience_eligible"] = (
                candidate.total_experience >= vacancy.minimum_experience
            )

        resume_path = application.resume_path or candidate.resume_path

        if not resume_path:
            result["reason"] = "Resume is not available."
            results.append(result)
            continue

        try:
            full_path = (UPLOAD_DIR / resume_path).resolve()

            if not full_path.is_relative_to(workspace_upload_dir):
                result["reason"] = "Invalid resume file path."
                results.append(result)
                continue

            resume_data = extract_resume_text(str(full_path))
            match_result = match_resume_to_job(
                resume_data["text"],
                vacancy.required_skills or ""
            )
            score_result = score_candidate(match_result)

            result["candidate_score"] = score_result["candidate_score"]
            result["matched_skills"] = score_result["matching_skills"]
            result["missing_skills"] = score_result["missing_skills"]
            result["score_breakdown"] = score_result["score_breakdown"]
            result["scoring_explanation"] = score_result["explanation"]

            if score_result["score_status"] != "Scored":
                result["reason"] = "Required skills could not be identified."
            elif result["experience_eligible"] is False:
                result["recommendation"] = "Does Not Meet Experience Requirement"
                result["reason"] = "Candidate experience is below the vacancy requirement."
            elif result["experience_eligible"] is None:
                result["reason"] = "Experience information is unavailable; manual review is needed."
            elif result["candidate_score"] >= 70:
                result["recommendation"] = "Recommended for Shortlist"
                result["reason"] = "Candidate meets the experience requirement and has at least 70% required-skill coverage."
            else:
                result["reason"] = "Required-skill coverage is below 70%; recruiter review is recommended."

        except Exception as exc:
            result["reason"] = f"Resume could not be evaluated: {str(exc)[:150]}"

        results.append(result)

    results.sort(
        key=lambda item: item["candidate_score"]
        if item["candidate_score"] is not None else -1,
        reverse=True
    )

    return {
        "vacancy_id": vacancy.id,
        "job_title": vacancy.job_title,
        "minimum_experience": vacancy.minimum_experience,
        "total_applications": len(results),
        "applicants": results,
        "note": "These are AI-assisted recommendations. The recruiter makes the final selection."
    }


@router.put("/{application_id}/status")
def update_application_status(
    application_id: int,
    request: Request,
    status: str = Body(..., embed=True),
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    allowed_statuses = {
        "received",
        "shortlisted",
        "interview",
        "rejected",
        "hired"
    }

    new_status = status.strip().lower()

    if new_status not in allowed_statuses:
        raise HTTPException(
            status_code=400,
            detail=(
                "Invalid status. Allowed statuses: "
                "received, shortlisted, interview, rejected, hired"
            )
        )

    application = db.query(Application).filter(
        Application.id == application_id,
        Application.workspace_id == recruiter.workspace_id
    ).first()

    if not application:
        raise HTTPException(
            status_code=404,
            detail="Application not found"
        )

    old_status = application.status

    if old_status == new_status:
        return {
            "message": "Application already has this status",
            "application_id": application.id,
            "status": application.status
        }

    try:
        application.status = new_status

        audit = AuditLog(
            workspace_id=recruiter.workspace_id,
            user_id=recruiter.id,
            action="application_status_updated",
            entity_type="application",
            entity_id=application.id,
            details=json.dumps({
                "candidate_id": application.candidate_id,
                "old_status": old_status,
                "new_status": new_status
            }),
            ip_address=(
                request.client.host if request.client else None
            )
        )

        db.add(audit)
        db.commit()
        db.refresh(application)

    except Exception:
        db.rollback()
        raise

    return {
        "message": "Application status updated successfully",
        "application_id": application.id,
        "previous_status": old_status,
        "status": application.status
    }

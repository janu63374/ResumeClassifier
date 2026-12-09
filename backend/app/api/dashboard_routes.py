
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from sqlalchemy import func, select

from backend.app.database.connection import get_db
from backend.app.database.models import (
    Application,
    Candidate,
    Vacancy,
    ScreeningResult,
    AuditLog
)
from backend.app.security import get_current_recruiter

router = APIRouter(
    prefix="/api/dashboard",
    tags=["Dashboard"]
)


@router.get("/stats")
def get_dashboard_stats(
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    workspace_id = recruiter.workspace_id

    total_applications = db.query(Application).filter(
        Application.workspace_id == workspace_id
    ).count()

    active_vacancies = db.query(Vacancy).filter(
        Vacancy.workspace_id == workspace_id,
        func.lower(Vacancy.status) == "active"
    ).count()

    shortlisted_candidates = db.query(
        func.count(func.distinct(Application.candidate_id))
    ).filter(
        Application.workspace_id == workspace_id,
        func.lower(Application.status) == "shortlisted"
    ).scalar() or 0

    screened_application = select(
        ScreeningResult.application_id
    ).where(
        ScreeningResult.application_id == Application.id,
        ScreeningResult.workspace_id == workspace_id
    ).exists()

    pending_reviews = db.query(Application).filter(
        Application.workspace_id == workspace_id,
        ~screened_application
    ).count()

    # Recruitment pipeline counts
    pipeline_statuses = [
        "received",
        "shortlisted",
        "interview",
        "rejected",
        "hired"
    ]

    pipeline_records = db.query(
        func.lower(Application.status),
        func.count(Application.id)
    ).filter(
        Application.workspace_id == workspace_id
    ).group_by(
        func.lower(Application.status)
    ).all()

    pipeline_counts = {
        status: count
        for status, count in pipeline_records
    }

    application_pipeline = [
        {
            "status": status,
            "count": pipeline_counts.get(status, 0)
        }
        for status in pipeline_statuses
    ]

    # Latest five applications
    recent_records = db.query(
        Application,
        Candidate.full_name,
        Candidate.email,
        Vacancy.job_title
    ).join(
        Candidate,
        Application.candidate_id == Candidate.id
    ).join(
        Vacancy,
        Application.vacancy_id == Vacancy.id
    ).filter(
        Application.workspace_id == workspace_id
    ).order_by(
        Application.received_at.desc()
    ).limit(5).all()

    recent_applications = [
        {
            "application_id": application.id,
            "candidate_name": candidate_name,
            "email": email,
            "job_title": job_title,
            "source": application.source,
            "status": application.status,
            "received_at": application.received_at.isoformat()
        }
        for application, candidate_name, email, job_title
        in recent_records
    ]

    # Latest five recruitment activities
    activity_records = db.query(AuditLog).filter(
        AuditLog.workspace_id == workspace_id
    ).order_by(
        AuditLog.created_at.desc()
    ).limit(5).all()

    recent_activity = [
        {
            "action": activity.action,
            "entity_type": activity.entity_type,
            "entity_id": activity.entity_id,
            "details": activity.details,
            "created_at": activity.created_at.isoformat()
        }
        for activity in activity_records
    ]

    return {
        "total_applications": total_applications,
        "active_vacancies": active_vacancies,
        "shortlisted_candidates": shortlisted_candidates,
        "pending_reviews": pending_reviews,
        "application_pipeline": application_pipeline,
        "recent_applications": recent_applications,
        "recent_activity": recent_activity
    }

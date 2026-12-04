
import logging

from backend.app.tasks.celery_app import celery_app
from backend.app.database.connection import SessionLocal
from backend.app.database.models import User, PortalConnection
from backend.app.services.gmail_sync_service import sync_gmail_applications

logger = logging.getLogger(__name__)


@celery_app.task(name="nova.health_check")
def health_check():
    """Verify that NOVA background task processing works."""
    return {
        "status": "success",
        "message": "NOVA background task executed successfully"
    }


@celery_app.task(
    name="nova.sync_all_connected_gmail",
    bind=True,
    max_retries=0
)
def sync_all_connected_gmail(self):
    """
    Synchronize Gmail applications for every workspace
    with an active connected Gmail account.
    """

    db = SessionLocal()

    summary = {
        "status": "completed",
        "workspaces_checked": 0,
        "successful_syncs": 0,
        "failed_syncs": 0,
        "workspace_results": []
    }

    try:
        connected_workspaces = (
            db.query(PortalConnection.workspace_id)
            .filter(
                PortalConnection.portal_name == "Email Applications",
                PortalConnection.connection_status == "connected",
                PortalConnection.encrypted_access_token.isnot(None)
            )
            .distinct()
            .all()
        )

        for workspace_row in connected_workspaces:
            workspace_id = workspace_row[0]
            summary["workspaces_checked"] += 1

            try:
                recruiter = (
                    db.query(User)
                    .filter(
                        User.workspace_id == workspace_id,
                        User.role == "recruiter",
                        User.is_active.is_(True)
                    )
                    .order_by(User.id.asc())
                    .first()
                )

                if not recruiter:
                    raise RuntimeError(
                        "No active recruiter found for this workspace."
                    )

                results = sync_gmail_applications(
                    db=db,
                    recruiter=recruiter
                )

                summary["successful_syncs"] += 1

                summary["workspace_results"].append({
                    "workspace_id": workspace_id,
                    "status": "success",
                    "results": results
                })

            except Exception as exc:
                db.rollback()
                logger.exception(
                    "Automatic Gmail sync failed for workspace %s",
                    workspace_id
                )

                summary["failed_syncs"] += 1

                summary["workspace_results"].append({
                    "workspace_id": workspace_id,
                    "status": "failed",
                    "error_type": type(exc).__name__,
                    "message": str(exc)[:300]
                })

        return summary

    finally:
        db.close()


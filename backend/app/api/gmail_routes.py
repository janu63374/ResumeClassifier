
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from google.auth.transport.requests import Request
from googleapiclient.discovery import build
from google_auth_oauthlib.flow import InstalledAppFlow

from backend.app.database.connection import get_db
from backend.app.database.models import PortalConnection, AuditLog
from backend.app.security import get_current_recruiter
from backend.app.services.gmail_security import encrypt_token
from backend.app.services.gmail_sync_service import sync_gmail_applications


router = APIRouter(
    prefix="/api/gmail",
    tags=["Gmail Integration"]
)

PROJECT_ROOT = Path(__file__).resolve().parents[3]

GMAIL_CLIENT_FILE = (
    PROJECT_ROOT / "backend" / "secrets" / "gmail_oauth_client.json"
)

GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly"
]


@router.post("/connect")
def connect_gmail(
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    """
    Connect the recruiter's Gmail account using Google Desktop OAuth.
    This local-development flow opens the browser for authorization.
    """

    if not GMAIL_CLIENT_FILE.is_file():
        raise HTTPException(
            status_code=500,
            detail="Gmail OAuth client configuration file was not found."
        )

    try:
        flow = InstalledAppFlow.from_client_secrets_file(
            str(GMAIL_CLIENT_FILE),
            scopes=GMAIL_SCOPES
        )

        credentials = flow.run_local_server(
            host="localhost",
            port=0,
            open_browser=True,
            access_type="offline",
            prompt="consent"
        )

        if not credentials.valid and credentials.expired:
            credentials.refresh(Request())

        gmail_service = build(
            "gmail",
            "v1",
            credentials=credentials,
            cache_discovery=False
        )

        profile = gmail_service.users().getProfile(
            userId="me"
        ).execute()

        gmail_email = profile.get("emailAddress")

        if not gmail_email:
            raise RuntimeError(
                "Google did not return the Gmail account address."
            )

        connection = db.query(PortalConnection).filter(
            PortalConnection.workspace_id == recruiter.workspace_id,
            PortalConnection.portal_name == "Email Applications",
            PortalConnection.external_account_id == gmail_email
        ).first()

        if not connection:
            connection = PortalConnection(
                workspace_id=recruiter.workspace_id,
                portal_name="Email Applications",
                integration_type="email",
                external_account_id=gmail_email
            )
            db.add(connection)

        connection.connection_status = "connected"

        connection.encrypted_access_token = encrypt_token(
            credentials.token
        )

        connection.encrypted_refresh_token = (
            encrypt_token(credentials.refresh_token)
            if credentials.refresh_token
            else None
        )

        if credentials.expiry:
            expiry = credentials.expiry

            if expiry.tzinfo is None:
                expiry = expiry.replace(tzinfo=timezone.utc)

            connection.token_expires_at = expiry

        db.flush()

        audit = AuditLog(
            workspace_id=recruiter.workspace_id,
            user_id=recruiter.id,
            action="gmail_connected",
            entity_type="portal_connection",
            entity_id=connection.id,
            details="Gmail account connected successfully."
        )

        db.add(audit)
        db.commit()

        return {
            "message": "Gmail connected successfully.",
            "email": gmail_email,
            "connection_status": connection.connection_status
        }

    except Exception as exc:
        db.rollback()

        if isinstance(exc, HTTPException):
            raise

        raise HTTPException(
            status_code=500,
            detail=f"Gmail connection failed: {str(exc)}"
        )


@router.post("/sync")
def sync_gmail(
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    """
    Retrieve recent Gmail messages and import eligible resume applications.
    """

    try:
        results = sync_gmail_applications(
            db=db,
            recruiter=recruiter
        )

        return {
            "message": "Gmail synchronization completed.",
            "results": results
        }

    except Exception as exc:
        db.rollback()

        raise HTTPException(
            status_code=500,
            detail=f"Gmail synchronization failed: {str(exc)}"
        )


import base64
import logging
import json
import re
import uuid
from datetime import datetime, timezone
from email.utils import parseaddr, parsedate_to_datetime
from pathlib import Path

from google.auth.transport.requests import Request
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

from sqlalchemy.orm import Session

from backend.app.database.models import (
    Application,
    Candidate,
    Vacancy,
    PortalConnection,
    AuditLog,
)
from backend.app.services.gmail_security import (
    decrypt_token,
    encrypt_token,
)
from backend.app.services.document_parser import extract_resume_text
from backend.app.services.candidate_extractor import (
    extract_candidate_information,
)


PROJECT_ROOT = Path(__file__).resolve().parents[3]

UPLOAD_DIR = PROJECT_ROOT / "data" / "uploads"

GMAIL_CLIENT_FILE = (
    PROJECT_ROOT
    / "backend"
    / "secrets"
    / "gmail_oauth_client.json"
)

GMAIL_SCOPES = [
    "https://www.googleapis.com/auth/gmail.readonly"
]

MAX_ATTACHMENT_SIZE = 10 * 1024 * 1024
MAX_MESSAGES = 25
logger=logging.getLogger(__name__)


def decode_base64(data: str) -> bytes:
    """Decode Gmail's URL-safe Base64 content."""
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def decode_text(data: str) -> str:
    """Decode a Gmail message text part."""
    try:
        return decode_base64(data).decode("utf-8", errors="replace")
    except Exception:
        return ""


def get_message_headers(payload: dict) -> dict:
    """Return Gmail headers as a lowercase-key dictionary."""
    return {
        item.get("name", "").lower(): item.get("value", "")
        for item in payload.get("headers", [])
    }


def get_message_text(payload: dict) -> str:
    """Collect readable text from Gmail message parts."""
    collected = []

    def walk(part):
        mime_type = part.get("mimeType", "")
        body = part.get("body", {})
        data = body.get("data")

        if data and mime_type == "text/plain":
            collected.append(decode_text(data))

        for child in part.get("parts", []):
            walk(child)

    walk(payload)

    return "\n".join(collected)


def get_resume_attachments(payload: dict) -> list:
    """Find PDF and DOCX attachments in a Gmail message."""
    attachments = []

    def walk(part):
        filename = part.get("filename", "")
        extension = Path(filename).suffix.lower()
        body = part.get("body", {})

        if (
            filename
            and extension in {".pdf", ".docx"}
            and body.get("attachmentId")
        ):
            attachments.append({
                "filename": filename,
                "attachment_id": body["attachmentId"],
            })

        for child in part.get("parts", []):
            walk(child)

    walk(payload)

    return attachments


def get_application_date(headers: dict):
    """Read the original email date when available."""
    date_value = headers.get("date")

    if not date_value:
        return None

    try:
        result = parsedate_to_datetime(date_value)

        if result.tzinfo is None:
            result = result.replace(tzinfo=timezone.utc)

        return result
    except (TypeError, ValueError, OverflowError):
        return None


def get_candidate_location(information: dict):
    """Get the first extracted location, if available."""
    locations = information.get("locations") or []

    if isinstance(locations, list) and locations:
        first = locations[0]

        if isinstance(first, dict):
            return first.get("text") or first.get("value")

        if isinstance(first, str):
            return first

    return None



def match_vacancy(db: Session, workspace_id: int, email_content: str):
    """
    Match an application against active vacancies using job titles
    and required skills.

    Returns:
        (vacancy, "matched")
        (None, "unmatched")
        (None, "ambiguous")
    """

    vacancies = db.query(Vacancy).filter(
        Vacancy.workspace_id == workspace_id,
        Vacancy.status == "active"
    ).all()

    content = re.sub(
        r"\s+",
        " ",
        email_content.casefold()
    )

    scores = []

    for vacancy in vacancies:
        title = (vacancy.job_title or "").strip().casefold()

        required_skills = [
            skill.strip().casefold()
            for skill in (vacancy.required_skills or "").split(",")
            if skill.strip()
        ]

        title_match = bool(title and title in content)

        matched_skills = [
            skill for skill in required_skills
            if skill in content
        ]

        # Require at least two matching skills.
        if len(matched_skills) < 2:
            continue

        score = len(matched_skills) * 2

        if title_match:
            score += 10

        scores.append((score, vacancy))

    if not scores:
        return None, "unmatched"

    scores.sort(key=lambda item: item[0], reverse=True)

    if len(scores) > 1 and scores[0][0] == scores[1][0]:
        return None, "ambiguous"

    return scores[0][1], "matched"


def get_gmail_credentials(connection: PortalConnection):
    """Decrypt saved Gmail tokens and refresh them when necessary."""
    if not GMAIL_CLIENT_FILE.is_file():
        raise RuntimeError(
            "Gmail OAuth client configuration file was not found."
        )

    with open(GMAIL_CLIENT_FILE, "r", encoding="utf-8") as file:
        client_config = json.load(file)

    installed_config = client_config.get("installed") or {}

    if not installed_config:
        raise RuntimeError(
            "The Gmail OAuth configuration is not a Desktop app client."
        )

    if not connection.encrypted_access_token:
        raise RuntimeError(
            "The Gmail connection does not contain an access token."
        )

    access_token = decrypt_token(
        connection.encrypted_access_token
    )

    refresh_token = (
        decrypt_token(connection.encrypted_refresh_token)
        if connection.encrypted_refresh_token
        else None
    )

    credentials = Credentials(
        token=access_token,
        refresh_token=refresh_token,
        token_uri=installed_config.get(
            "token_uri",
            "https://oauth2.googleapis.com/token"
        ),
        client_id=installed_config.get("client_id"),
        client_secret=installed_config.get("client_secret"),
        scopes=GMAIL_SCOPES,
    )

    if credentials.expired or not credentials.valid:
        if not credentials.refresh_token:
            raise RuntimeError(
                "Gmail authorization has expired. Reconnect Gmail."
            )

        credentials.refresh(Request())

        connection.encrypted_access_token = encrypt_token(
            credentials.token
        )

        if credentials.refresh_token:
            connection.encrypted_refresh_token = encrypt_token(
                credentials.refresh_token
            )

        if credentials.expiry:
            expiry = credentials.expiry

            if expiry.tzinfo is None:
                expiry = expiry.replace(tzinfo=timezone.utc)

            connection.token_expires_at = expiry

    return credentials


def sync_gmail_applications(
    db: Session,
    recruiter
) -> dict:
    """
    Import eligible resume attachments from the recruiter's connected Gmail.

    Only emails matching exactly one active vacancy are imported.
    Each Gmail message is imported at most once.
    """

    connection = db.query(PortalConnection).filter(
        PortalConnection.workspace_id == recruiter.workspace_id,
        PortalConnection.portal_name == "Email Applications",
        PortalConnection.connection_status == "connected",
        PortalConnection.encrypted_access_token.isnot(None),
    ).order_by(
        PortalConnection.created_at.desc()
    ).first()

    if not connection:
        raise RuntimeError(
            "No connected Gmail account was found for this workspace."
        )

    credentials = get_gmail_credentials(connection)

    gmail = build(
        "gmail",
        "v1",
        credentials=credentials,
        cache_discovery=False
    )

    response = gmail.users().messages().list(
        userId="me",
        q="has:attachment {filename:pdf filename:docx} newer_than:90d",
        maxResults=MAX_MESSAGES
    ).execute()

    messages = response.get("messages", [])

    results = {
        "gmail_account": connection.external_account_id,
        "messages_checked": len(messages),
        "imported": 0,
        "duplicates_skipped": 0,
        "unmatched_vacancy": 0,
        "no_resume": 0,
        "errors": 0,
        "ambiguous_vacancy": 0,
        "error_details": [],
        "imported_applications": [],
    }

    workspace_id = recruiter.workspace_id

    for message_item in messages:
        message_id = message_item.get("id")

        try:
            existing_application = db.query(Application).filter(
                Application.workspace_id == workspace_id,
                Application.source == "email",
                Application.external_application_id == message_id
            ).first()

            if existing_application:
                results["duplicates_skipped"] += 1
                continue

            message = gmail.users().messages().get(
                userId="me",
                id=message_id,
                format="full"
            ).execute()

            payload = message.get("payload", {})
            headers = get_message_headers(payload)

            sender_name, sender_email = parseaddr(
                headers.get("from", "")
            )

            subject = headers.get("subject", "")
            email_body = get_message_text(payload)

            attachments = get_resume_attachments(payload)

            if not attachments:
                results["no_resume"] += 1
                continue

            email_content = (
                subject + "\n" + email_body
            )

            imported = False

            for attachment in attachments:
                attachment_response = (
                    gmail.users()
                    .messages()
                    .attachments()
                    .get(
                        userId="me",
                        messageId=message_id,
                        id=attachment["attachment_id"]
                    )
                    .execute()
                )

                attachment_data = attachment_response.get("data")

                if not attachment_data:
                    continue

                file_bytes = decode_base64(attachment_data)

                if not file_bytes:
                    continue

                if len(file_bytes) > MAX_ATTACHMENT_SIZE:
                    continue

                extension = Path(
                    attachment["filename"]
                ).suffix.lower()

                workspace_upload_dir = (
                    UPLOAD_DIR / f"workspace_{workspace_id}"
                )

                workspace_upload_dir.mkdir(
                    parents=True,
                    exist_ok=True
                )

                stored_name = (
                    f"{uuid.uuid4().hex}{extension}"
                )

                stored_path = (
                    workspace_upload_dir / stored_name
                )

                relative_resume_path = str(
                    Path(f"workspace_{workspace_id}")
                    / stored_name
                )

                try:
                    stored_path.write_bytes(file_bytes)

                    try:
                        parsed_resume = extract_resume_text(
                            str(stored_path)
                        )
                    except ValueError as exc:
                        if "No readable text found" in str(exc):
                            stored_path.unlink(missing_ok=True)
                            continue
                        raise

                    resume_text = parsed_resume.get("text", "")

                    if not resume_text.strip():
                        stored_path.unlink(missing_ok=True)
                        continue

                    vacancy, match_status = match_vacancy(
                        db,
                        workspace_id,
                        email_content + "\n" + resume_text
                    )

                    if match_status == "unmatched":
                        results["unmatched_vacancy"] += 1
                        stored_path.unlink(missing_ok=True)
                        continue

                    if match_status == "ambiguous":
                        results["ambiguous_vacancy"] += 1
                        stored_path.unlink(missing_ok=True)
                        continue

                    information = extract_candidate_information(
                        resume_text
                    )

                    name_candidates = (
                        information.get(
                            "candidate_name_candidates"
                        ) or []
                    )

                    extracted_name = None

                    if name_candidates:
                        first_candidate = name_candidates[0]

                        if isinstance(first_candidate, dict):
                            extracted_name = first_candidate.get(
                                "value"
                            )

                    candidate_name = (
                        extracted_name
                        or sender_name
                        or ""
                    ).strip()

                    candidate_email = (
                        information.get("email")
                        or sender_email
                        or ""
                    ).strip().lower()

                    candidate_phone = (
                        information.get("phone")
                    )

                    candidate_experience = information.get("total_experience")

                    if not candidate_name or not candidate_email:
                        stored_path.unlink(missing_ok=True)
                        continue

                    candidate = db.query(Candidate).filter(
                        Candidate.workspace_id == workspace_id,
                        Candidate.email == candidate_email
                    ).first()

                    location = get_candidate_location(
                        information
                    )

                    if candidate:
                        candidate.full_name = candidate_name

                        if candidate_phone:
                            candidate.phone = candidate_phone

                        if candidate_experience is not None:
                            candidate.total_experience = candidate_experience

                        if location:
                            candidate.location = location

                        candidate.resume_path = (
                            relative_resume_path
                        )
                    else:
                        candidate = Candidate(
                            workspace_id=workspace_id,
                            full_name=candidate_name,
                            email=candidate_email,
                            phone=candidate_phone,
                            location=location,
                            total_experience=candidate_experience,
                            resume_path=relative_resume_path
                        )

                        db.add(candidate)
                        db.flush()

                    application = Application(
                        workspace_id=workspace_id,
                        candidate_id=candidate.id,
                        vacancy_id=vacancy.id,
                        source="email",
                        external_application_id=message_id,
                        status="received",
                        resume_path=relative_resume_path,
                        applied_at=get_application_date(headers)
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
                            "source": "email",
                            "gmail_message_id": message_id,
                            "candidate_id": candidate.id,
                            "vacancy_id": vacancy.id,
                        })
                    )

                    db.add(audit_log)

                    db.commit()

                    results["imported"] += 1

                    results["imported_applications"].append({
                        "application_id": application.id,
                        "candidate_name": candidate_name,
                        "vacancy": vacancy.job_title,
                        "source": "email",
                    })

                    imported = True
                    break

                except Exception:
                    db.rollback()
                    stored_path.unlink(missing_ok=True)
                    raise

            if not imported:
                results["no_resume"] += 1

        except Exception as exc:
            logger.exception("Gmail sync failed while processing one message")
            db.rollback()
            results["errors"] += 1
            results["error_details"].append({
                "error_type": type(exc).__name__,
                "message": str(exc)[:300]
            })
            continue

    connection.last_sync_at = datetime.now(timezone.utc)

    db.commit()

    return results

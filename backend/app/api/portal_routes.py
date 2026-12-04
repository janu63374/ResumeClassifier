
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.database.models import PortalConnection, AuditLog
from backend.app.security import get_current_recruiter


router = APIRouter(
    prefix="/api/portals",
    tags=["Portal Integrations"]
)


SUPPORTED_PORTALS = {
    "LinkedIn": "partner_api",
    "Naukri": "partner_api",
    "Indeed": "partner_api",
    "Company Career Website": "webhook",
    "Email Applications": "email"
}


class PortalConnectionCreate(BaseModel):
    portal_name: str
    external_account_id: str | None = None


class PortalStatusUpdate(BaseModel):
    connection_status: str = Field(
        pattern="^(pending|connected|disconnected|error)$"
    )


@router.get("/supported")
def get_supported_portals():
    return [
        {
            "portal_name": name,
            "integration_type": integration_type,
            "connection_status": "not_configured"
        }
        for name, integration_type in SUPPORTED_PORTALS.items()
    ]


@router.get("/")
def get_portal_connections(
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    connections = (
        db.query(PortalConnection)
        .filter(
            PortalConnection.workspace_id == recruiter.workspace_id
        )
        .order_by(PortalConnection.id.desc())
        .all()
    )

    return [
        {
            "id": item.id,
            "portal_name": item.portal_name,
            "integration_type": item.integration_type,
            "connection_status": item.connection_status,
            "external_account_id": item.external_account_id,
            "last_sync_at": item.last_sync_at,
            "created_at": item.created_at
        }
        for item in connections
    ]


@router.post("/", status_code=201)
def create_portal_connection(
    data: PortalConnectionCreate,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    if data.portal_name not in SUPPORTED_PORTALS:
        raise HTTPException(
            status_code=400,
            detail="Unsupported recruitment portal."
        )

    existing = db.query(PortalConnection).filter(
        PortalConnection.workspace_id == recruiter.workspace_id,
        PortalConnection.portal_name == data.portal_name
    ).first()

    if existing:
        raise HTTPException(
            status_code=409,
            detail="A connection record already exists for this portal."
        )

    connection = PortalConnection(
        workspace_id=recruiter.workspace_id,
        portal_name=data.portal_name,
        integration_type=SUPPORTED_PORTALS[data.portal_name],
        connection_status="pending",
        external_account_id=data.external_account_id
    )

    db.add(connection)
    db.flush()

    audit = AuditLog(
        workspace_id=recruiter.workspace_id,
        user_id=recruiter.id,
        action="portal_connection_created",
        entity_type="portal_connection",
        entity_id=connection.id,
        details=f"Connection record created for {data.portal_name}"
    )

    db.add(audit)
    db.commit()
    db.refresh(connection)

    return {
        "message": "Portal connection record created.",
        "id": connection.id,
        "portal_name": connection.portal_name,
        "connection_status": connection.connection_status
    }


@router.put("/{connection_id}/status")
def update_portal_status(
    connection_id: int,
    data: PortalStatusUpdate,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    connection = db.query(PortalConnection).filter(
        PortalConnection.id == connection_id,
        PortalConnection.workspace_id == recruiter.workspace_id
    ).first()

    if not connection:
        raise HTTPException(
            status_code=404,
            detail="Portal connection not found."
        )

    connection.connection_status = data.connection_status

    audit = AuditLog(
        workspace_id=recruiter.workspace_id,
        user_id=recruiter.id,
        action="portal_connection_status_updated",
        entity_type="portal_connection",
        entity_id=connection.id,
        details=f"Connection status changed to {data.connection_status}"
    )

    db.add(audit)
    db.commit()
    db.refresh(connection)

    return {
        "message": "Portal connection status updated.",
        "id": connection.id,
        "portal_name": connection.portal_name,
        "connection_status": connection.connection_status
    }


@router.delete("/{connection_id}")
def disconnect_portal(
    connection_id: int,
    db: Session = Depends(get_db),
    recruiter=Depends(get_current_recruiter)
):
    connection = db.query(PortalConnection).filter(
        PortalConnection.id == connection_id,
        PortalConnection.workspace_id == recruiter.workspace_id
    ).first()

    if not connection:
        raise HTTPException(
            status_code=404,
            detail="Portal connection not found."
        )

    portal_name = connection.portal_name

    connection.connection_status = "disconnected"
    connection.encrypted_access_token = None
    connection.encrypted_refresh_token = None
    connection.token_expires_at = None

    audit = AuditLog(
        workspace_id=recruiter.workspace_id,
        user_id=recruiter.id,
        action="portal_disconnected",
        entity_type="portal_connection",
        entity_id=connection.id,
        details=f"{portal_name} marked as disconnected"
    )

    db.add(audit)
    db.commit()

    return {
        "message": f"{portal_name} disconnected successfully."
    }


from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from backend.app.database.connection import get_db
from backend.app.database.models import Workspace, User
from backend.app.schemas.auth import (
    RecruiterRegister,
    RecruiterLogin,
    RecruiterResponse,
    TokenResponse
)
from backend.app.security import (
    get_password_hash,
    verify_password,
    create_access_token,
    get_current_recruiter
)

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"]
)


@router.post(
    "/register",
    response_model=TokenResponse,
    status_code=status.HTTP_201_CREATED
)
def register_recruiter(
    data: RecruiterRegister,
    db: Session = Depends(get_db)
):
    try:
        workspace = Workspace(
            name=data.workspace.workspace_name,
            company_name=data.workspace.company_name
        )

        db.add(workspace)
        db.flush()

        recruiter = User(
            workspace_id=workspace.id,
            full_name=data.full_name,
            email=str(data.email).lower(),
            password_hash=get_password_hash(data.password),
            role="recruiter",
            is_active=True
        )

        db.add(recruiter)
        db.commit()
        db.refresh(recruiter)

        token = create_access_token({
            "sub": str(recruiter.id),
            "workspace_id": recruiter.workspace_id,
            "role": recruiter.role
        })

        return TokenResponse(
            access_token=token,
            recruiter=recruiter
        )

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Recruiter registration failed"
        )


@router.post("/login", response_model=TokenResponse)
def login_recruiter(
    data: RecruiterLogin,
    db: Session = Depends(get_db)
):
    recruiter = db.query(User).filter(
        User.workspace_id == data.workspace_id,
        User.email == str(data.email).lower()
    ).first()

    if not recruiter or not verify_password(
        data.password,
        recruiter.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid workspace ID, email or password"
        )

    if not recruiter.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Recruiter account is inactive"
        )

    token = create_access_token({
        "sub": str(recruiter.id),
        "workspace_id": recruiter.workspace_id,
        "role": recruiter.role
    })

    return TokenResponse(
        access_token=token,
        recruiter=recruiter
    )

@router.get("/me", response_model=RecruiterResponse)
def get_my_profile(
    current_recruiter: User = Depends(get_current_recruiter)
):
    return current_recruiter
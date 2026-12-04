
from fastapi import FastAPI
from fastapi.openapi.utils import get_openapi

from backend.app.api.resume_routes import router as resume_router

from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy import text
from backend.app.database.connection import engine

from backend.app.tasks.recruitment_tasks import health_check as health_check_task

from backend.app.api.auth_routes import router as auth_router

from backend.app.api.dashboard_routes import router as dashboard_router

from backend.app.api.vacancy_routes import router as vacancy_router

from backend.app.api.applicant_routes import router as applicant_router

from backend.app.api.portal_routes import router as portal_router

from backend.app.api.career_routes import router as career_router

from backend.app.api.gmail_routes import router as gmail_router

app = FastAPI(
    title="NOVA",
    description="AI-Powered Talent Intelligence and Resume Classification Platform",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(resume_router)

app.include_router(auth_router)

app.include_router(dashboard_router)

app.include_router(vacancy_router)

app.include_router(applicant_router)

app.include_router(portal_router)

app.include_router(career_router)

app.include_router(gmail_router)

@app.get("/")
def home():
    return {
        "message": "Welcome to NOVA",
        "project": "AI-Powered Talent Intelligence Platform",
        "status": "Running"
    }


@app.get("/health")
def health_check():
    return {
        "status": "healthy"
    }

@app.get("/health/database")
def database_health():
    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return {
            "status": "healthy",
            "database": "PostgreSQL",
            "message": "NOVA database connection successful"
        }

    except Exception as e:
        return {
            "status": "unhealthy",
            "database": "PostgreSQL",
            "error": str(e)
        }

@app.post("/health/background-task")
def run_background_health_check():
    task = health_check_task.delay()

    return {
        "status": "queued",
        "task_id": task.id,
        "message": "NOVA background task submitted successfully"
    }

# Fix Swagger UI multiple-file upload display
def custom_openapi():

    if app.openapi_schema:
        return app.openapi_schema

    schema = get_openapi(
        title=app.title,
        version=app.version,
        description=app.description,
        routes=app.routes
    )

    # Use OpenAPI 3.0.3 for Swagger file upload compatibility
    schema["openapi"] = "3.0.3"

    components = schema.get("components", {}).get("schemas", {})

    for component in components.values():

        properties = component.get("properties", {})

        for prop in properties.values():

            # Multiple file upload
            if prop.get("type") == "array":
                items = prop.get("items", {})

                if items.get("contentMediaType"):
                    items.pop("contentMediaType", None)
                    items["format"] = "binary"

            # Single file upload
            if prop.get("type") == "string":
                if prop.get("contentMediaType"):
                    prop.pop("contentMediaType", None)
                    prop["format"] = "binary"

    app.openapi_schema = schema

    return app.openapi_schema


app.openapi = custom_openapi

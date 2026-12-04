
import os
from pathlib import Path
from datetime import timedelta

from celery import Celery
from dotenv import load_dotenv

# Locate project root
BASE_DIR = Path(__file__).resolve().parents[3]

# Load environment variables
load_dotenv(BASE_DIR / ".env")

# Redis connection
REDIS_URL = os.getenv("REDIS_URL", "redis://localhost:6379/0")

# Create Celery application
celery_app = Celery(
    "nova",
    broker=REDIS_URL,
    backend=REDIS_URL,
    include=["backend.app.tasks.recruitment_tasks"]
)

# Celery configuration
celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Kolkata",
    enable_utc=True,
    task_track_started=True,
    broker_connection_retry_on_startup=True,

    # Automatic Gmail synchronization
    beat_schedule={
        "automatic-gmail-sync-every-15-minutes": {
            "task": "nova.sync_all_connected_gmail",
            "schedule": timedelta(minutes=15),
        }
    }
)

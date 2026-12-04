
import os
from pathlib import Path

from dotenv import load_dotenv
from cryptography.fernet import Fernet, InvalidToken


# Load the project's root .env file
PROJECT_ROOT = Path(__file__).resolve().parents[3]
load_dotenv(PROJECT_ROOT / ".env")


def get_fernet() -> Fernet:
    """Create a Fernet instance using the configured encryption key."""
    encryption_key = os.getenv("GMAIL_TOKEN_ENCRYPTION_KEY")

    if not encryption_key:
        raise RuntimeError(
            "GMAIL_TOKEN_ENCRYPTION_KEY is not configured."
        )

    try:
        return Fernet(encryption_key.encode("utf-8"))
    except (ValueError, TypeError):
        raise RuntimeError(
            "GMAIL_TOKEN_ENCRYPTION_KEY is invalid."
        )


def encrypt_token(token: str) -> str:
    """Encrypt a Gmail OAuth token before database storage."""
    if not token:
        raise ValueError("Token cannot be empty.")

    encrypted = get_fernet().encrypt(token.encode("utf-8"))
    return encrypted.decode("utf-8")


def decrypt_token(encrypted_token: str) -> str:
    """Decrypt a stored Gmail OAuth token."""
    if not encrypted_token:
        raise ValueError("Encrypted token cannot be empty.")

    try:
        decrypted = get_fernet().decrypt(
            encrypted_token.encode("utf-8")
        )
        return decrypted.decode("utf-8")
    except InvalidToken:
        raise ValueError(
            "Unable to decrypt the stored Gmail token."
        )

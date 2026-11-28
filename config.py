"""Configuration centrale de Woïla AI (lue depuis .env)."""
import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent
load_dotenv(BASE_DIR / ".env")


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-woila")
    PORT = int(os.getenv("PORT", "5000"))
    DEBUG = os.getenv("DEBUG", "1") == "1"

    CHAT_API_URL = os.getenv("CHAT_API_URL", "https://text.pollinations.ai/openai")
    CHAT_API_KEY = os.getenv("CHAT_API_KEY", "")
    CHAT_MODEL = os.getenv("CHAT_MODEL", "openai")

    IMAGE_API_URL = os.getenv("IMAGE_API_URL", "https://image.pollinations.ai/prompt")
    IMAGE_MODEL = os.getenv("IMAGE_MODEL", "flux")

    GENERATED_DIR = BASE_DIR / "static" / "generated"
    RATE_LIMIT_PER_MIN = int(os.getenv("RATE_LIMIT_PER_MIN", "12"))
    MAX_PROMPT_CHARS = 600
    MAX_MESSAGE_CHARS = 4000
    MAX_HISTORY = 20
    MAX_CONTENT_LENGTH = 1024 * 256  # 256 Ko par requête

"""
Core configuration settings
"""
import os
import json
from pathlib import Path
from typing import List, Optional

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

class Settings(BaseSettings):
    """Application settings"""
    ENVIRONMENT: str = "development" # Add this line
    # --- Environment & API ---
    PROJECT_NAME: str = "Vizly Analytics"
    APP_NAME: str = "Vizly"
    APP_ENV: str = "development"
    API_VERSION: str = "v1"
    API_V1_PREFIX: str = "/api"
    DEBUG: bool = True
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    RELOAD: bool = True
    # RESEND_API_KEY: str = "re_CGYkYguM_PSy8uxVuVPiuAR48Dnj9qVdS"
    GMAIL_ADDRESS: str = ""
    GMAIL_APP_PASSWORD: str = ""
    # --- CORS ---
    # We define it once and use the validator to handle .env strings
    CORS_ORIGINS: List[str] = [
        "http://localhost:5173",
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "http://127.0.0.1:3000",
    ]

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def assemble_cors_origins(cls, v):
        if isinstance(v, str) and not v.startswith("["):
            return [i.strip() for i in v.split(",")]
        elif isinstance(v, str) and v.startswith("["):
            return json.loads(v)
        return v

    # --- Database & Redis ---
    DATABASE_URL: Optional[str] = None
    DATABASE_NAME: Optional[str] = None
    REDIS_URL: Optional[str] = None

    # --- Security ---
    SECRET_KEY: str = "your-secret-key-change-this-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    SESSION_TIMEOUT: int = 3600

    # --- AI Configuration ---
    AI_PROVIDER: str = "openai"
    OPENAI_API_KEY: Optional[str] = None
    GEMINI_API_KEY: Optional[str] = None
    OPENAI_MODEL: str = "gpt-4-turbo-preview"
    OPENAI_TEMPERATURE: float = 0.7
    OPENAI_MAX_TOKENS: int = 1000
    ENABLE_AI_INSIGHTS: bool = True
    ENABLE_CHART_GENERATION: bool = True

    # --- File Processing ---
    MAX_UPLOAD_SIZE: int = 10 * 1024 * 1024  # 10MB
    ALLOWED_EXTENSIONS: List[str] = [".csv", ".xlsx", ".xls", ".json"]
    ALLOWED_FILE_TYPES: str = "csv,xlsx,xls,json"
    UPLOAD_DIR: Path = Path("uploads")
    PANDAS_MAX_ROWS: int = 100000
    CHUNK_SIZE: int = 10000

    # --- Logging & Performance ---
    LOG_LEVEL: str = "INFO"
    LOG_FILE: str = "logs/vizly.log"
    CACHE_TTL: int = 300
    CHART_CACHE_TTL: int = 3600
    RATE_LIMIT_PER_MINUTE: int = 60
    
    # --- Feature Flags ---
    ENABLE_DATA_EXPORT: bool = True
    ENABLE_SHARING: bool = True

    GOOGLE_CLIENT_ID: str
    GOOGLE_CLIENT_SECRET: str
    MS_CLIENT_ID: str
    MS_CLIENT_SECRET: str
    MS_TENANT_ID: str
    
    # Frontend URL for the redirect
    FRONTEND_URL: str = "http://localhost:5173"
    BACKEND_URL: str = "https://vizly-backend-676291124149.asia-southeast1.run.app"
    # --- Pydantic Config ---
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True,
        extra="ignore"  # This prevents the 'extra_forbidden' error
    )

# Global settings instance
settings = Settings()

# Ensure necessary directories exist
settings.UPLOAD_DIR.mkdir(exist_ok=True)
os.makedirs(os.path.dirname(settings.LOG_FILE), exist_ok=True)
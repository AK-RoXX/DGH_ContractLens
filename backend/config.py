from pydantic_settings import BaseSettings, SettingsConfigDict
from typing import Optional


class Settings(BaseSettings):
    # App Settings
    APP_ENV: str = "development"
    DEBUG: bool = True

    # Database — Neon PostgreSQL (production-grade, free tier)
    DATABASE_URL: str = "postgresql://postgres:postgres@localhost:5432/contractlens"

    # AI — Google Gemini (LLM + Embeddings)
    GEMINI_API_KEY: str = ""

    # Local file storage for uploaded contracts
    UPLOAD_DIR: str = "uploads"

    # ChromaDB local vector store directory
    CHROMA_DIR: str = "chroma_db"

    # Load from .env file
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()

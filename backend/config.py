import os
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
    UPLOAD_DIR: str = "/tmp/uploads" if os.environ.get("VERCEL") else "uploads"

    # ChromaDB local vector store directory (fallback/reference)
    CHROMA_DIR: str = "/tmp/chroma_db" if os.environ.get("VERCEL") else "chroma_db"

    # Pinecone settings
    PINECONE_API_KEY: str = ""
    PINECONE_INDEX_NAME: str = "contractlens"

    # Clerk Auth settings
    CLERK_JWKS_URL: Optional[str] = None
    CLERK_AUDIENCE: Optional[str] = None  # optional client ID validation

    # Load from .env file
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )


settings = Settings()

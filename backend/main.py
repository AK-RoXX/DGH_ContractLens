import os
import time
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from database.config import init_db
from routers import contracts, analysis, chat, compare

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="ContractLens AI API",
    description="AI-powered contract intelligence platform. Upload PDF/DOCX contracts and get clause detection, risk analysis, and RAG-powered chat.",
    version="0.2.0",
    docs_url="/docs",
    redoc_url="/redoc",
)

# ──────────────────────────────────────────────────────────────────────────────
# CORS — allow the Next.js frontend
# ──────────────────────────────────────────────────────────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:3001",
        "https://contractlens.ai",
        "https://*.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ──────────────────────────────────────────────────────────────────────────────
# Startup
# ──────────────────────────────────────────────────────────────────────────────

@app.on_event("startup")
def on_startup():
    """
    Runs once when the server starts:
      - Creates uploads and chroma directories if missing
      - Initialises all PostgreSQL tables via SQLModel
    """
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    os.makedirs(settings.CHROMA_DIR, exist_ok=True)
    logger.info(f"Upload directory: {os.path.abspath(settings.UPLOAD_DIR)}")
    logger.info(f"ChromaDB directory: {os.path.abspath(settings.CHROMA_DIR)}")

    logger.info("Initialising database schema...")
    init_db()
    logger.info("Database ready.")

# ──────────────────────────────────────────────────────────────────────────────
# Routers
# ──────────────────────────────────────────────────────────────────────────────

app.include_router(contracts.router)
app.include_router(analysis.router)
app.include_router(chat.router)
app.include_router(compare.router)

# ──────────────────────────────────────────────────────────────────────────────
# Health check
# ──────────────────────────────────────────────────────────────────────────────

@app.get("/health", tags=["Health"])
async def health_check():
    """Returns API operational status and timestamp."""
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "service": "ContractLens AI API",
        "version": "0.2.0",
    }

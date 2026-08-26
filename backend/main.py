import sys
import os
import time
import logging

# Ensure backend folder is in sys.path for Vercel imports resolution
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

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
    ],
    allow_origin_regex=r"https://[a-z0-9-]+\.(?:vercel\.app|onrender\.com)",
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
    try:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        logger.info(f"Upload directory ready: {os.path.abspath(settings.UPLOAD_DIR)}")
    except Exception as e:
        logger.warning(f"Could not create upload directory {settings.UPLOAD_DIR}: {e}")

    try:
        os.makedirs(settings.CHROMA_DIR, exist_ok=True)
        logger.info(f"ChromaDB directory ready: {os.path.abspath(settings.CHROMA_DIR)}")
    except Exception as e:
        logger.warning(f"Could not create ChromaDB directory {settings.CHROMA_DIR}: {e}")

    logger.info("Initialising database schema...")
    try:
        init_db()
        logger.info("Database ready.")
    except Exception as e:
        logger.error(f"Database initialization failed: {e}")
        # Log and continue startup. If tables already exist in Neon, requests will work fine.
        logger.info("Continuing server startup...")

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

@app.get("/", tags=["Health"])
async def api_root():
    """Provides a discoverable landing response for the deployed API URL."""
    return {
        "service": "ContractLens AI API",
        "status": "healthy",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
async def health_check():
    """Returns API operational status and timestamp."""
    return {
        "status": "healthy",
        "timestamp": time.time(),
        "service": "ContractLens AI API",
        "version": "0.2.0",
    }

"""
Contracts router — upload, list, retrieve, delete.

Upload now returns 202 Accepted immediately. The full AI pipeline
(extract → chunk → index → clauses → risks → summary) runs in a
background thread via FastAPI BackgroundTasks and writes granular
progress updates to the Contract table.

Poll GET /api/contracts/{id}/progress to track processing state.
"""
import os
import logging
from datetime import datetime, timedelta
from typing import List, Optional

from fastapi import APIRouter, BackgroundTasks, Depends, File, Form, HTTPException, UploadFile, Request
from sqlmodel import Session, select

from config import settings
from database.config import get_session, engine
from database.models import Contract, Clause, Risk, ChatSession, Message
from services.extraction import (
    extract_text_from_pdf,
    extract_text_from_docx,
    chunk_text,
    get_full_text,
)
from services.gemini import GeminiService
from services.vector_store import VectorStoreService
from services.auth import get_current_user

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/contracts", tags=["Contracts"])


def _get_vector_store() -> VectorStoreService:
    return VectorStoreService(
        persist_dir=settings.CHROMA_DIR,
        pinecone_api_key=settings.PINECONE_API_KEY,
        index_name=settings.PINECONE_INDEX_NAME,
        gemini_api_key=settings.GEMINI_API_KEY,
    )


# ──────────────────────────────────────────────────────────────────────────────
# Background pipeline helpers
# ──────────────────────────────────────────────────────────────────────────────

def _progress(contract_id: str, step: str, pct: int) -> None:
    """Write a progress snapshot to the DB. Creates its own session."""
    try:
        with Session(engine) as s:
            c = s.get(Contract, contract_id)
            if c:
                c.processing_step = step
                c.progress_pct = pct
                s.add(c)
                s.commit()
    except Exception as e:
        logger.warning(f"Progress update failed for {contract_id}: {e}")


def _run_pipeline(contract_id: str, file_path: str, file_type: str) -> None:
    """
    Full AI pipeline that runs in a background thread.
    Updates processing_step + progress_pct at every stage.
    """
    try:
        # ── 1. Extract text ────────────────────────────────────────────────
        _progress(contract_id, "Extracting Text", 10)
        if file_type == "PDF":
            pages = extract_text_from_pdf(file_path)
        else:
            pages = extract_text_from_docx(file_path)

        if not pages:
            raise ValueError(
                "No readable text found. The file may be a scanned/image-only PDF."
            )

        full_text = get_full_text(pages)
        page_count = len(pages)

        # ── 2. Adaptive chunking ───────────────────────────────────────────
        _progress(contract_id, "Chunking Document", 22)
        chunks = chunk_text(pages)
        chunk_count = len(chunks)
        logger.info(f"{contract_id}: {page_count} pages → {chunk_count} chunks")

        # ── 3. Vector indexing ─────────────────────────────────────────────
        _progress(contract_id, "Building Search Index", 36)
        _get_vector_store().index_contract(contract_id, chunks)

        # ── 4. Clause detection ────────────────────────────────────────────
        _progress(contract_id, "Detecting Clauses", 52)
        gemini = GeminiService(settings.GEMINI_API_KEY)
        clauses_data = gemini.analyze_clauses(full_text)
        logger.info(f"{contract_id}: {len(clauses_data)} clauses detected")

        # ── 5. Risk analysis ───────────────────────────────────────────────
        _progress(contract_id, "Analyzing Risks", 70)
        risks_data = gemini.analyze_risks(full_text, clauses_data)
        logger.info(f"{contract_id}: {len(risks_data)} risks identified")

        # ── 6. Summary generation ──────────────────────────────────────────
        _progress(contract_id, "Generating Summary", 88)
        summary_data = gemini.generate_summary(full_text)

        # ── 7. Persist everything ──────────────────────────────────────────
        with Session(engine) as s:
            c = s.get(Contract, contract_id)
            if not c:
                logger.error(f"Contract {contract_id} vanished mid-pipeline!")
                return

            c.raw_text = full_text[:100000]
            c.executive_summary = summary_data.get("executive_summary", "")
            c.legal_summary = summary_data.get("legal_summary", "")
            c.status = "completed"
            c.processing_step = "completed"
            c.progress_pct = 100
            c.page_count = page_count
            c.chunk_count = chunk_count
            s.add(c)

            for cl in clauses_data:
                s.add(Clause(
                    contract_id=contract_id,
                    clause_type=cl.get("clause_type", "Other"),
                    extracted_text=str(cl.get("extracted_text", ""))[:2000],
                    explanation=str(cl.get("explanation", ""))[:500],
                    confidence_score=float(cl.get("confidence_score", 0.5)),
                    page_number=int(cl.get("page_number", 1)),
                ))

            for r in risks_data:
                s.add(Risk(
                    contract_id=contract_id,
                    severity=r.get("severity", "Medium"),
                    example_text=str(r.get("example_text", ""))[:1000],
                    reason=str(r.get("reason", ""))[:600],
                    recommendation=str(r.get("recommendation", ""))[:600],
                    page_number=int(r.get("page_number", 1)),
                ))

            s.commit()
        logger.info(f"Contract {contract_id} ✓ pipeline complete")

    except Exception as e:
        logger.error(f"Pipeline failed [{contract_id}]: {e}", exc_info=True)
        try:
            with Session(engine) as s:
                c = s.get(Contract, contract_id)
                if c:
                    c.status = "failed"
                    c.processing_step = "Failed"
                    c.error_message = str(e)[:500]
                    s.add(c)
                    s.commit()
        except Exception as inner:
            logger.error(f"Could not write failed status: {inner}")


# ──────────────────────────────────────────────────────────────────────────────
# POST /api/contracts/ — Upload (202 Accepted, pipeline runs in background)
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/", status_code=202)
async def upload_contract(
    request: Request,
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """
    Saves the file and immediately returns 202 with the new contract record.
    Poll GET /api/contracts/{id}/progress to track AI pipeline progress.
    Restricted to 5 uploads per user (or IP address if anonymous) per day.
    """
    # ── 1. Determine client IP and user_id ──
    x_forwarded_for = request.headers.get("x-forwarded-for")
    if x_forwarded_for:
        client_ip = x_forwarded_for.split(",")[0].strip()
    else:
        client_ip = request.client.host if request.client else "unknown"

    user_id = current_user.get("sub")

    # ── 2. Check upload rate limit (5 uploads per 24 hours) ──
    one_day_ago = datetime.utcnow() - timedelta(days=1)
    
    query = select(Contract).where(Contract.created_at >= one_day_ago)
    if user_id:
        query = query.where(Contract.user_id == user_id)
    else:
        query = query.where(Contract.client_ip == client_ip)
        
    upload_count = session.exec(query).all()

    if len(upload_count) >= 5:
        identifier = f"User {user_id}" if user_id else f"IP {client_ip}"
        logger.warning(f"Rate limit exceeded for {identifier} ({len(upload_count)} uploads in last 24h)")
        raise HTTPException(
            status_code=429,
            detail="Rate limit exceeded. You can upload up to 5 documents per day."
        )

    filename = file.filename or "document"
    ext = os.path.splitext(filename)[1].lower()

    if ext not in (".pdf", ".docx"):
        raise HTTPException(400, detail="Only PDF and DOCX files are supported.")

    file_type = "PDF" if ext == ".pdf" else "DOCX"
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)

    contract = Contract(
        title=title or os.path.splitext(filename)[0],
        file_type=file_type,
        file_path="",
        client_ip=client_ip,
        user_id=user_id,
        status="processing",
        processing_step="Saving File",
        progress_pct=5,
    )
    session.add(contract)
    session.commit()
    session.refresh(contract)

    file_path = os.path.join(settings.UPLOAD_DIR, f"{contract.id}{ext}")
    contract.file_path = file_path
    session.add(contract)
    session.commit()

    content = await file.read()
    with open(file_path, "wb") as f:
        f.write(content)

    logger.info(f"Accepted upload: {contract.id} ({filename}) from {user_id or client_ip}")
    background_tasks.add_task(_run_pipeline, contract.id, file_path, file_type)
    return contract


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/ — List all contracts
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/", response_model=List[Contract])
def list_contracts(
    status: Optional[str] = None,
    file_type: Optional[str] = None,
    sort: Optional[str] = "newest",
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """
    Returns contracts with optional filtering and sorting. Scoped to current user.
    - status: pending | processing | completed | failed
    - file_type: PDF | DOCX
    - sort: newest (default) | oldest | title_asc | title_desc
    """
    user_id = current_user.get("sub")
    query = select(Contract)
    if user_id:
        query = query.where(Contract.user_id == user_id)
    else:
        # Fallback for local development without clerk auth active
        pass

    if status:
        query = query.where(Contract.status == status)
    if file_type:
        query = query.where(Contract.file_type == file_type.upper())

    contracts = session.exec(query).all()

    if sort == "oldest":
        contracts = sorted(contracts, key=lambda c: c.created_at)
    elif sort == "title_asc":
        contracts = sorted(contracts, key=lambda c: c.title.lower())
    elif sort == "title_desc":
        contracts = sorted(contracts, key=lambda c: c.title.lower(), reverse=True)
    else:  # newest (default)
        contracts = sorted(contracts, key=lambda c: c.created_at, reverse=True)

    return contracts


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id} — Single contract
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}", response_model=Contract)
def get_contract(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    user_id = current_user.get("sub")
    if user_id and contract.user_id != user_id:
        raise HTTPException(403, detail="Access denied to this contract.")

    return contract


# ──────────────────────────────────────────────────────────────────────────────
# DELETE /api/contracts/{id} — Delete contract and all related data
# ──────────────────────────────────────────────────────────────────────────────

@router.delete("/{contract_id}")
def delete_contract(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    user_id = current_user.get("sub")
    if user_id and contract.user_id != user_id:
        raise HTTPException(403, detail="Access denied to delete this contract.")

    if contract.file_path and os.path.exists(contract.file_path):
        try:
            os.remove(contract.file_path)
        except OSError as e:
            logger.warning(f"Could not delete file {contract.file_path}: {e}")

    try:
        _get_vector_store().delete_contract(contract_id)
    except Exception as e:
        logger.warning(f"Could not delete vector index for contract {contract_id}: {e}")

    for clause in session.exec(select(Clause).where(Clause.contract_id == contract_id)).all():
        session.delete(clause)
    for risk in session.exec(select(Risk).where(Risk.contract_id == contract_id)).all():
        session.delete(risk)
    for cs in session.exec(select(ChatSession).where(ChatSession.contract_id == contract_id)).all():
        for msg in session.exec(select(Message).where(Message.session_id == cs.id)).all():
            session.delete(msg)
        session.delete(cs)

    session.delete(contract)
    session.commit()
    return {"message": "Contract deleted successfully.", "contract_id": contract_id}

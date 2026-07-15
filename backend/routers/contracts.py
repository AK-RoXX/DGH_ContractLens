"""
Contracts router — handles upload, list, retrieve, and delete operations.
The upload endpoint runs the full AI processing pipeline synchronously.
"""
import os
import logging
from typing import List, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlmodel import Session, select

from config import settings
from database.config import get_session
from database.models import Contract, Clause, Risk
from services.extraction import (
    extract_text_from_pdf,
    extract_text_from_docx,
    chunk_text,
    get_full_text,
)
from services.gemini import GeminiService
from services.vector_store import VectorStoreService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/contracts", tags=["Contracts"])


def _get_gemini() -> GeminiService:
    return GeminiService(settings.GEMINI_API_KEY)


def _get_vector_store() -> VectorStoreService:
    return VectorStoreService(settings.CHROMA_DIR)


# ──────────────────────────────────────────────────────────────────────────────
# POST /api/contracts — Upload + process a contract
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/", status_code=201)
async def upload_contract(
    file: UploadFile = File(...),
    title: Optional[str] = Form(None),
    session: Session = Depends(get_session),
):
    """
    Accepts a PDF or DOCX file, runs the full synchronous AI pipeline:
      1. Save file to disk
      2. Extract text (PyMuPDF / python-docx)
      3. Chunk text and embed via Google text-embedding-004
      4. Index embeddings in ChromaDB
      5. Detect clauses, risks, and generate summaries via Gemini
      6. Persist all results to PostgreSQL

    Returns the created Contract record.
    Note: Processing may take 15–60 seconds depending on contract length.
    """
    filename = file.filename or "document"
    ext = os.path.splitext(filename)[1].lower()

    if ext not in (".pdf", ".docx"):
        raise HTTPException(400, detail="Only PDF and DOCX files are supported.")

    file_type = "PDF" if ext == ".pdf" else "DOCX"

    # 1. Persist file to local uploads directory
    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    contract = Contract(
        title=title or filename,
        file_type=file_type,
        file_path="",  # set after we know the id
        status="processing",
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

    logger.info(f"Saved contract file: {file_path}")

    try:
        # 2. Extract text
        if file_type == "PDF":
            pages = extract_text_from_pdf(file_path)
        else:
            pages = extract_text_from_docx(file_path)

        if not pages:
            raise ValueError("No text could be extracted from the file.")

        full_text = get_full_text(pages)
        chunks = chunk_text(pages)
        logger.info(f"Extracted {len(pages)} pages, {len(chunks)} chunks for {contract.id}")

        # Embed chunks and index in ChromaDB
        # ChromaDB uses its built-in ONNX model (all-MiniLM-L6-v2) automatically
        vector_store = _get_vector_store()
        vector_store.index_contract(contract.id, chunks)
        logger.info(f"Indexed {len(chunks)} chunks for contract {contract.id}")

        # 3. AI analysis (Gemini)
        gemini = _get_gemini()
        logger.info("Running clause detection...")
        clauses_data = gemini.analyze_clauses(full_text)

        logger.info("Running risk analysis...")
        risks_data = gemini.analyze_risks(full_text, clauses_data)

        logger.info("Generating summaries...")
        summary_data = gemini.generate_summary(full_text)

        # 6. Persist to PostgreSQL
        contract.raw_text = full_text[:50000]  # cap at 50k chars for DB storage
        contract.executive_summary = summary_data.get("executive_summary", "")
        contract.legal_summary = summary_data.get("legal_summary", "")
        contract.status = "completed"
        session.add(contract)

        for clause in clauses_data:
            db_clause = Clause(
                contract_id=contract.id,
                clause_type=clause.get("clause_type", "Other"),
                extracted_text=str(clause.get("extracted_text", ""))[:2000],
                explanation=str(clause.get("explanation", ""))[:500],
                confidence_score=float(clause.get("confidence_score", 0.5)),
                page_number=int(clause.get("page_number", 1)),
            )
            session.add(db_clause)

        for risk in risks_data:
            db_risk = Risk(
                contract_id=contract.id,
                severity=risk.get("severity", "Medium"),
                example_text=str(risk.get("example_text", ""))[:1000],
                reason=str(risk.get("reason", ""))[:600],
                recommendation=str(risk.get("recommendation", ""))[:600],
                page_number=int(risk.get("page_number", 1)),
            )
            session.add(db_risk)

        session.commit()
        session.refresh(contract)
        logger.info(f"Contract {contract.id} processing complete.")

    except Exception as e:
        logger.error(f"Processing failed for contract {contract.id}: {e}", exc_info=True)
        contract.status = "failed"
        session.add(contract)
        session.commit()
        raise HTTPException(500, detail=f"Contract processing failed: {str(e)}")

    return contract


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts — List all contracts
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/", response_model=List[Contract])
def list_contracts(session: Session = Depends(get_session)):
    """Returns all contracts ordered by creation date (newest first)."""
    contracts = session.exec(
        select(Contract).order_by(Contract.created_at.desc())
    ).all()
    return contracts


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id} — Get a single contract
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}", response_model=Contract)
def get_contract(contract_id: str, session: Session = Depends(get_session)):
    """Returns a single contract by ID including summaries."""
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")
    return contract


# ──────────────────────────────────────────────────────────────────────────────
# DELETE /api/contracts/{id} — Delete a contract and all associated data
# ──────────────────────────────────────────────────────────────────────────────

@router.delete("/{contract_id}")
def delete_contract(contract_id: str, session: Session = Depends(get_session)):
    """
    Deletes the contract record, all associated clauses/risks/sessions/messages,
    the uploaded file from disk, and the ChromaDB vector collection.
    """
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    # Delete file from disk
    if contract.file_path and os.path.exists(contract.file_path):
        try:
            os.remove(contract.file_path)
        except OSError as e:
            logger.warning(f"Could not delete file {contract.file_path}: {e}")

    # Delete vector store collection
    try:
        vector_store = _get_vector_store()
        vector_store.delete_contract(contract_id)
    except Exception as e:
        logger.warning(f"Could not delete ChromaDB collection: {e}")

    # Cascade delete related DB records
    from database.models import ChatSession, Message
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

"""
Analysis router — clauses, risks, summary, and progress endpoints.
All analysis data is pre-computed by the background pipeline.
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from database.config import get_session
from database.models import Contract, Clause, Risk

router = APIRouter(prefix="/api/contracts", tags=["Analysis"])


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/progress — Lightweight polling endpoint
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/progress")
def get_progress(contract_id: str, session: Session = Depends(get_session)):
    """
    Returns live processing state for a contract.
    Frontend polls this every 2–3 seconds while status == 'processing'.
    """
    c = session.get(Contract, contract_id)
    if not c:
        raise HTTPException(404, detail="Contract not found.")
    return {
        "id":              contract_id,
        "status":          c.status,
        "processing_step": c.processing_step,
        "progress_pct":    c.progress_pct,
        "page_count":      c.page_count,
        "chunk_count":     c.chunk_count,
        "error_message":   c.error_message,
    }


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/clauses
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/clauses", response_model=List[Clause])
def get_clauses(contract_id: str, session: Session = Depends(get_session)):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")
    if contract.status != "completed":
        raise HTTPException(409, detail=f"Contract not yet processed (status: {contract.status}).")

    clauses = session.exec(
        select(Clause)
        .where(Clause.contract_id == contract_id)
        .order_by(Clause.page_number, Clause.confidence_score.desc())
    ).all()
    return clauses


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/risks
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/risks", response_model=List[Risk])
def get_risks(contract_id: str, session: Session = Depends(get_session)):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")
    if contract.status != "completed":
        raise HTTPException(409, detail=f"Contract not yet processed (status: {contract.status}).")

    risks = session.exec(
        select(Risk).where(Risk.contract_id == contract_id)
    ).all()
    severity_order = {"High": 0, "Medium": 1, "Low": 2}
    return sorted(risks, key=lambda r: severity_order.get(r.severity, 3))


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/summary
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/summary")
def get_summary(contract_id: str, session: Session = Depends(get_session)):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")
    if contract.status != "completed":
        raise HTTPException(409, detail=f"Contract not yet processed (status: {contract.status}).")

    return {
        "contract_id":       contract_id,
        "executive_summary": contract.executive_summary,
        "legal_summary":     contract.legal_summary,
    }

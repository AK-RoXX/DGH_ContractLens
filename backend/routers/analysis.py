"""
Analysis router — clauses, risks, summary, and progress endpoints.
All analysis data is pre-computed by the background pipeline.
Ensures document requests are scoped by Clerk JWT token authentication.
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException, status
from sqlmodel import Session, select

from database.config import get_session
from database.models import Contract, Clause, Risk
from services.auth import get_current_user

router = APIRouter(prefix="/api/contracts", tags=["Analysis"])


def _verify_ownership(contract: Contract, current_user: dict) -> None:
    """Verifies that the contract belongs to the current user."""
    user_id = current_user.get("sub")
    if user_id and contract.user_id != user_id:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Access denied to this contract analysis.",
        )


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/progress — Lightweight polling endpoint
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/progress")
def get_progress(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    """
    Returns live processing state for a contract.
    Frontend polls this every 2–3 seconds while status == 'processing'.
    """
    c = session.get(Contract, contract_id)
    if not c:
        raise HTTPException(404, detail="Contract not found.")

    _verify_ownership(c, current_user)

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
def get_clauses(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    _verify_ownership(contract, current_user)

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
def get_risks(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    _verify_ownership(contract, current_user)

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
def get_summary(
    contract_id: str,
    session: Session = Depends(get_session),
    current_user: dict = Depends(get_current_user),
):
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    _verify_ownership(contract, current_user)

    if contract.status != "completed":
        raise HTTPException(409, detail=f"Contract not yet processed (status: {contract.status}).")

    return {
        "contract_id":       contract_id,
        "executive_summary": contract.executive_summary,
        "legal_summary":     contract.legal_summary,
    }

"""
Analysis router — read-only endpoints for clauses, risks, and summaries.
All data is pre-computed during the upload pipeline and served directly from PostgreSQL.
"""
from typing import List
from fastapi import APIRouter, Depends, HTTPException
from sqlmodel import Session, select

from database.config import get_session
from database.models import Contract, Clause, Risk

router = APIRouter(prefix="/api/contracts", tags=["Analysis"])


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/clauses
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/clauses", response_model=List[Clause])
def get_clauses(contract_id: str, session: Session = Depends(get_session)):
    """
    Returns all detected legal clauses for a contract,
    ordered by page number and confidence score.
    """
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    if contract.status != "completed":
        raise HTTPException(
            409,
            detail=f"Contract is not yet processed (status: {contract.status}).",
        )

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
    """
    Returns all identified risks for a contract,
    ordered by severity (High → Medium → Low).
    """
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    if contract.status != "completed":
        raise HTTPException(
            409,
            detail=f"Contract is not yet processed (status: {contract.status}).",
        )

    risks = session.exec(
        select(Risk).where(Risk.contract_id == contract_id)
    ).all()

    # Sort by severity priority
    severity_order = {"High": 0, "Medium": 1, "Low": 2}
    risks_sorted = sorted(risks, key=lambda r: severity_order.get(r.severity, 3))
    return risks_sorted


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/contracts/{id}/summary
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{contract_id}/summary")
def get_summary(contract_id: str, session: Session = Depends(get_session)):
    """Returns the executive and legal summaries for a contract."""
    contract = session.get(Contract, contract_id)
    if not contract:
        raise HTTPException(404, detail="Contract not found.")

    if contract.status != "completed":
        raise HTTPException(
            409,
            detail=f"Contract is not yet processed (status: {contract.status}).",
        )

    return {
        "contract_id": contract_id,
        "executive_summary": contract.executive_summary,
        "legal_summary": contract.legal_summary,
    }

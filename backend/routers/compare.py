"""
Contract comparison router.
Compares two contract versions (V1 vs V2) using difflib + Gemini semantic analysis.
Returns 202 immediately; comparison runs in background.
"""
import json
import logging
from typing import List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from config import settings
from database.config import get_session, engine
from database.models import Contract, ContractComparison
from services.comparison import run_comparison
from services.gemini import GeminiService

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api/compare", tags=["Comparison"])


class CreateComparisonRequest(BaseModel):
    contract_v1_id: str
    contract_v2_id: str


# ──────────────────────────────────────────────────────────────────────────────
# Background comparison task
# ──────────────────────────────────────────────────────────────────────────────

def _run_comparison_task(comparison_id: str, v1_text: str, v2_text: str) -> None:
    """Runs the full diff + semantic analysis in a background thread."""
    try:
        gemini = GeminiService(settings.GEMINI_API_KEY)
        results = run_comparison(comparison_id, v1_text, v2_text, gemini)

        with Session(engine) as s:
            comp = s.get(ContractComparison, comparison_id)
            if comp:
                comp.status             = "completed"
                comp.diff_summary       = results["diff_summary"]
                comp.semantic_analysis  = results["semantic_analysis"]
                comp.obligation_changes = results["obligation_changes"]
                comp.clause_delta       = results["clause_delta"]
                comp.risk_delta         = results["risk_delta"]
                s.add(comp)
                s.commit()
        logger.info(f"Comparison {comparison_id} complete")

    except Exception as e:
        logger.error(f"Comparison {comparison_id} failed: {e}", exc_info=True)
        try:
            with Session(engine) as s:
                comp = s.get(ContractComparison, comparison_id)
                if comp:
                    comp.status        = "failed"
                    comp.error_message = str(e)[:500]
                    s.add(comp)
                    s.commit()
        except Exception as inner:
            logger.error(f"Could not write comparison failure: {inner}")


# ──────────────────────────────────────────────────────────────────────────────
# POST /api/compare/ — Create a comparison (202 Accepted)
# ──────────────────────────────────────────────────────────────────────────────

@router.post("/", status_code=202)
def create_comparison(
    body: CreateComparisonRequest,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
):
    """
    Starts a background comparison between two completed contracts.
    Returns immediately with a comparison record. Poll GET /api/compare/{id}.
    """
    v1 = session.get(Contract, body.contract_v1_id)
    v2 = session.get(Contract, body.contract_v2_id)

    if not v1:
        raise HTTPException(404, detail="Contract V1 not found.")
    if not v2:
        raise HTTPException(404, detail="Contract V2 not found.")
    if v1.status != "completed":
        raise HTTPException(409, detail="Contract V1 is not fully processed.")
    if v2.status != "completed":
        raise HTTPException(409, detail="Contract V2 is not fully processed.")
    if not v1.raw_text or not v2.raw_text:
        raise HTTPException(422, detail="One or both contracts have no extracted text.")

    comp = ContractComparison(
        contract_v1_id=body.contract_v1_id,
        contract_v2_id=body.contract_v2_id,
        status="processing",
    )
    session.add(comp)
    session.commit()
    session.refresh(comp)

    background_tasks.add_task(_run_comparison_task, comp.id, v1.raw_text, v2.raw_text)
    logger.info(f"Queued comparison {comp.id}: {v1.title} vs {v2.title}")
    return comp


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/compare/{id} — Get a single comparison result
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/{comparison_id}")
def get_comparison(comparison_id: str, session: Session = Depends(get_session)):
    comp = session.get(ContractComparison, comparison_id)
    if not comp:
        raise HTTPException(404, detail="Comparison not found.")

    # Enrich with contract titles
    v1 = session.get(Contract, comp.contract_v1_id)
    v2 = session.get(Contract, comp.contract_v2_id)

    result = comp.model_dump()
    result["v1_title"] = v1.title if v1 else "Unknown"
    result["v2_title"] = v2.title if v2 else "Unknown"
    result["v1_file_type"] = v1.file_type if v1 else ""
    result["v2_file_type"] = v2.file_type if v2 else ""

    # Parse JSON fields for convenience
    for field in ("diff_summary", "obligation_changes", "clause_delta", "risk_delta"):
        raw = result.get(field)
        if raw:
            try:
                result[field] = json.loads(raw)
            except Exception:
                pass

    return result


# ──────────────────────────────────────────────────────────────────────────────
# GET /api/compare/ — List all comparisons (newest first)
# ──────────────────────────────────────────────────────────────────────────────

@router.get("/", response_model=List[ContractComparison])
def list_comparisons(session: Session = Depends(get_session)):
    comparisons = session.exec(
        select(ContractComparison).order_by(ContractComparison.created_at.desc())
    ).all()
    return comparisons

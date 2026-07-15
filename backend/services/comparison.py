"""
Contract text comparison service.
Layer 1: difflib-based exact text diff (fast, no API calls).
Layer 2: Gemini semantic analysis (obligation changes, risk delta, clause changes).
"""
import difflib
import json
import logging
from typing import Dict

logger = logging.getLogger(__name__)


def compute_text_diff(text_v1: str, text_v2: str) -> Dict:
    """
    Computes a line-by-line unified diff between two contract texts.
    Returns structured stats for both display and Gemini context injection.
    """
    lines_v1 = text_v1.splitlines(keepends=True)
    lines_v2 = text_v2.splitlines(keepends=True)

    diff = list(difflib.unified_diff(
        lines_v1, lines_v2,
        fromfile="Contract V1",
        tofile="Contract V2",
        lineterm="",
        n=2,  # context lines
    ))

    added   = [l[1:].strip() for l in diff if l.startswith("+") and not l.startswith("+++")]
    removed = [l[1:].strip() for l in diff if l.startswith("-") and not l.startswith("---")]

    # Filter out blank lines from counts
    added   = [l for l in added if l]
    removed = [l for l in removed if l]

    # Compute a similarity ratio (0.0 = completely different, 1.0 = identical)
    matcher = difflib.SequenceMatcher(None, text_v1, text_v2)
    similarity = round(matcher.ratio() * 100, 1)

    return {
        "added_count":    len(added),
        "removed_count":  len(removed),
        "similarity_pct": similarity,
        "added_sample":   added[:15],
        "removed_sample": removed[:15],
        "diff_lines":     diff[:300],  # first 300 diff lines for display
    }


def run_comparison(
    contract_id: str,
    v1_text: str,
    v2_text: str,
    gemini_service,
) -> Dict:
    """
    Full comparison pipeline:
      1. Text diff (difflib)
      2. Gemini semantic analysis

    Returns all fields needed to populate ContractComparison columns.
    """
    logger.info(f"Running text diff for comparison {contract_id}")
    diff_stats = compute_text_diff(v1_text, v2_text)

    logger.info(f"Running Gemini semantic comparison — similarity: {diff_stats['similarity_pct']}%")
    semantic = gemini_service.compare_contracts(v1_text, v2_text, diff_stats)

    return {
        "diff_summary":       json.dumps(diff_stats),
        "semantic_analysis":  semantic.get("semantic_summary", ""),
        "obligation_changes": json.dumps(semantic.get("obligation_changes", [])),
        "clause_delta":       json.dumps(semantic.get("clause_delta", {})),
        "risk_delta":         json.dumps(semantic.get("risk_delta", {})),
    }

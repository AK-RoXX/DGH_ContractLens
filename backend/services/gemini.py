"""
Gemini AI service — uses the official google-genai SDK (v1+).
Covers:
  - text-embedding-004: chunk & query embeddings for RAG
  - gemini-2.5-flash: clause detection, risk analysis, summarization, chat
"""
import json
import logging
from typing import List, Dict, Any, Optional

from google import genai
from google.genai import types

logger = logging.getLogger(__name__)

LLM_MODEL = "gemini-2.5-flash"

CLAUSE_TYPES = [
    "Confidentiality", "Indemnity", "Termination", "Governing Law",
    "Payment Terms", "Intellectual Property", "Force Majeure",
    "Non-Compete", "Limitation of Liability", "Warranty",
    "Arbitration", "Dispute Resolution", "Other",
]


class GeminiService:
    """
    Stateless service wrapping the Google Gen AI SDK for all LLM + embedding calls.
    Configure once at startup; reuse across requests.
    """

    def __init__(self, api_key: str):
        self.client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(api_version="v1"),
        )

    # ──────────────────────────────────────────────────────────────────────
    # AI Analysis
    # ──────────────────────────────────────────────────────────────────────

    def analyze_clauses(self, full_text: str) -> List[Dict]:
        """
        Identifies and classifies key legal clauses in the contract text.

        Returns:
            List of clause dicts: clause_type, extracted_text, explanation,
            confidence_score, page_number.
        """
        clause_types_str = ", ".join(CLAUSE_TYPES)
        prompt = f"""You are an expert legal analyst. Carefully read the contract below and identify ALL key legal clauses.

Return a JSON array. Each element must have these exact keys:
- "clause_type": one of [{clause_types_str}]
- "extracted_text": the verbatim clause text from the contract (max 600 characters)
- "explanation": plain-English explanation of what this clause means (max 250 characters)
- "confidence_score": float 0.0–1.0 indicating how confident you are in the classification
- "page_number": integer page number where this clause appears (use 1 if unknown)

Rules:
- Return ONLY the raw JSON array, no markdown code blocks, no explanation text.
- Include at minimum 5 clauses if present.
- If a clause type appears multiple times, include each occurrence as a separate entry.

CONTRACT TEXT:
{full_text[:80000]}
"""
        return self._call_json(prompt, fallback=[])

    def analyze_risks(self, full_text: str, clauses: List[Dict]) -> List[Dict]:
        """
        Identifies legal risks based on the contract text and extracted clauses.

        Returns:
            List of risk dicts: severity, example_text, reason,
            recommendation, page_number.
        """
        clauses_json = json.dumps(clauses[:25], indent=2)
        prompt = f"""You are a legal risk analyst specializing in contract review. Analyze the contract text and the identified clauses below to find legal risks and vulnerabilities.

Return a JSON array of risks. Each element must have:
- "severity": one of ["High", "Medium", "Low"]
- "example_text": the risky clause or provision (max 400 characters)
- "reason": why this is a legal risk (max 300 characters)
- "recommendation": specific actionable suggestion to mitigate the risk (max 300 characters)
- "page_number": integer (use 1 if unknown)

Rules:
- Identify 5–15 distinct risks.
- Order by severity: High first, then Medium, then Low.
- Return ONLY the raw JSON array, no markdown.

IDENTIFIED CLAUSES:
{clauses_json}

CONTRACT TEXT (first 40 000 chars):
{full_text[:40000]}
"""
        return self._call_json(prompt, fallback=[])

    def generate_summary(self, full_text: str) -> Dict[str, str]:
        """
        Generates executive and legal summaries for the contract.

        Returns:
            Dict with "executive_summary" and "legal_summary" keys.
        """
        prompt = f"""You are a senior legal counsel. Read the following contract and produce two summaries.

Return a JSON object with exactly these keys:
- "executive_summary": 3–5 sentences. Non-technical summary for business stakeholders covering: what the contract is, key parties, main purpose, and any standout terms.
- "legal_summary": 6–10 sentences. Detailed legal summary covering key provisions, obligations, notable risks, jurisdiction, and termination conditions.

Return ONLY the raw JSON object, no markdown.

CONTRACT TEXT:
{full_text[:80000]}
"""
        result = self._call_json(
            prompt,
            fallback={"executive_summary": "", "legal_summary": ""},
        )
        if isinstance(result, list) and result:
            return result[0]
        return result if isinstance(result, dict) else {"executive_summary": "", "legal_summary": ""}

    def chat_with_context(
        self,
        chunks: List[Dict],
        history: List[Dict],
        query: str,
        clauses: Optional[List[Dict]] = None,
        risks: Optional[List[Dict]] = None,
    ) -> Dict[str, Any]:
        """
        Answers a user's question about the contract using retrieved RAG chunks
        and pre-computed database findings (clauses and risks).

        Args:
            chunks: Top-K chunks from similarity search.
            history: List of {"sender": "user"|"ai", "content": str} messages.
            query: The user's current question.
            clauses: Optional list of pre-computed Clause dictionaries.
            risks: Optional list of pre-computed Risk dictionaries.

        Returns:
            Dict with "answer" (str) and "citations" (list of dicts).
        """
        context_parts = []
        for i, chunk in enumerate(chunks):
            page = chunk["metadata"].get("page_number", "?")
            context_parts.append(f"[Source {i+1} — Page {page}]:\n{chunk['document']}")
        context = "\n\n".join(context_parts)

        # ── Format pre-computed context from database ──
        db_context_parts = []
        if clauses:
            db_context_parts.append("IDENTIFIED CLAUSES IN CONTRACT:")
            for c in clauses[:25]:
                db_context_parts.append(
                    f"- Type: {c.get('clause_type')} (Page {c.get('page_number')})\n"
                    f"  Text: {c.get('extracted_text')}\n"
                    f"  Explanation: {c.get('explanation')}"
                )
        if risks:
            db_context_parts.append("IDENTIFIED LEGAL RISKS & MITIGATIONS:")
            for r in risks[:25]:
                db_context_parts.append(
                    f"- Severity: {r.get('severity')} (Page {r.get('page_number')})\n"
                    f"  Risky Text: {r.get('example_text')}\n"
                    f"  Reason: {r.get('reason')}\n"
                    f"  Recommendation: {r.get('recommendation')}"
                )
        db_context = "\n\n".join(db_context_parts)

        history_text = "\n".join(
            f"{'User' if m['sender'] == 'user' else 'Assistant'}: {m['content']}"
            for m in history[-6:]
        )

        prompt = f"""You are ContractLens AI, an expert legal assistant. Answer the user's question based on the contract excerpts and the pre-computed analysis provided below.

Instructions:
- Cite sources using their label, e.g. [Source 1 — Page 3] for contract excerpts.
- If the answer cannot be found in the excerpts or pre-computed analysis, say: "I could not find this information in the contract."
- Be precise and concise. Do not hallucinate content.

RETRIEVED CONTRACT EXCERPTS:
{context}

PRE-COMPUTED CONTRACT ANALYSIS FINDINGS (CLAUSES & RISKS):
{db_context}

CONVERSATION HISTORY:
{history_text}

USER QUESTION: {query}

Answer:"""

        try:
            response = self.client.models.generate_content(
                model=LLM_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    max_output_tokens=4096,
                ),
            )
            answer = response.text.strip()

            citations = [
                {
                    "source_label": f"Source {i+1}",
                    "page_number": c["metadata"].get("page_number", 1),
                    "text_snippet": c["document"][:250],
                }
                for i, c in enumerate(chunks)
            ]

            return {"answer": answer, "citations": citations}

        except Exception as e:
            logger.error(f"Chat error: {e}")
            return {
                "answer": "I encountered an error processing your question. Please try again.",
                "citations": [],
            }

    def compare_contracts(
        self,
        text_v1: str,
        text_v2: str,
        diff_stats: Dict,
    ) -> Dict:
        """
        Semantic comparison of two contract versions.
        Uses diff stats for context and full texts for deep analysis.

        Returns dict with: semantic_summary, obligation_changes, clause_delta, risk_delta.
        """
        added_sample   = "\n".join(diff_stats.get("added_sample", [])[:8])
        removed_sample = "\n".join(diff_stats.get("removed_sample", [])[:8])

        prompt = f"""You are a senior legal expert specializing in contract version comparison.

Compare Contract V1 with Contract V2 below and identify legal changes.

Text diff statistics:
- Lines added in V2: {diff_stats.get('added_count', 0)}
- Lines removed from V1: {diff_stats.get('removed_count', 0)}
- Overall similarity: {diff_stats.get('similarity_pct', 0)}%

Newly added content in V2 (sample):
{added_sample}

Removed content from V1 (sample):
{removed_sample}

CONTRACT V1 (first 15 000 chars):
{text_v1[:15000]}

CONTRACT V2 (first 15 000 chars):
{text_v2[:15000]}

Return a JSON object with exactly these keys:
- "semantic_summary": 3–5 sentences summarising the key legal changes from V1 to V2
- "obligation_changes": array of objects, each with {{"change_type": "added|removed|modified", "description": "...", "impact": "High|Medium|Low"}}
- "clause_delta": {{"added": [list of clause type names], "removed": [list], "modified": [list]}}
- "risk_delta": {{"new_high_risks": int, "new_medium_risks": int, "resolved_risks": int, "overall_assessment": "More Favorable|Less Favorable|Neutral"}}

Return ONLY the raw JSON object, no markdown.
"""

        fallback = {
            "semantic_summary": "Comparison analysis is unavailable.",
            "obligation_changes": [],
            "clause_delta": {"added": [], "removed": [], "modified": []},
            "risk_delta": {"new_high_risks": 0, "new_medium_risks": 0, "resolved_risks": 0, "overall_assessment": "Neutral"},
        }
        result = self._call_json(prompt, fallback=fallback)
        return result if isinstance(result, dict) else fallback

    # ──────────────────────────────────────────────────────────────────────
    # Internal helpers
    # ──────────────────────────────────────────────────────────────────────

    def _call_json(self, prompt: str, fallback: Any) -> Any:
        """
        Calls the LLM and parses the response as JSON.
        Strips markdown code fences if present.
        """
        try:
            response = self.client.models.generate_content(
                model=LLM_MODEL,
                contents=prompt,
                config=types.GenerateContentConfig(
                    temperature=0.1,
                    max_output_tokens=16384,
                ),
            )
            raw = response.text.strip()

            # Strip markdown code blocks: ```json ... ``` or ``` ... ```
            if raw.startswith("```"):
                raw = raw.split("```")[1]
                if raw.startswith("json"):
                    raw = raw[4:]
                raw = raw.strip()

            return json.loads(raw)

        except json.JSONDecodeError as e:
            logger.error(f"JSON parse error from Gemini: {e}")
            return fallback
        except Exception as e:
            logger.error(f"Gemini API error: {e}")
            return fallback

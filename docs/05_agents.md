# Agent Specifications

This document defines the roles, inputs, outputs, tooling, and failure handlers for the 9 specialized agents in the ContractLens AI orchestrator.

---

## 1. OCR Agent
- **Responsibilities**: Detect scanned pages, extract raw text, identify formatting layout, and reconstruct text sections.
- **Inputs**: Raw file payload (PDF/DOCX) from storage.
- **Outputs**: Plain clean text, structural layout metadata.
- **Tools**: Tesseract OCR, Unstructured, PyMuPDF.
- **Failure Cases**:
  - *Garbled OCR text (low quality scans)*: Fall back to image preprocessing (binarization, contrast enhancement) and trigger a secondary OCR run; flag low-confidence pages in the database.

---

## 2. Chunking Agent
- **Responsibilities**: Segregate raw text into semantically cohesive blocks, generate embeddings, and upload to the vector store.
- **Inputs**: Cleaned text + layout metadata.
- **Outputs**: Database references, vector mapping coordinates in Pinecone/Qdrant.
- **Tools**: LangChain RecursiveCharacterTextSplitter / SemanticChunker, BAAI BGE-M3 Model.
- **Failure Cases**:
  - *Extremely long clauses*: Force split at nearest sentence boundary and append continuity headers to both chunks to retain context.

---

## 3. Clause Detection Agent
- **Responsibilities**: Locate, classify, and isolate specific key legal provisions in the document.
- **Inputs**: Contract chunks and headings.
- **Outputs**: List of detected clauses, containing:
  - `clause_type` (Confidentiality, Indemnity, Termination, Governing Law, Payment, Intellectual Property, Force Majeure, Non-Compete)
  - `extracted_text`
  - `page_number`
  - `confidence_score`
  - `explanation`
- **Tools**: Claude 4 / Gemini 2.5 Flash, structured Pydantic parser.
- **Failure Cases**:
  - *Ambiguous or missing clause*: Flag as "Undetected/Review Required" if the confidence score drops below 0.70.

---

## 4. Risk Analysis Agent
- **Responsibilities**: Assess contract sections for high, medium, and low liabilities, and flag missing mandatory clauses.
- **Inputs**: Extracted clauses, default legal rulesets.
- **Outputs**: Organized risk records containing:
  - `severity` (`High`, `Medium`, `Low`)
  - `example_text`
  - `reason`
  - `recommendation`
- **Tools**: Claude 4, Prompt template containing strict validation rules.
- **Failure Cases**:
  - *Hallucinated risks*: The agent must cite the exact clause database ID and text. Chunks without corresponding IDs are discarded.

---

## 5. Compliance Agent
- **Responsibilities**: Audit the contract text against corporate policies and legal frameworks (GDPR, HIPAA, PCI-DSS, Employment standards).
- **Inputs**: Cleaned contract chunks, target compliance checklist rules.
- **Outputs**: Violation flags, risk score, recommended corrective actions.
- **Tools**: Gemini 2.5 Flash, LangChain Evaluator.
- **Failure Cases**:
  - *Conflicting legal rules*: Apply the most conservative constraint and trigger an automated warning for manual legal override.

---

## 6. Comparison Agent
- **Responsibilities**: Analyze structural and text differences between two versions (V1 vs. V2) of a contract.
- **Inputs**: Chunks from Contract V1, chunks from Contract V2.
- **Outputs**: List of changes:
  - `added_clauses`
  - `deleted_clauses`
  - `changed_obligations`
- **Tools**: Python `diff-match-patch`, Claude 4 (semantic diff evaluation).
- **Failure Cases**:
  - *Complete re-formatting*: If files have zero paragraph alignment, perform a semantic matching lookup via embeddings instead of simple text diffing.

---

## 7. Negotiation Agent
- **Responsibilities**: Suggest revisions and draft redlines to mitigate highlighted risks.
- **Inputs**: Risk items from the Risk Analysis Agent.
- **Outputs**: `alternative_wording` suggestions (e.g., Suggesting "Cap liability to 1x contract value" instead of "Unlimited liability").
- **Tools**: Claude 4 (instructed with negotiation playbook).
- **Failure Cases**:
  - *Over-aggressive wording*: Fall back to a standard set of pre-approved fallback clauses stored in the database.

---

## 8. Citation Agent
- **Responsibilities**: Correlate answers generated during chat or summaries with precise source locations.
- **Inputs**: LLM raw outputs, matching chunk contexts, and metadata tags.
- **Outputs**: Verified response text + structured citations (`page_number`, `paragraph_number`, `sentence_range`).
- **Tools**: LangChain custom citation retriever parser.
- **Failure Cases**:
  - *Mismatched references*: If the citation text does not match the chunk database content exactly, strip the citation tag and request the orchestrator to perform another retrieval iteration.

---

## 9. Report Agent
- **Responsibilities**: Consolidate outputs from all agents and compile them into a unified, formatted document.
- **Inputs**: Extraction logs, risk findings, compliance audits, negotiation suggestions.
- **Outputs**: Polished Markdown reports, PDF blobs, and DOCX files.
- **Tools**: Python `reportlab` (PDF), Python `docx` (Word templates).
- **Failure Cases**:
  - *Layout overflow or empty tables*: Apply strict page-budget layouts, truncate empty fields, and log a warning trace in OpenTelemetry.
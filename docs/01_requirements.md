# Functional and Non-Functional Requirements

This document outlines the detailed functional and non-functional requirements for the ContractLens AI application, based on the specifications.

---

## 1. Functional Requirements

### 1.1 Authentication & Authorization
- **Authentication Provider**: Integrate Clerk for user sign-up, sign-in, and session management.
- **Role-Based Access Control (RBAC)**: Support roles such as Administrator, Legal Reviewer, and Viewer.
- **Organization Support**: Enable multi-tenant organization workspaces, allowing members to share contracts, projects, and reports securely.

### 1.2 Document Management (Upload & Storage)
- **Supported Formats**: Support PDF and DOCX files.
- **Storage Backend**: Securely upload and store original contracts in Supabase Storage.
- **Version Control**: Allow multiple versions of the same contract (e.g., V1, V2) to be grouped and compared under a single project context.

### 1.3 AI Pipeline & OCR
- **Automatic OCR Detection**: Automatically detect scanned PDFs and extract text using an OCR pipeline.
- **Text Extraction Tools**: Utilize Unstructured, PyMuPDF, and Tesseract for layout-aware text extraction.
- **Text Cleaning**: Strip artifacts and clean extracted text to prepare for semantic analysis.

### 1.4 AI Clause Extraction
- **Target Clauses**: Automatically extract key clauses:
  - Confidentiality / Non-Disclosure
  - Indemnity & Liability Cap
  - Termination & Renewal terms
  - Governing Law & Jurisdiction
  - Payment Terms & Schedules
  - Intellectual Property (IP) Ownership
  - Force Majeure
  - Non-Compete / Non-Solicitation
- **Extraction Schema**: Each extracted clause must output:
  - **Clause Text**: The exact snippet from the document.
  - **Location Reference**: Page, paragraph, and sentence identifiers.
  - **Confidence Score**: The model's confidence in the classification.
  - **Explanation**: A short explanation of the clause's meaning.

### 1.5 Risk Detection & Analysis
- **Categorization**: Classify risks into High, Medium, and Low severity.
- **Key Risk Scenarios**:
  - *High Risk*: Unlimited liability, auto-renewal without termination rights, missing IP transfer clauses, missing or unilateral termination clauses.
  - *Medium Risk*: Unfavorable payment terms (e.g., Net 90), complex governing laws, wide non-compete clauses.
- **Actionable Outputs**: For each risk, output the risk score, the reasoning, and a specific recommendation to mitigate it.

### 1.6 Version Comparison
- **Visual Diff**: Highlight changes (added clauses, deleted clauses, modified obligations) between two versions of a contract.
- **Semantic Analysis**: Highlight not just text differences, but changes in legal obligations and liability shifts.

### 1.7 Negotiation Suggestions
- **Alternative Language**: Recommend alternative wording to mitigate risks.
  - *Example*: Suggest capping liability to contract value instead of agreeing to unlimited liability.

### 1.8 Retrieval-Augmented Generation (RAG) & Chat
- **Searchable Index**: Index extracted chunks into a Pinecone or Qdrant vector database.
- **Interactive Chat**: Provide a conversational interface where users can query contracts (e.g., "What penalties exist?", "Can I terminate?").
- **Strict Citations**: Every AI response must cite the specific page, paragraph, and sentence from the source contract.

### 1.9 Reports & Export
- **Summary Categories**: Generate:
  - **Executive Summary**: A high-level overview for senior management.
  - **Business Summary**: Key commercial terms, schedules, and obligations.
  - **Legal Summary**: Analysis of liability, risk, compliance, and governance.
- **Exporting Options**: Download reports in professional, formatted PDF and DOCX documents.

### 1.10 Dashboard & Analytics
- **Contract Workspace**: List recent contracts and upload queue.
- **AI Risk Heatmap**: Visual chart illustrating the distribution and severity of risks across contracts.
- **Clause Distribution**: Graphical breakdown of the types of clauses extracted.
- **Contract Timeline**: visual tracking of milestones, auto-renewals, and termination deadlines.
- **Agent Execution Logs**: Live log showing the status and steps of the agent orchestration pipeline (e.g., OCR, chunking, analysis).

---

## 2. Non-Functional Requirements

### 2.1 Reliability & Fault Tolerance
- **Agent Failures**: The agent orchestrator must gracefully handle individual agent failures (e.g., retry on LLM rate limits, fall back to default summaries if a compliance check fails).
- **OCR Fallbacks**: If Unstructured fails, fall back to PyMuPDF, and finally OCR.

### 2.2 Security & Compliance
- **Data Protection**: Ensure documents are isolated between organizations.
- **PII Redaction**: (Optional/Preferred) Redact sensitive personal data before sending chunks to external LLMs.

### 2.3 Performance & Scalability
- **Asynchronous Processing**: Process uploads in the background using Celery/Redis queue, preventing API timeouts.
- **Response Times**: Return search responses within 2 seconds; run background agent pipeline in under 2 minutes for a standard 20-page contract.
- **Monitoring**: Real-time tracing and monitoring using LangSmith, OpenTelemetry, Prometheus, and Grafana.
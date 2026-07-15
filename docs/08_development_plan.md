# Development Plan

This document details the 4-week development roadmap for the design, execution, testing, and deployment of ContractLens AI.

---

## Week 1: Foundation (Authentication, Database, Upload)

Focus on launching the repository structure, setting up the basic data structures, and enabling secure storage.

### Goals
- **Repository Setup**: Initialize standard multi-directory layout (frontend, backend, shared docs).
- **Authentication Gateway**: Set up Clerk on the frontend, establish user/org routing hooks, and implement token verification middleware in FastAPI.
- **Database Architecture**: Run Initial migrations with Alembic to establish relational PostgreSQL schema on Neon. Implement repository pattern in python backend.
- **File Upload Handler**: Implement `POST /contracts` to pipe uploaded PDF/DOCX binaries to Supabase Storage buckets, and create initial status records in database.

### Deliverables
- Fully authenticated Next.js landing and login portals.
- Functional upload endpoint backing up file content into Supabase Storage.
- Structured database tables tracking organizations, projects, and documents.

---

## Week 2: Processing Pipeline (OCR, Embeddings, Vector DB)

Build the extraction pipeline and connect the semantic indexing engine.

### Goals
- **Text Extraction Engine**: Integrate PyMuPDF for digital parsing and configure Tesseract container wrapper for scanned text OCR.
- **Layout-Aware Parsing**: Implement Unstructured layouts handler to clean text from tables and list formatting.
- **Semantic Chunking Service**: Write the recursive splitter logic mapping text into page and paragraph-bound chunks.
- **Vector Index Synchronization**: Setup BAAI BGE-M3 embedding client. Initialize Pinecone/Qdrant collection and code vector indexing pipeline.

### Deliverables
- Background worker script (using Celery/Redis) receiving uploads and indexing them.
- Vector store collection populated with contract dense embeddings.
- Precise chunk mappings matching database records.

---

## Week 3: Intelligent Logic (Orchestrator, Agents, Chat, Reports)

Implement the multi-agent graph logic and the user retrieval portals.

### Goals
- **LangGraph Orchestrator**: Model the agent flow (User -> API -> Orchestrator -> specialized agents -> Citations/Reviewer -> Output).
- **Specialized Agents**: Code prompt templates and schemas for Clause, Risk, Compliance, Comparison, and Negotiation agents.
- **RAG Retrieve & Chat**: Write the FastAPI `/chat` endpoint utilizing hybrid search (dense + sparse keyword) and enforce strict citation output parsing.
- **PDF/DOCX Generator**: Build PDF template generator (`reportlab`) and Word output converter (`python-docx`).

### Deliverables
- Working agent graph successfully parsing legal clauses and flagging high/medium/low severity liabilities.
- Split-screen Chat interface showing PDF beside conversational pane with functional citation scroll highlights.
- Printable PDF risk report downloads.

---

## Week 4: Production Readiness (Deployment, Testing, CI/CD)

Rigorous verification, metrics collection, and deployment orchestration.

### Goals
- **Unit and Integration Testing**: Write pytest scripts for endpoints, mocking LLM prompts, and test component render snapshots on frontend.
- **CI/CD Pipeline**: Write GitHub Actions workflows to auto-lint codebase, build docker images, and execute tests.
- **Cloud Deployments**: Deploy Next.js to Vercel. Deploy FastAPI gateway and celery workers to Railway. Configure production Neon PostgreSQL and Pinecone production vector databases.
- **Production Monitoring**: Instrument OpenTelemetry hooks. Connect LangSmith trace dashboards, and expose Prometheus/Grafana service telemetry monitors.

### Deliverables
- Production-grade live URL running the entire platform.
- Zero-downtime deployment pipelines.
- Complete performance monitoring console.
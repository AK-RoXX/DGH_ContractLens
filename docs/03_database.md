# Database Schema & Principles

This document defines the schema structure and development principles for the ContractLens AI relational database (Neon PostgreSQL).

---

## 1. Database Principles

- **Abstract Data Access**: Abstract database queries behind a service/repository pattern layer in the FastAPI backend.
- **Strong Typing**: Ensure database schemas are fully typed using Python type hinting and ORM declarations (e.g., SQLAlchemy or SQLModel).
- **No SQL in UI / Direct Controllers**: Keep SQL and query syntax out of UI components and REST endpoints.
- **Migrations**: Version-control all changes using Alembic migrations.
- **Security & Parameterization**: Always use parameterized queries or ORM abstractions to prevent SQL injection.
- **Swappability**: Abstract the database provider interface so backend engine implementations remain swappable (e.g., local PostgreSQL vs. serverless Neon).

---

## 2. Relational Schema Diagram

```mermaid
erDiagram
    Users ||--o{ OrganizationMembers : belongs_to
    Organizations ||--o{ OrganizationMembers : has
    Organizations ||--o{ Projects : owns
    Projects ||--o{ Contracts : contains
    Contracts ||--o{ ContractChunks : split_into
    ContractChunks ||--o{ Embeddings : matches
    Contracts ||--o{ Clauses : contains
    Contracts ||--o{ Risks : contains
    Contracts ||--o{ Reports : produces
    Projects ||--o{ ChatSessions : hosts
    ChatSessions ||--o{ Messages : has
    Contracts ||--o{ AuditLogs : logs
    Contracts ||--o{ AgentExecutions : tracks
    AgentExecutions ||--o{ Feedback : receives
```

---

## 3. Entity Dictionary

### 3.1 Users
Stores user profiles synchronized with Clerk authentication records.
- `id` (UUID, PK): Unique identifier.
- `clerk_id` (VARCHAR, Unique, Indexed): User ID mapped from Clerk.
- `email` (VARCHAR, Unique): Primary email.
- `first_name` (VARCHAR)
- `last_name` (VARCHAR)
- `created_at` (TIMESTAMP)
- `updated_at` (TIMESTAMP)

### 3.2 Organizations
Multi-tenant container representing enterprise workspaces.
- `id` (UUID, PK): Unique identifier.
- `clerk_org_id` (VARCHAR, Unique, Indexed): Organization ID mapped from Clerk.
- `name` (VARCHAR): Workspace name.
- `created_at` (TIMESTAMP)

### 3.3 OrganizationMembers
Pivot table defining user roles within organizations (RBAC).
- `id` (UUID, PK)
- `organization_id` (UUID, FK -> Organizations.id)
- `user_id` (UUID, FK -> Users.id)
- `role` (VARCHAR): Role descriptor (`Admin`, `Reviewer`, `Viewer`).
- `created_at` (TIMESTAMP)

### 3.4 Projects
Groups contracts together, allowing comparative analysis (e.g., V1 and V2) and unified chat context.
- `id` (UUID, PK)
- `organization_id` (UUID, FK -> Organizations.id)
- `name` (VARCHAR): Project name.
- `description` (TEXT)
- `created_at` (TIMESTAMP)

### 3.5 Contracts
Metadata of documents uploaded by users.
- `id` (UUID, PK)
- `project_id` (UUID, FK -> Projects.id)
- `title` (VARCHAR): File name or custom title.
- `storage_url` (VARCHAR): URL path in Supabase Storage.
- `file_type` (VARCHAR): `PDF` or `DOCX`.
- `status` (VARCHAR): Uploaded processing status (`Pending`, `Processing`, `Completed`, `Failed`).
- `uploaded_by` (UUID, FK -> Users.id)
- `created_at` (TIMESTAMP)

### 3.6 ContractChunks
Granular text segments generated during document chunking.
- `id` (UUID, PK)
- `contract_id` (UUID, FK -> Contracts.id)
- `page_number` (INTEGER)
- `paragraph_number` (INTEGER)
- `sentence_range` (VARCHAR): Start-to-end sentence identifiers.
- `content` (TEXT): Clean text snippet.
- `created_at` (TIMESTAMP)

### 3.7 Embeddings
Mapping of chunks to their corresponding vectors in Pinecone/Qdrant (useful for quick database lookups and synchronization audits).
- `id` (UUID, PK)
- `chunk_id` (UUID, FK -> ContractChunks.id)
- `vector_id` (VARCHAR): Reference ID of the vector stored in the vector database.
- `created_at` (TIMESTAMP)

### 3.8 Clauses
Structured legal segments identified by the Clause Detection Agent.
- `id` (UUID, PK)
- `contract_id` (UUID, FK -> Contracts.id)
- `clause_type` (VARCHAR): Category (e.g., `Confidentiality`, `Indemnity`).
- `extracted_text` (TEXT): Exact snippet from document.
- `explanation` (TEXT): AI-generated explanation.
- `confidence_score` (FLOAT): Model score between 0.0 and 1.0.
- `page_number` (INTEGER)
- `created_at` (TIMESTAMP)

### 3.9 Risks
Identified vulnerabilities extracted by the Risk Analysis Agent.
- `id` (UUID, PK)
- `contract_id` (UUID, FK -> Contracts.id)
- `severity` (VARCHAR): Severity classification (`High`, `Medium`, `Low`).
- `example_text` (TEXT): Vulnerable clause snippet.
- `reason` (TEXT): Rationale for the risk level.
- `recommendation` (TEXT): Actionable alternative wording.
- `page_number` (INTEGER)
- `created_at` (TIMESTAMP)

### 3.10 Reports
Compiled summaries and comprehensive reviews ready for export.
- `id` (UUID, PK)
- `contract_id` (UUID, FK -> Contracts.id)
- `executive_summary` (TEXT)
- `business_summary` (TEXT)
- `legal_summary` (TEXT)
- `pdf_export_url` (VARCHAR)
- `docx_export_url` (VARCHAR)
- `created_at` (TIMESTAMP)

### 3.11 ChatSessions
Maintains context of a RAG chat workspace.
- `id` (UUID, PK)
- `project_id` (UUID, FK -> Projects.id)
- `user_id` (UUID, FK -> Users.id)
- `title` (VARCHAR)
- `created_at` (TIMESTAMP)

### 3.12 Messages
Individual messages within a chat session.
- `id` (UUID, PK)
- `session_id` (UUID, FK -> ChatSessions.id)
- `sender` (VARCHAR): Message sender identifier (`User`, `AI`).
- `content` (TEXT): Text content.
- `citations` (JSONB): Array of citations citing `page_number`, `paragraph_number`, and `chunk_id`.
- `created_at` (TIMESTAMP)

### 3.13 AuditLogs
System logs recording operations for security audits.
- `id` (UUID, PK)
- `contract_id` (UUID, FK -> Contracts.id, Nullable)
- `user_id` (UUID, FK -> Users.id)
- `action` (VARCHAR): Performed action (e.g., `UPLOAD_CONTRACT`, `EXPORT_REPORT`).
- `ip_address` (VARCHAR)
- `created_at` (TIMESTAMP)

### 3.14 AgentExecutions
Tracks execution metrics of LangGraph runs.
- `id` (UUID, PK)
- `contract_id` (UUID, FK -> Contracts.id)
- `agent_name` (VARCHAR): e.g., `RiskAgent`, `ComplianceAgent`.
- `status` (VARCHAR): `Running`, `Completed`, `Failed`.
- `duration_ms` (INTEGER)
- `error_message` (TEXT, Nullable)
- `created_at` (TIMESTAMP)

### 3.15 Feedback
Captures user corrections to refine and train subsequent agent templates.
- `id` (UUID, PK)
- `agent_execution_id` (UUID, FK -> AgentExecutions.id)
- `user_id` (UUID, FK -> Users.id)
- `rating` (INTEGER): Rating (e.g., 1 to 5 scale).
- `comments` (TEXT)
- `created_at` (TIMESTAMP)
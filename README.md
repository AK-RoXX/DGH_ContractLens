# ContractLens AI

ContractLens AI is an **AI-native, multi-agent contract intelligence platform** designed as a comprehensive AI Legal Copilot. Instead of simple "upload PDF and chat" utilities, this platform utilizes a stateful collaborative graph of specialized AI agents to analyze, extract, score, and summarize contract obligations and risks.

---

## 🚀 Key Features

*   **Multi-Agent Auditing**: 9 specialized agents (OCR, Chunking, Clause, Risk, Compliance, Comparison, Negotiation, Citation, Report) working collaboratively via LangGraph.
*   **High-Fidelity Risk Detection**: Identifies High/Medium/Low liability risks, giving reasoning and alternative negotiation wordings.
*   **Structured Clause Extraction**: Extracts and classifies key provisions (Confidentiality, Indemnity, etc.) with confidence scores and details.
*   **RAG Chat with Citations**: A conversational chat interface providing references down to the page, paragraph, and sentence levels.
*   **Version Comparison**: Compares two versions of a contract to list additions, deletions, and changed obligations.
*   **Exportable Reports**: Downloads legal audit worksheets as professional, styled PDF and DOCX files.
*   **Live Dashboard Analytics**: Interactive risk heatmaps, clause distributions, processing logs, and contract execution timelines.

---

## 🏗️ Architecture & System Topology

ContractLens AI is built using a highly decoupled micro-services architecture. By separating the presentation layer, API gateway routing, multi-agent execution cluster, and the storage tier, the system achieves maximum horizontal scalability, low latency, and fault isolation.

### System Architecture Diagram

```mermaid
graph TD
    User(["User"])
    Frontend["Next.js 15 Frontend"]
    Gateway["FastAPI Gateway API"]
    Orchestrator["Agent Orchestrator (LangGraph)"]
    
    subgraph Agents ["Agent Cluster"]
        OCR["OCR Agent"]
        Clause["Clause Agent"]
        Risk["Risk Agent"]
        OtherAgents["Compliance, Comparison, etc."]
    end
    
    subgraph Storage ["Databases & Storage"]
        DB[("Neon PostgreSQL")]
        VectorDB[("Pinecone / Qdrant")]
        Supabase[("Supabase Storage")]
    end
    
    User --> Frontend
    Frontend -->|REST / WebSockets| Gateway
    Gateway --> Orchestrator
    Orchestrator --> Agents
    
    Agents -->|Embeddings| VectorDB
    Orchestrator -->|Metadata & Logs| DB
    Orchestrator -->|Binary Documents| Supabase

---

## 🛠️ Technology Stack

- **Frontend**: Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, shadcn/ui, Framer Motion, TanStack Query.
- **Backend**: FastAPI (Python), LangGraph, LangChain, Celery, Redis.
- **AI Models**: Gemini 2.5 Flash, Claude 4, BAAI BGE-M3 (Embeddings).
- **Databases**: Neon Serverless PostgreSQL, Pinecone (or Qdrant).
- **Hosting & Infrastructure**: Vercel (Frontend), Railway (Backend & Workers), Supabase Storage (Objects).
- **Telemetry & Monitoring**: LangSmith, OpenTelemetry, Prometheus, Grafana.

---

## 📂 Codebase Directory Structure

```
contractlens-ai/
├── frontend/             # Next.js 15 Web Application
│   ├── app/              # App router page routes & layouts
│   ├── components/       # Reusable UI widgets & dashboards
│   ├── hooks/            # Custom React hooks (queries, mutations)
│   ├── lib/              # Client configurations & utilities
│   ├── services/         # Client API service abstraction layer
│   └── store/            # Client-side state managers
│
├── backend/              # FastAPI Gateway & AI Engine
│   ├── api/              # API router routes & middleware schemas
│   ├── agents/           # LangGraph agent definitions & graph states
│   ├── rag/              # Vector database queries & retrieval logic
│   ├── embeddings/       # Embedding configurations & clients
│   ├── database/         # PostgreSQL database mappings & migrations
│   ├── prompts/          # System agent instructions & templates
│   └── utils/            # Shared utilities (parsers, formatters)
│
└── docs/                 # Platform Context Documentation
```

---

## 📄 Project Documentation Index

Explore the folders for detailed architectural specifications:

1.  **[Project Vision](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/00_project_vision.md)**: Product positioning, problem definition, and success criteria.
2.  **[Requirements](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/01_requirements.md)**: Full functional features, compliance, and performance expectations.
3.  **[High-Level Architecture](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/02_architecture.md)**: Agent graphs, sequences, and stack layouts.
4.  **[Database Schema](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/03_database.md)**: Entity specifications and relational tables dictionary.
5.  **[AI Pipeline & RAG Specification](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/04_ai_pipeline.md)**: Chunking, indexing, and hybrid retrieval logic.
6.  **[Agent Specifications](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/05_agents.md)**: Details on responsibilities, tools, and fallback paths for all 9 agents.
7.  **[API specifications](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/06_api.md)**: Input/Output schemas and validations for REST paths.
8.  **[Frontend Specifications](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/07_frontend.md)**: Layouts, pages, loading indicators, and API mappings.
9.  **[Development Plan](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/08_development_plan.md)**: Four-week roadmap of weekly priorities.
10. **[Coding Standards](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/09_coding_standards.md)**: Strict rules, function lengths, patterns, and clean code styles.
11. **[Deployment & Infrastructure](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/10_deployment.md)**: Deployment platforms, key variables, and monitoring systems.
12. **[Architectural Decisions (ADR)](file:///e:/desktop%20files/cding/DGH/ContractLens/docs/decisions.md)**: Logs of architectural choices and trade-offs.

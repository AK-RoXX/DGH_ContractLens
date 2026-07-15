# High-Level Architecture

ContractLens AI is built using a modern, decoupled web architecture comprising a Next.js frontend, a FastAPI backend gateway, and a stateful, event-driven agent orchestrator powered by LangGraph.

---

## 1. High-Level Architecture Diagram

The system separates user interaction, gateway API, orchestrator logic, and state storage:

```mermaid
graph TD
    User([User])
    Frontend[Next.js 15 Frontend]
    Gateway[FastAPI Gateway API]
    Auth[Clerk Auth Middleware]
    Orchestrator[Agent Orchestrator (LangGraph)]
    
    subgraph Agents [Specialized Agent Cluster]
        OCR[OCR Agent]
        Clause[Clause Agent]
        Risk[Risk Agent]
        Compliance[Compliance Agent]
        Comparison[Comparison Agent]
        Negotiation[Negotiation Agent]
        Summary[Summary Agent]
    end
    
    subgraph Pipelines [Data & AI Pipelines]
        Embed[Embedding Pipeline]
        VectorDB[(Pinecone / Qdrant)]
        LLM[LLMs: Gemini 2.5 Flash / Claude 4]
    end
    
    subgraph Data [Storage & State]
        DB[(Neon PostgreSQL)]
        Storage[(Supabase Storage)]
        Cache[(Redis Cache & Queue)]
    end
    
    User -->|Interacts| Frontend
    Frontend -->|REST / WebSockets| Gateway
    Gateway -->|Verify Token| Auth
    Gateway -->|Trigger Tasks / Sessions| Orchestrator
    
    Orchestrator -->|Delegates Tasks| Agents
    Agents -->|Embed & Store| Embed
    Embed -->|Query & Search| VectorDB
    Agents -->|Inferences| LLM
    
    Orchestrator -->|Log & Fetch Metadata| DB
    Orchestrator -->|Fetch/Upload Docs| Storage
    Orchestrator -->|Cache State & Queue Job| Cache
```

---

## 2. Agentic AI Collaboration Flow

Rather than routing a user's prompt directly to a single LLM, ContractLens AI uses a hierarchical agent network. The **Agent Orchestrator** manages the global state graph, calling specialized agents in parallel or sequence, validating results, and compiling citations before final response delivery.

```mermaid
sequenceDiagram
    autonumber
    actor User
    participant Gateway as API Gateway
    participant Orchestrator as Agent Orchestrator (LangGraph)
    participant Specialized as OCR / Clause / Risk / Summary Agents
    participant Citation as Citation Agent
    participant Review as Review Agent
    
    User->>Gateway: Upload Contract / Send Chat Message
    Gateway->>Orchestrator: Initialize Graph / Load Workspace State
    
    Orchestrator->>Specialized: Delegate Sub-Tasks in Parallel
    Note over Specialized: OCR extracts text -> Chunking embeds -> Clause identifies categories -> Risk rates severity.
    Specialized-->>Orchestrator: Return Structured JSON Outputs
    
    Orchestrator->>Citation: Map extracted elements to Source Document
    Citation-->>Orchestrator: Append Page, Paragraph, Sentence Citations
    
    Orchestrator->>Review: Validate response, check formatting & compliance
    Review-->>Orchestrator: Approved response / suggestions
    
    Orchestrator-->>Gateway: Compile consolidated state
    Gateway-->>User: Stream Response / Render Dashboard
```

---

## 3. Structural Layers

### 3.1 Frontend (Presentation Layer)
- **Framework**: Next.js 15 (App Router) & React 19.
- **Styling**: Tailwind CSS & shadcn/ui.
- **State & Queries**: TanStack Query (React Query) for API caching and data fetching; React Hook Form for validation.
- **Animations**: Framer Motion for interactive page transitions and dashboard visualization.

### 3.2 Backend Gateway (API Layer)
- **Framework**: FastAPI (Python) for standard routing and high-performance asynchronous operations.
- **Security**: Clerk JWT verification middleware.
- **Validation**: Strict schema enforcement using Pydantic schemas.

### 3.3 Orchestration & AI (Logic Layer)
- **Orchestrator**: LangGraph. Enables stateful, multi-actor applications with cyclical graphs.
- **RAG Framework**: LangChain for embedding generation, vector store retrieval, and document loaders.
- **LLMs**: Hybrid setup utilizing Gemini 2.5 Flash for speed, high-volume classification, and OCR cleaning, and Claude 4 for complex legal reasoning and summary generation.
- **Embeddings**: BAAI BGE-M3 for multi-lingual and hybrid search support.

### 3.4 Storage & Infrastructure (Data Layer)
- **Relational Database**: Neon PostgreSQL (serverless PostgreSQL).
- **Vector Database**: Pinecone or Qdrant for semantic chunk indexing.
- **File Storage**: Supabase Storage for storing PDFs and DOCX files.
- **Queue & Cache**: Redis as cache and message broker; Celery for running long-running async agent processes.
- **Monitoring**: LangSmith for tracing agent paths; OpenTelemetry, Prometheus, and Grafana for backend service telemetry.
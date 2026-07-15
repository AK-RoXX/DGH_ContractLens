# Architectural Decisions (ADR)

This document tracks the significant architectural and tech stack decisions made for ContractLens AI, outlining the context, choices, trade-offs, and reasons for each.

---

## ADR 01: Next.js 15 (App Router) & React 19 for Frontend
- **Context**: The frontend requires rapid loading times, multi-page routing, rich animations, dynamic dashboard widgets, and split-screen document rendering.
- **Decision**: Adopt Next.js 15 with App Router and React 19.
- **Trade-offs**: Next.js 15 and React 19 are cutting-edge, which might introduce minor library compatibility overheads. However, React Server Components (RSC) and server actions drastically simplify page load speeds and API hydration.
- **Reason**: Excellent SEO optimizations, unified routing, and native support for server side rendering which fits the client dashboard and report viewing requirements perfectly.

---

## ADR 02: FastAPI (Python) for API Gateway
- **Context**: We need to manage high-concurrency API calls, handle binary file streams, and communicate directly with Python-based AI frameworks.
- **Decision**: Build the backend using FastAPI in Python.
- **Trade-offs**: Node.js/Express might have a larger raw web developer ecosystem, but writing data/AI logic in Node.js requires separate microservices for AI inference.
- **Reason**: Python is the premier language for the AI ecosystem (LangChain, LangGraph, document parsers). FastAPI offers automatic Swagger documentation, Pydantic type validation, and high performance using asynchronous event loops.

---

## ADR 03: LangGraph for Agentic Orchestration
- **Context**: The product vision replaces basic "Upload PDF -> Chat" RAG with a collaborative multi-agent architecture where agents need to work in cycles, share state, and run tasks in parallel.
- **Decision**: Implement LangGraph for multi-agent graph workflows.
- **Trade-offs**: LangGraph has a steeper learning curve than standard linear agents (e.g., LangChain chains).
- **Reason**: LangGraph natively supports stateful cyclic flows (e.g., citation verification loops and reviewer checks), parallel node execution (processing OCR, clauses, and risks simultaneously), and state persistence.

---

## ADR 04: LLMs: Gemini 2.5 Flash (Google AI Studio Free Tier)
- **Context**: To ensure the project remains 100% free for development and deployment, we need a high-performance LLM provider with a generous perpetual free tier.
- **Decision**: Standardize on **Gemini 2.5 Flash** for all agent operations (OCR cleaning, Clause Detection, Risk Analysis, Compliance check, Summary, and Chat).
- **Reason**: Google AI Studio provides a free-tier API key with rapid rate limits and 1M+ token context lengths. Anthropic's APIs are paid-only and lack a free tier. Gemini 2.5 Flash is highly capable of advanced legal reasoning and structured JSON output.

---

## ADR 05: BAAI BGE-M3 for Vector Embeddings
- **Context**: Legal terms are highly specialized, requiring precise keyword matches alongside conceptual context matches.
- **Decision**: Utilize BAAI BGE-M3 embeddings.
- **Reason**: Supports multi-lingual documents, handles large chunk context lengths, and natively returns weights for hybrid search (dense semantic vectors + sparse BM25 terms).

---

## ADR 06: Pinecone / Qdrant for Vector Database
- **Context**: Must store and retrieve contract chunk embeddings quickly with support for metadata filtering by organization and project.
- **Decision**: Select Pinecone Serverless (or Qdrant as an alternative).
- **Reason**: Pinecone Serverless scales dynamically, supports fast index updates, and allows strict metadata filtering, which is critical to ensure data isolation between organizations.

---

## ADR 07: Neon serverless PostgreSQL for Relational Data
- **Context**: Need to store relational user records, audit trails, and structured risk analyses while managing cloud database costs during scaling.
- **Decision**: Use Neon serverless PostgreSQL.
- **Reason**: Offers instant database branching (crucial for staging and CI testing), autoscales computing power based on load, and spins down to zero when idle, keeping development costs minimal.

---

## ADR 08: Supabase Storage for Document Binaries
- **Context**: Must store and retrieve original uploaded contract binaries (PDF/DOCX) securely.
- **Decision**: Store files in private buckets in Supabase Storage.
- **Reason**: Built-in support for security policies, auto-expiring signed URLs, and dynamic file serving via an integrated CDN.

---

## ADR 09: Celery + Redis for Background Processing
- **Context**: Text extraction and agent workflows for large contracts can exceed standard HTTP request timeouts (e.g., taking up to 2 minutes).
- **Decision**: Offload processing to Celery workers mediated by a Redis broker.
- **Trade-offs**: Introduces worker infrastructure overhead.
- **Reason**: Ensures the FastAPI gateway remains responsive while workers process OCR extraction and LLM calls in the background. Redis double-duties as a fast cache store.

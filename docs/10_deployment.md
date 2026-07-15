# Deployment & Infrastructure Guide

This document defines the deployment architecture, environments, CI/CD pathways, and monitoring metrics configuration for ContractLens AI.

---

## 1. Hosting Infrastructure

The application is deployed across cloud-native environments to maximize scaling efficiency and decrease cold starts.

| Layer | Technology | Hosting Provider | Scale Model |
| :--- | :--- | :--- | :--- |
| **Frontend UI** | Next.js 15 (App Router) | **Vercel** | Edge Network / Serverless Functions |
| **Backend API Gateway** | FastAPI (Python) | **Railway** | Persistent Container Instances |
| **Async Workers** | Celery + Python | **Railway** | Persistent Task Consumers |
| **Relational Database** | Serverless PostgreSQL | **Neon Database** | Autoscaling instances, auto-suspend |
| **Vector Index** | Pinecone or Qdrant | **Pinecone Serverless** | Serverless index |
| **Document Storage** | Object Bucket Storage | **Supabase Storage** | CDN-backed secure buckets |
| **Job Queue & Cache** | Redis | **Railway Redis** | Managed in-memory store |

---

## 2. Configuration & Environment Variables

### 2.1 Frontend Variables (Vercel)
- `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`: Clerk application identification.
- `CLERK_SECRET_KEY`: Private key checking server-side session status.
- `NEXT_PUBLIC_API_URL`: Path referencing the FastAPI Gateway API.

### 2.2 Backend Variables (Railway)
- `DATABASE_URL`: Connection string referencing Neon PostgreSQL database.
- `REDIS_URL`: Endpoint connecting to Redis for cache and Celery broker.
- `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`: Mappings accessing private contract files.
- `PINECONE_API_KEY` / `PINECONE_ENVIRONMENT`: Authorization credentials accessing Pinecone index.
- `GEMINI_API_KEY`: API Key accessing Gemini LLM.
- `LANGCHAIN_TRACING_V2`: Enable/Disable LangChain trace logs.
- `LANGCHAIN_API_KEY`: Project trace authentication key.

---

## 3. CI/CD Workflow (GitHub Actions)

```mermaid
graph TD
    Push[git push main]
    Lint[Run Linters: Ruff & ESLint]
    Test[Execute Unit Tests: Pytest & Vitest]
    Build[Compile Production Builds]
    DeployFront[Deploy UI to Vercel]
    DeployBack[Deploy Gateway & Workers to Railway]
    
    Push --> Lint
    Lint --> Test
    Test --> Build
    Build --> DeployFront
    Build --> DeployBack
```

---

## 4. Monitoring & Telemetry Specification

To ensure high availability and trace agent decisions, we integrate four key monitoring frameworks:

- **LangSmith**:
  - Traces LangGraph agent runs, agent nodes, prompt versions, and token usage metrics.
  - Automatically enabled in development and production via standard `LANGCHAIN_` environment variables.
- **OpenTelemetry (OTel)**:
  - Instrument Python and FastAPI logic to export traces on database queries and API response latencies.
- **Prometheus & Grafana**:
  - Expose worker metrics (Celery queue lengths, active task durations, and resource limits) to a Prometheus target.
  - Render system charts inside Grafana dashboards for cluster analytics.

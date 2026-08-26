# Deployment & Infrastructure Guide

## Render: two web services

The repository includes [`render.yaml`](../render.yaml) for a two-service Render Blueprint:

| Service                 | Root directory | Build                             | Start                                          | Health check |
| :---------------------- | :------------- | :-------------------------------- | :--------------------------------------------- | :----------- |
| `contractlens-api`      | `backend`      | `pip install -r requirements.txt` | `uvicorn main:app --host 0.0.0.0 --port $PORT` | `/health`    |
| `contractlens-frontend` | `frontend`     | `npm ci && npm run build`         | `npm run start -- -p $PORT`                    | `/`          |

Create a Blueprint from the repository in Render, or create two Web Services manually with those root directories and commands. Set `NEXT_PUBLIC_API_URL` on the frontend to the public URL of `contractlens-api`, including `https://`. Set the backend secrets listed below, plus the Clerk keys on the frontend. The API accepts Render frontend origins matching `https://*.onrender.com`.

Render services use ephemeral local disks. For production uploads and vector data, use object storage and Pinecone rather than relying on `backend/uploads` or local ChromaDB.

This document defines how to deploy ContractLens AI with the **frontend and backend as two separate Vercel projects**, plus environment configuration, CI/CD, and monitoring.

---

## 1. Architecture Overview

| Layer             | Tech                    | Host                          | Notes                          |
| :---------------- | :---------------------- | :---------------------------- | :----------------------------- |
| **Frontend**      | Next.js 16 (App Router) | **Vercel** (separate project) | Static + server-rendered pages |
| **Backend**       | FastAPI (Python 3.11+)  | **Vercel** (separate project) | ASGI serverless function       |
| **Relational DB** | Neon PostgreSQL         | **Neon**                      | `DATABASE_URL`                 |
| **Vector Index**  | Pinecone Serverless     | **Pinecone**                  | `PINECONE_API_KEY`             |
| **Auth**          | Clerk                   | **Clerk**                     | JWKS token verification        |

The repo is a monorepo (`backend/` + `frontend/`). Each half is deployed independently, so they scale and redeploy on their own.

> **Important — serverless limitations.** Vercel functions are ephemeral: the `uploads/` and `chroma_db/` local folders **do not persist** between invocations, and long-running Gemini pipelines can hit the function execution timeout (Hobby 10s default / up to 60s; Pro up to 300s). For production-grade persistence use Supabase Storage for files and keep Pinecone (already configured) as the vector store. If pipelines exceed 60s, move the backend to a container host (Railway/Render) and keep the same env vars — the code is host-agnostic.

---

## 2. Repo-Level Vercel Config

The existing `vercel.json` at the repo root wires both halves together **if you deploy the whole monorepo as a single project** using Vercel's services preview:

```json
{
  "services": {
    "frontend": { "root": "frontend/", "framework": "nextjs" },
    "backend": { "root": "backend/", "entrypoint": "main:app" }
  },
  "rewrites": [
    { "source": "/api/(.*)", "destination": { "service": "backend" } },
    { "source": "/(.*)", "destination": { "service": "frontend" } }
  ]
}
```

The **recommended setup below instead uses two independent Vercel projects** for true separation.

---

## 3. Backend Project — Deploy on Vercel

### 3.1 Backend vercel.json

Create `backend/vercel.json`. **No rewrites and no `api/` shim required** — Vercel auto-detects the FastAPI `app` in `main.py` at the project root (`main.py` is a supported entrypoint) and routes all paths through it. An `api/index.py` wrapper plus a `{"/(.*)" → "/api/index"}` rewrite will 404 on every route, because every request is rewritten to `/api/index` before FastAPI sees it.

```json
{
  "functions": {
    "main.py": {
      "maxDuration": 60
    }
  }
}
```

The `functions` key sets `maxDuration` only; the Python version is pinned separately via `.python-version`.

### 3.2 No ASGI shim needed

`backend/main.py` already exposes `app = FastAPI(...)`, so Vercel serves it directly — no `api/index.py` wrapper file is required. The `sys.path.insert(0, ...)` at the top of `main.py` keeps the flat imports (`from routers import ...`) resolvable on Vercel.

### 3.3 Pin the Python version

Create `backend/.python-version` containing `3.12` (Vercel supports 3.12 default, 3.13, 3.14). Vercel installs deps from `requirements.txt` (already pins `pinecone>=6.0.0`, the correct renamed package).

### 3.4 Create the project on Vercel

1. Push the repo to GitHub.
2. In Vercel → **Add New → Project**, import the repo.
3. **Root Directory:** set to `backend`.
4. Framework Preset: leave as **Other** (Python).
5. Build Command: none. Install Command: none (Vercel reads `requirements.txt`).

### 3.5 Backend environment variables (Project → Settings → Environment Variables)

| Name                  | Example / Source                                                        |
| :-------------------- | :---------------------------------------------------------------------- |
| `DATABASE_URL`        | Neon Postgres connection string (`...neon.tech/neondb?sslmode=require`) |
| `GEMINI_API_KEY`      | Google AI Studio key                                                    |
| `PINECONE_API_KEY`    | Pinecone console key                                                    |
| `PINECONE_INDEX_NAME` | `contractlens`                                                          |
| `CLERK_JWKS_URL`      | `https://<your-clerk-domain>/.well-known/jwks.json`                     |

> **Do not** set `CLERK_JWKS_URL=disabled` in production — that bypasses authentication.

### 3.6 CORS

`backend/main.py` already allows `http://localhost:3000` and `https://*.vercel.app`. After deploying, add your production frontend domain to `allow_origins` (e.g. `https://contractlens.vercel.app` or a custom domain).

### 3.7 Verify

```bash
curl https://<backend-project>.vercel.app/health
# → {"status":"healthy","service":"ContractLens AI API",...}
```

---

## 4. Frontend Project — Deploy on Vercel

### 4.1 Create the project

1. Vercel → **Add New → Project** → import the same repo.
2. **Root Directory:** set to `frontend`.
3. Framework Preset: **Next.js** (auto-detected from `package.json`).
4. Build Command: `next build` (default). Output: `.next` (default).

### 4.2 Frontend environment variables

| Name                                | Example / Source                                           |
| :---------------------------------- | :--------------------------------------------------------- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk dashboard → API Keys                                 |
| `CLERK_SECRET_KEY`                  | Clerk dashboard → API Keys                                 |
| `NEXT_PUBLIC_API_URL`               | **Backend URL**, e.g. `https://backend-project.vercel.app` |

`NEXT_PUBLIC_API_URL` overrides the `http://localhost:8000` default in `frontend/src/lib/api.ts`. All API calls from the browser go to this URL, so the frontend and backend projects remain fully decoupled.

### 4.3 Clerk production config

In the Clerk dashboard, add your production origin (`https://frontend-project.vercel.app`) to the **Allowed Origins** list so session tokens are issued for the deployed domain. The backend verifies those tokens against the JWKS URL.

---

## 5. CI/CD (GitHub Actions)

```yaml
name: ci
on: { push: { branches: [main] }, pull_request: {} }
jobs:
  lint:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          {
            node-version: 20,
            cache: npm,
            cache-dependency-path: frontend/package-lock.json,
          }
      - run: npm ci --prefix frontend
      - run: npm run lint --prefix frontend
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          {
            node-version: 20,
            cache: npm,
            cache-dependency-path: frontend/package-lock.json,
          }
      - uses: actions/setup-python@v5
        with: { python-version: "3.12" }
      - run: npm run build --prefix frontend
      - run: python -m pip install -r backend/requirements.txt
      - run: python -c "import main" # run from backend/ dir; validates imports
```

Vercel's Git integration then auto-deploys each project on push to `main` (Production) and on PRs (Preview). No separate deploy step is needed.

---

## 6. Production Readiness Checklist

- [ ] `CLERK_JWKS_URL` set to the real JWKS endpoint (never `disabled`).
- [ ] Frontend `NEXT_PUBLIC_API_URL` points to the backend Vercel URL.
- [ ] Clerk Allowed Origins include the deployed frontend domain.
- [ ] CORS `allow_origins` in `backend/main.py` includes the frontend domain.
- [ ] `DATABASE_URL` uses the Neon **pooler** endpoint (already configured) with `sslmode=require`.
- [ ] Vector store is Pinecone (set `PINECONE_API_KEY`), **not** local `chroma_db` (ephemeral on Vercel).
- [ ] File storage uses object storage for production — local `uploads/` is ephemeral on serverless.
- [ ] If Gemini pipelines exceed the function timeout, move the backend to a container host (Railway/Render) — env vars and code stay the same.

---

## 7. Monitoring & Telemetry

- **LangSmith** (`LANGCHAIN_TRACING_V2`, `LANGCHAIN_API_KEY`): trace LLM agent runs and token usage.
- **Neon** — built-in query/connection dashboards.
- **Vercel** — function logs, execution time, cold start metrics per project.
- **Pinecone** — index usage and latency in the console.

# ContractLens AI 🔍

> **AI-Native Contract Intelligence Platform** — upload PDF/DOCX contracts and get instant clause detection, risk analysis, RAG-powered chat, and version comparison.

[![FastAPI](https://img.shields.io/badge/Backend-FastAPI-009688?style=flat-square)](https://fastapi.tiangolo.com)
[![Next.js](https://img.shields.io/badge/Frontend-Next.js%2016-000000?style=flat-square)](https://nextjs.org)
[![Gemini](https://img.shields.io/badge/AI-Gemini%202.5%20Flash-4285F4?style=flat-square)](https://deepmind.google/technologies/gemini)
[![Neon](https://img.shields.io/badge/DB-Neon%20PostgreSQL-00E5BE?style=flat-square)](https://neon.tech)
[![ChromaDB](https://img.shields.io/badge/Vector-ChromaDB-FF6B35?style=flat-square)](https://www.trychroma.com)

---

## What it does

| Feature                   | Description                                                                                   |
| ------------------------- | --------------------------------------------------------------------------------------------- |
| 📤 **Async Upload**       | Upload returns instantly (202); AI pipeline runs in the background                            |
| 📊 **Live Progress Bar**  | Real-time step-by-step tracking: Extracting → Chunking → Indexing → Clauses → Risks → Summary |
| 🔍 **Clause Detection**   | Identifies 12+ clause types with confidence scores and page references                        |
| ⚠️ **Risk Analysis**      | Categorises risks as High / Medium / Low with recommendations                                 |
| 📋 **Summaries**          | Executive summary (business-facing) + Legal summary (attorney-facing)                         |
| 💬 **RAG Chat**           | Conversational Q&A with page citations, backed by ChromaDB vector search                      |
| ↔️ **Version Comparison** | Semantic diff between V1 and V2: obligation changes, clause delta, risk delta                 |
| 📁 **Contracts Manager**  | Filter by status/type, sort, search, tab between All/Completed/Processing/Failed              |

---

## Project Structure

```
ContractLens/
├── backend/                         # FastAPI (Python 3.11+)
│   ├── main.py                      # App factory — routers, CORS, startup
│   ├── config.py                    # Pydantic settings (reads .env)
│   ├── requirements.txt
│   ├── .env                         # DATABASE_URL, GEMINI_API_KEY
│   │
│   ├── database/
│   │   ├── config.py                # SQLAlchemy engine + session factory
│   │   └── models.py                # Contract, Clause, Risk, ChatSession,
│   │                                #   Message, ContractComparison
│   │
│   ├── services/
│   │   ├── extraction.py            # PDF (PyMuPDF) + DOCX extraction,
│   │   │                            #   adaptive chunking (1200/2000/3000 chars)
│   │   ├── gemini.py                # Gemini 2.5 Flash — clause, risk, summary,
│   │   │                            #   compare_contracts (google-genai SDK v1)
│   │   ├── vector_store.py          # ChromaDB wrapper (local ONNX embeddings)
│   │   └── comparison.py            # difflib text diff + run_comparison()
│   │
│   └── routers/
│       ├── contracts.py             # POST /api/contracts/ (202 async),
│       │                            #   GET /api/contracts/ (filter+sort+search),
│       │                            #   GET /api/contracts/{id}, DELETE
│       ├── analysis.py              # GET /api/contracts/{id}/progress,
│       │                            #   /clauses, /risks, /summary
│       ├── chat.py                  # Chat sessions + RAG messaging
│       └── compare.py               # POST /api/compare/ (202 async),
│                                    #   GET /api/compare/{id}, GET /api/compare/
│
├── frontend/                        # Next.js 16 (App Router, TypeScript)
│   ├── src/
│   │   ├── app/
│   │   │   ├── layout.tsx           # Root layout — Outfit font, metadata
│   │   │   ├── globals.css          # Light legal-workspace design system
│   │   │   ├── page.tsx             # Landing page
│   │   │   ├── dashboard/
│   │   │   │   └── page.tsx         # Dashboard — upload + recent contracts
│   │   │   │                        #   (polls processing contracts every 3s)
│   │   │   ├── contracts/
│   │   │   │   └── page.tsx         # Contracts manager — tabs, filter, sort
│   │   │   ├── contracts/[id]/
│   │   │   │   └── page.tsx         # Contract detail — Summary/Clauses/Risks/Chat
│   │   │   └── compare/
│   │   │       └── page.tsx         # Version comparison — V1 vs V2 diff viewer
│   │   │
│   │   ├── components/
│   │   │   ├── Sidebar.tsx          # Navigation — Dashboard/Contracts/Compare
│   │   │   └── UploadZone.tsx       # Drag-drop uploader (handles 202 async)
│   │   │
│   │   └── lib/
│   │       └── api.ts               # Typed fetch client for all endpoints
│   │
│   ├── package.json
│   └── .env.local                   # NEXT_PUBLIC_API_URL (optional override)
│
└── docs/                            # Architecture docs
    ├── 00_project_vision.md
    ├── 01_requirements.md
    ├── 02_architecture.md
    ├── 03_database.md
    ├── 04_ai_pipeline.md
    ├── 05_agents.md
    ├── 06_api.md
    ├── 07_frontend.md
    ├── 08_development_plan.md
    ├── 09_coding_standards.md
    ├── 10_deployment.md
    └── decisions.md
```

---

## Tech Stack

| Layer              | Technology                                 | Purpose                                                        |
| ------------------ | ------------------------------------------ | -------------------------------------------------------------- |
| **LLM**            | Gemini 2.5 Flash (`google-genai` v1)       | Clause detection, risk analysis, summaries, comparison         |
| **Embeddings**     | Pinecone Inference (`llama-text-embed-v2`) | Cloud-native, high-quality representation                      |
| **Vector DB**      | Pinecone Serverless                        | Multi-tenant isolated storage (Chroma fallback)                |
| **Relational DB**  | Neon PostgreSQL (serverless)               | Contracts, clauses, risks, chat sessions                       |
| **Authentication** | Clerk (JWT token validation)               | User access control and request scoping                        |
| **Backend**        | FastAPI + SQLModel                         | REST API with async background tasks                           |
| **Frontend**       | Next.js 16 (App Router)                    | Light legal-workspace UI with live progress and analysis views |

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- Neon PostgreSQL account
- Google Gemini API key

### 1. Clone & Setup

```bash
git clone https://github.com/your-org/ContractLens.git
cd ContractLens
```

### 2. Backend

```bash
cd backend
pip install -r requirements.txt
```

Create `backend/.env`:

```env
DATABASE_URL=postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require
GEMINI_API_KEY=your_gemini_api_key_here
```

Start the server:

```bash
uvicorn main:app --reload
# → http://localhost:8000
# → Swagger docs at http://localhost:8000/docs
```

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

---

## AI Pipeline (per upload)

```
Upload file (202 returned immediately)
  ↓ [Background thread]
Extract text (PyMuPDF / python-docx)        →  5–10%
Adaptive chunking (1200/2000/3000 chars)    → 22%
Build ChromaDB vector index (ONNX local)    → 36%
Clause detection (Gemini 2.5 Flash)         → 52%
Risk analysis (Gemini 2.5 Flash)            → 70%
Generate executive + legal summary          → 88%
Persist to Neon PostgreSQL                  → 100% ✓
```

**Adaptive chunking**: documents < 20 pages use 1200-char chunks; 20–60 pages use 2000 chars; 60+ pages use 3000 chars. This keeps embedding count manageable for 100-page contracts.

**Context limits**: Gemini receives up to 80,000 chars (~20k tokens) for clause and summary analysis, well within the 1M-token context of Gemini 2.5 Flash.

---

## API Reference

| Method   | Endpoint                       | Description                                  |
| -------- | ------------------------------ | -------------------------------------------- |
| `POST`   | `/api/contracts/`              | Upload contract (202, async pipeline)        |
| `GET`    | `/api/contracts/`              | List contracts (`?status=&file_type=&sort=`) |
| `GET`    | `/api/contracts/{id}`          | Get single contract                          |
| `GET`    | `/api/contracts/{id}/progress` | Live progress polling                        |
| `GET`    | `/api/contracts/{id}/clauses`  | Extracted clauses                            |
| `GET`    | `/api/contracts/{id}/risks`    | Risk analysis                                |
| `GET`    | `/api/contracts/{id}/summary`  | Summaries                                    |
| `DELETE` | `/api/contracts/{id}`          | Delete contract + data                       |
| `POST`   | `/api/chat/sessions`           | Create chat session                          |
| `POST`   | `/api/chat/`                   | Send chat message (RAG)                      |
| `POST`   | `/api/compare/`                | Start version comparison (202, async)        |
| `GET`    | `/api/compare/{id}`            | Get comparison result                        |
| `GET`    | `/api/compare/`                | List all comparisons                         |
| `GET`    | `/health`                      | Health check                                 |

Full interactive docs: `http://localhost:8000/docs`

---

## Roadmap

- [x] **Auth** — Clerk multi-tenant authentication
- [ ] **Cloud Storage** — Supabase Storage (replace local `uploads/`)
- [ ] **Celery + Redis** — Proper task queue for production scaling
- [x] **Production Vector DB** — Pinecone Cloud (llama-text-embed-v2 via Inference API)
- [ ] **OCR Agent** — Scanned PDF support (Tesseract)
- [ ] **Compliance Agent** — GDPR / HIPAA / NDAA audit
- [ ] **Negotiation Agent** — AI redline suggestions per risk
- [ ] **Report Export** — PDF / DOCX professional reports
- [ ] **Analytics Dashboard** — Risk heatmaps, clause distribution charts
- [x] **Deploy** — Vercel (frontend) + Railway/Vercel (backend + workers)

---

_Created with Love._

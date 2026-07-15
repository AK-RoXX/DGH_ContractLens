# Frontend Specifications

This document defines the interface architecture, page views, UI components, data requirements, and user experience patterns for the Next.js 15 web application.

---

## 1. Technical Framework & Styling

- **Core Framework**: Next.js 15 (App Router) & React 19.
- **Styling Engine**: Tailwind CSS.
- **Design Elements**: Radix primitives via **shadcn/ui** components.
- **State & Routing**: Next.js App Router for layouts; TanStack Query (`@tanstack/react-query`) for API fetching, caching, and state synchronization.
- **Form Controls**: React Hook Form with Zod schema validation.
- **Visual polish**: Framer Motion for high-fidelity animations, micro-interactions, and transition animations.

---

## 2. Global UI Layout

The system uses a layout comprising:
- **Navigation Sidebar**: Collapsible panel detailing active projects, quick upload actions, search dashboard, reports, settings, and organization workspaces switchers.
- **Header Workspace**: Contains project/context breadcrumbs, a Clerk user account profile widget, and background sync indicator notifications.

---

## 3. Page Views

### 3.1 Landing Page
The marketing view detailing platform value, security compliance, and onboarding.
- **Components**:
  - Hero section featuring subtle canvas background gradients.
  - Interactive Agentic Workflow visualizer.
  - Pricing cards and security accreditation badges.
- **API Calls**: None (static marketing content).
- **Loading State**: Suspense placeholder for heavy animated visuals.
- **Error State**: Non-blocking graceful fallback for interactive widgets.
- **Empty State**: N/A.

### 3.2 Login / Registration Page
Uses Clerk embedded forms for authentication onboarding.
- **Components**:
  - Clerk `<SignIn />` and `<SignUp />` wrappers matching the platform's custom dark theme.
- **API Calls**: Clerk endpoints (handled internally by Clerk client library).
- **Loading State**: Shimmer profile skeleton.
- **Error State**: Clerk authentication validation alerts.
- **Empty State**: N/A.

### 3.3 Dashboard (Primary Workspace)
The centralized analytics panel providing a aggregate breakdown of contract health.
- **Components**:
  - **Upload Panel**: Drag-and-drop file target (PDF/DOCX) with progress bar and loading feedback.
  - **Recent Contracts Table**: List of active files with status flags (`Processing`, `Completed`, `Failed`).
  - **AI Risk Heatmap**: A coordinate mapping showing risk distributions (High, Medium, Low) across different documents.
  - **Clause Distribution Chart**: Breakdown of found clauses by category.
  - **Contract Timeline**: Timeline visualization showing renewals, expiration schedules, and notice boundaries.
  - **Agent Execution Logs**: Real-time logging terminal displaying active agent states (e.g., `OCR Agent active`, `Extracting Clauses...`).
- **API Calls**:
  - `GET /contracts` (Fetch list of contracts).
  - `POST /contracts` (Trigger new contract upload).
- **Loading State**: Tailwind skeleton screens loader blocks for widgets.
- **Error State**: Component-level reload triggers with error messages.
- **Empty State**: "Welcome to ContractLens" prompt showing a prominent upload zone.

### 3.4 Contracts View
The management view for specific files.
- **Components**:
  - Document grid layout with sorting and multi-filter tags (e.g., date, file type, risk status).
  - Deletion dialog with role confirmation.
- **API Calls**:
  - `GET /contracts` (with filter parameters).
  - `DELETE /contracts/{id}`.
- **Loading State**: Grid card placeholder elements.
- **Error State**: Reload warning panel.
- **Empty State**: Centered graphic with a "Click to Upload your first Contract" button.

### 3.5 Chat Workspace (RAG Panel)
The interactive split-screen workspace showing the contract PDF alongside an AI chat interface.
- **Components**:
  - **Document Viewer**: Split-screen PDF renderer utilizing `react-pdf`.
  - **Chat Console**: Streaming response window with citation anchors.
  - **Citation Links**: Direct triggers that highlight and scroll the PDF viewer to the corresponding cited page and text coordinate.
- **API Calls**:
  - `POST /chat` (Sends user query, streams back text and citations).
  - `GET /contracts/{id}/chunks` (Fetch document sections).
- **Loading State**: Message-bubble typing indicators.
- **Error State**: Chat warning alert ("Unable to connect, please retry query").
- **Empty State**: Suggested starter prompts (e.g., "What penalties exist?", "Can I terminate?").

### 3.6 Risk Report Page
The deep-dive compliance and risk mitigation workbook.
- **Components**:
  - Executive, Business, and Legal summary blocks.
  - Accordion listing specific risk detections grouped by severity.
  - Suggestion panel detailing redline suggestions with side-by-side alternative wordings.
  - Export bar (Download buttons for PDF/DOCX).
- **API Calls**:
  - `GET /contracts/{id}/report` (Retrieves structural risk summaries).
  - `POST /report` (Request export URL).
- **Loading State**: Full-page reports templates skeleton.
- **Error State**: Critical error panel indicating processing failure.
- **Empty State**: Display message: "No report generated yet. Process contract to view analysis."

### 3.7 Settings Page
Manage workspaces, organization preferences, and billing.
- **Components**:
  - Organization member directories with invite links and role settings dropdowns (Admin/Reviewer/Viewer).
  - Token API key generators for legal integrations.
- **API Calls**:
  - Clerk Org management endpoints.
- **Loading State**: Spinner fields loader.
- **Error State**: Save failures inline validation alerts.
- **Empty State**: N/A.
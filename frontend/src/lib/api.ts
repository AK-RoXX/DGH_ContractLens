/**
 * ContractLens API Client
 * Typed fetch wrappers for all backend endpoints.
 * Set NEXT_PUBLIC_API_URL in .env.local to override the default.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

interface ClerkClient {
  session?: {
    getToken(): Promise<string | null>;
  } | null;
}

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface Contract {
  id: string;
  title: string;
  file_type: "PDF" | "DOCX";
  status: "pending" | "processing" | "completed" | "failed";
  processing_step: string;
  progress_pct: number;
  page_count: number;
  chunk_count: number;
  error_message?: string | null;
  executive_summary?: string;
  legal_summary?: string;
  created_at: string;
}

export interface Progress {
  id: string;
  status: "pending" | "processing" | "completed" | "failed";
  processing_step: string;
  progress_pct: number;
  page_count: number;
  chunk_count: number;
  error_message?: string | null;
}

export interface Clause {
  id: string;
  contract_id: string;
  clause_type: string;
  extracted_text: string;
  explanation: string;
  confidence_score: number;
  page_number: number;
  created_at: string;
}

export interface Risk {
  id: string;
  contract_id: string;
  severity: "High" | "Medium" | "Low";
  example_text: string;
  reason: string;
  recommendation: string;
  page_number: number;
  created_at: string;
}

export interface ChatSession {
  id: string;
  contract_id: string;
  title: string;
  created_at: string;
}

export interface Message {
  id: string;
  session_id: string;
  sender: "user" | "ai";
  content: string;
  citations?: string | null;
  created_at: string;
}

export interface ChatResponse {
  message_id: string;
  answer: string;
  citations: Citation[];
}

export interface Citation {
  source_label: string;
  page_number: number;
  text_snippet: string;
}

export interface ObligationChange {
  change_type: "added" | "removed" | "modified";
  description: string;
  impact: "High" | "Medium" | "Low";
}

export interface ClauseDelta {
  added: string[];
  removed: string[];
  modified: string[];
}

export interface RiskDelta {
  new_high_risks: number;
  new_medium_risks: number;
  resolved_risks: number;
  overall_assessment: "More Favorable" | "Less Favorable" | "Neutral";
}

export interface DiffSummary {
  added_count: number;
  removed_count: number;
  similarity_pct: number;
  added_sample: string[];
  removed_sample: string[];
}

export interface Comparison {
  id: string;
  contract_v1_id: string;
  contract_v2_id: string;
  v1_title?: string;
  v2_title?: string;
  v1_file_type?: string;
  v2_file_type?: string;
  status: "processing" | "completed" | "failed";
  diff_summary?: DiffSummary | null;
  semantic_analysis?: string | null;
  obligation_changes?: ObligationChange[] | null;
  clause_delta?: ClauseDelta | null;
  risk_delta?: RiskDelta | null;
  error_message?: string | null;
  created_at: string;
}

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  // Inject Clerk session token dynamically in the browser environment
  let authHeader = {};
  if (typeof window !== "undefined") {
    const clerk = (window as Window & { Clerk?: ClerkClient }).Clerk;
    if (clerk?.session) {
      try {
        const token = await clerk.session.getToken();
        if (token) {
          authHeader = { Authorization: `Bearer ${token}` };
        }
      } catch (e) {
        console.warn("Failed to retrieve Clerk auth token", e);
      }
    }
  }

  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      ...(options?.body && !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
      ...authHeader,
      ...options?.headers,
    },
  });

  if (!response.ok) {
    const error = await response.json().catch(() => ({ detail: response.statusText }));
    throw new Error(error.detail ?? `Request failed: ${response.status}`);
  }

  return response.json() as Promise<T>;
}

// ─────────────────────────────────────────────────────────────────────────────
// Contracts
// ─────────────────────────────────────────────────────────────────────────────

export async function uploadContract(file: File, title?: string): Promise<Contract> {
  const form = new FormData();
  form.append("file", file);
  if (title) form.append("title", title);
  return request<Contract>("/api/contracts/", { method: "POST", body: form });
}

export interface ContractFilters {
  status?: string;
  file_type?: string;
  sort?: "newest" | "oldest" | "title_asc" | "title_desc";
}

export async function getContracts(filters: ContractFilters = {}): Promise<Contract[]> {
  const params = new URLSearchParams();
  if (filters.status)    params.set("status",    filters.status);
  if (filters.file_type) params.set("file_type", filters.file_type);
  if (filters.sort)      params.set("sort",      filters.sort);
  const qs = params.toString();
  return request<Contract[]>(`/api/contracts/${qs ? `?${qs}` : ""}`);
}

export async function getContract(id: string): Promise<Contract> {
  return request<Contract>(`/api/contracts/${id}`);
}

export async function getProgress(contractId: string): Promise<Progress> {
  return request<Progress>(`/api/contracts/${contractId}/progress`);
}

export async function deleteContract(id: string): Promise<void> {
  await request<void>(`/api/contracts/${id}`, { method: "DELETE" });
}

// ─────────────────────────────────────────────────────────────────────────────
// Analysis
// ─────────────────────────────────────────────────────────────────────────────

export async function getClauses(contractId: string): Promise<Clause[]> {
  return request<Clause[]>(`/api/contracts/${contractId}/clauses`);
}

export async function getRisks(contractId: string): Promise<Risk[]> {
  return request<Risk[]>(`/api/contracts/${contractId}/risks`);
}

export async function getSummary(
  contractId: string
): Promise<{ executive_summary: string; legal_summary: string }> {
  return request(`/api/contracts/${contractId}/summary`);
}

// ─────────────────────────────────────────────────────────────────────────────
// Chat
// ─────────────────────────────────────────────────────────────────────────────

export async function createChatSession(
  contractId: string,
  title = "New Chat"
): Promise<ChatSession> {
  return request<ChatSession>("/api/chat/sessions", {
    method: "POST",
    body: JSON.stringify({ contract_id: contractId, title }),
  });
}

export async function getChatSessions(contractId: string): Promise<ChatSession[]> {
  return request<ChatSession[]>(`/api/chat/sessions?contract_id=${contractId}`);
}

export async function getMessages(sessionId: string): Promise<Message[]> {
  return request<Message[]>(`/api/chat/sessions/${sessionId}/messages`);
}

export async function sendMessage(sessionId: string, query: string): Promise<ChatResponse> {
  return request<ChatResponse>("/api/chat/", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, query }),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Comparison
// ─────────────────────────────────────────────────────────────────────────────

export async function createComparison(
  contractV1Id: string,
  contractV2Id: string
): Promise<Comparison> {
  return request<Comparison>("/api/compare/", {
    method: "POST",
    body: JSON.stringify({ contract_v1_id: contractV1Id, contract_v2_id: contractV2Id }),
  });
}

export async function getComparison(id: string): Promise<Comparison> {
  return request<Comparison>(`/api/compare/${id}`);
}

export async function listComparisons(): Promise<Comparison[]> {
  return request<Comparison[]>("/api/compare/");
}

/**
 * ContractLens API Client
 * Typed fetch wrappers for all backend endpoints.
 * Set NEXT_PUBLIC_API_URL in .env.local to override the default.
 */

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────

export interface Contract {
  id: string;
  title: string;
  file_type: "PDF" | "DOCX";
  status: "pending" | "processing" | "completed" | "failed";
  executive_summary?: string;
  legal_summary?: string;
  created_at: string;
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

// ─────────────────────────────────────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────────────────────────────────────

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${url}`, {
    ...options,
    headers: {
      ...(options?.body && !(options.body instanceof FormData)
        ? { "Content-Type": "application/json" }
        : {}),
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

  return request<Contract>("/api/contracts/", {
    method: "POST",
    body: form,
  });
}

export async function getContracts(): Promise<Contract[]> {
  return request<Contract[]>("/api/contracts/");
}

export async function getContract(id: string): Promise<Contract> {
  return request<Contract>(`/api/contracts/${id}`);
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

export async function sendMessage(
  sessionId: string,
  query: string
): Promise<ChatResponse> {
  return request<ChatResponse>("/api/chat/", {
    method: "POST",
    body: JSON.stringify({ session_id: sessionId, query }),
  });
}

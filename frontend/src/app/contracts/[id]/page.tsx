"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import Sidebar from "@/components/Sidebar";
import {
  getContract,
  getProgress,
  getSummary,
  getClauses,
  getRisks,
  createChatSession,
  getChatSessions,
  getMessages,
  sendMessage,
  type Contract,
  type Clause,
  type Risk,
  type Message,
  type ChatSession,
} from "@/lib/api";

// ─────────────────────────────────────────────────────────────────────────────
// Sub-components
// ─────────────────────────────────────────────────────────────────────────────

function SeverityBadge({ severity }: { severity: string }) {
  const map: Record<string, string> = {
    High: "badge-high",
    Medium: "badge-medium",
    Low: "badge-low",
  };
  return <span className={`badge ${map[severity] ?? "badge-low"}`}>{severity}</span>;
}

function ConfidenceBar({ score }: { score: number }) {
  const pct = Math.round(score * 100);
  const color = pct >= 80 ? "#22c55e" : pct >= 60 ? "#f59e0b" : "#ef4444";
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div className="confidence-bar" style={{ flex: 1 }}>
        <div className="confidence-fill" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span style={{ fontSize: 11, color: "#8888aa", whiteSpace: "nowrap" }}>{pct}%</span>
    </div>
  );
}

function ClauseTypePill({ type }: { type: string }) {
  const colors: Record<string, { bg: string; color: string }> = {
    Confidentiality: { bg: "#6366f115", color: "#6366f1" },
    Indemnity: { bg: "#ef444415", color: "#ef4444" },
    Termination: { bg: "#f59e0b15", color: "#f59e0b" },
    "Governing Law": { bg: "#8b5cf615", color: "#8b5cf6" },
    "Payment Terms": { bg: "#22c55e15", color: "#22c55e" },
    "Intellectual Property": { bg: "#06b6d415", color: "#06b6d4" },
    "Force Majeure": { bg: "#f9731615", color: "#f97316" },
    "Non-Compete": { bg: "#ec489915", color: "#ec4899" },
    "Limitation of Liability": { bg: "#ef444415", color: "#ef4444" },
    Warranty: { bg: "#22c55e15", color: "#22c55e" },
    Arbitration: { bg: "#3b82f615", color: "#3b82f6" },
    "Dispute Resolution": { bg: "#3b82f615", color: "#3b82f6" },
  };
  const c = colors[type] ?? { bg: "#ffffff10", color: "#8888aa" };
  return (
    <span
      style={{
        display: "inline-block", fontSize: 11, fontWeight: 600,
        padding: "3px 10px", borderRadius: 100,
        background: c.bg, color: c.color,
        border: `1px solid ${c.color}30`,
      }}
    >
      {type}
    </span>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tab: Summary
// ─────────────────────────────────────────────────────────────────────────────

function SummaryTab({ contractId }: { contractId: string }) {
  const [summary, setSummary] = useState<{ executive_summary: string; legal_summary: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getSummary(contractId).then(setSummary).finally(() => setLoading(false));
  }, [contractId]);

  if (loading) return <LoadingCards />;

  return (
    <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
      <div className="card" style={{ gridColumn: "span 2" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div
            style={{
              width: 36, height: 36, borderRadius: 10, flexShrink: 0,
              background: "#6366f115", border: "1px solid #6366f130",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <span style={{ fontSize: 18 }}>⚡</span>
          </div>
          <div>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#f0f0ff" }}>Executive Summary</p>
            <p style={{ fontSize: 12, color: "#555577" }}>High-level overview for stakeholders</p>
          </div>
        </div>
        <p style={{ fontSize: 14, color: "#c0c0e0", lineHeight: 1.8 }}>
          {summary?.executive_summary || "No summary available."}
        </p>
      </div>

      <div className="card" style={{ gridColumn: "span 2" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
          <div
            style={{
              width: 36, height: 36, borderRadius: 10, flexShrink: 0,
              background: "#8b5cf615", border: "1px solid #8b5cf630",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}
          >
            <span style={{ fontSize: 18 }}>⚖️</span>
          </div>
          <div>
            <p style={{ fontSize: 15, fontWeight: 700, color: "#f0f0ff" }}>Legal Summary</p>
            <p style={{ fontSize: 12, color: "#555577" }}>Detailed legal provisions and risk overview</p>
          </div>
        </div>
        <p style={{ fontSize: 14, color: "#c0c0e0", lineHeight: 1.8 }}>
          {summary?.legal_summary || "No legal summary available."}
        </p>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tab: Clauses
// ─────────────────────────────────────────────────────────────────────────────

function ClausesTab({ contractId }: { contractId: string }) {
  const [clauses, setClauses] = useState<Clause[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getClauses(contractId).then(setClauses).finally(() => setLoading(false));
  }, [contractId]);

  if (loading) return <LoadingCards />;

  if (clauses.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: 60, color: "#555577" }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>🔍</div>
        <p style={{ fontSize: 14 }}>No clauses detected.</p>
      </div>
    );
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
        <p style={{ fontSize: 13, color: "#555577" }}>{clauses.length} clauses detected</p>
      </div>
      {clauses.map((clause, i) => (
        <div key={clause.id} className="card fade-in" style={{ animationDelay: `${i * 0.04}s` }}>
          <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 10, gap: 10 }}>
            <ClauseTypePill type={clause.clause_type} />
            <span style={{ fontSize: 12, color: "#555577", whiteSpace: "nowrap" }}>
              Page {clause.page_number}
            </span>
          </div>

          <p
            style={{
              fontSize: 13, color: "#c0c0e0", lineHeight: 1.7,
              borderLeft: "3px solid #303060", paddingLeft: 12, marginBottom: 12,
              fontStyle: "italic",
            }}
          >
            &ldquo;{clause.extracted_text}&rdquo;
          </p>

          <p style={{ fontSize: 13, color: "#8888aa", marginBottom: 10 }}>
            {clause.explanation}
          </p>

          <div>
            <p style={{ fontSize: 11, color: "#555577", marginBottom: 5 }}>
              Confidence
            </p>
            <ConfidenceBar score={clause.confidence_score} />
          </div>
        </div>
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tab: Risks
// ─────────────────────────────────────────────────────────────────────────────

function RisksTab({ contractId }: { contractId: string }) {
  const [risks, setRisks] = useState<Risk[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getRisks(contractId).then(setRisks).finally(() => setLoading(false));
  }, [contractId]);

  if (loading) return <LoadingCards />;

  if (risks.length === 0) {
    return (
      <div style={{ textAlign: "center", padding: 60, color: "#555577" }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
        <p style={{ fontSize: 14 }}>No risks identified.</p>
      </div>
    );
  }

  const grouped = {
    High: risks.filter((r) => r.severity === "High"),
    Medium: risks.filter((r) => r.severity === "Medium"),
    Low: risks.filter((r) => r.severity === "Low"),
  };

  const sectionColor: Record<string, string> = {
    High: "#ef4444", Medium: "#f59e0b", Low: "#22c55e",
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
      {/* Summary pills */}
      <div style={{ display: "flex", gap: 10 }}>
        {Object.entries(grouped).map(([sev, items]) => (
          <div
            key={sev}
            style={{
              padding: "10px 18px", borderRadius: 12,
              background: `${sectionColor[sev]}10`,
              border: `1px solid ${sectionColor[sev]}25`,
              textAlign: "center",
            }}
          >
            <p style={{ fontSize: 22, fontWeight: 800, color: sectionColor[sev], lineHeight: 1 }}>
              {items.length}
            </p>
            <p style={{ fontSize: 12, color: "#8888aa", marginTop: 4 }}>{sev} Risk</p>
          </div>
        ))}
      </div>

      {Object.entries(grouped).map(([sev, items]) =>
        items.length === 0 ? null : (
          <div key={sev}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
              <div
                style={{
                  width: 10, height: 10, borderRadius: "50%",
                  background: sectionColor[sev],
                  boxShadow: `0 0 8px ${sectionColor[sev]}80`,
                }}
              />
              <h3 style={{ fontSize: 14, fontWeight: 700, color: "#f0f0ff" }}>
                {sev} Severity
              </h3>
              <span style={{ fontSize: 12, color: "#555577" }}>({items.length})</span>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {items.map((risk, i) => (
                <div
                  key={risk.id}
                  className="card fade-in"
                  style={{
                    borderLeft: `3px solid ${sectionColor[sev]}`,
                    animationDelay: `${i * 0.05}s`,
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                    <SeverityBadge severity={risk.severity} />
                    <span style={{ fontSize: 12, color: "#555577" }}>Page {risk.page_number}</span>
                  </div>

                  <p
                    style={{
                      fontSize: 13, color: "#c0c0e0", lineHeight: 1.7,
                      borderLeft: "3px solid #303060", paddingLeft: 12, marginBottom: 12,
                      fontStyle: "italic",
                    }}
                  >
                    &ldquo;{risk.example_text}&rdquo;
                  </p>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
                    <div style={{ background: "#ef444408", border: "1px solid #ef444415", borderRadius: 10, padding: "10px 12px" }}>
                      <p style={{ fontSize: 11, fontWeight: 600, color: "#ef4444", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Why it&apos;s risky
                      </p>
                      <p style={{ fontSize: 13, color: "#c0c0e0", lineHeight: 1.6 }}>{risk.reason}</p>
                    </div>
                    <div style={{ background: "#22c55e08", border: "1px solid #22c55e15", borderRadius: 10, padding: "10px 12px" }}>
                      <p style={{ fontSize: 11, fontWeight: 600, color: "#22c55e", marginBottom: 5, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                        Recommendation
                      </p>
                      <p style={{ fontSize: 13, color: "#c0c0e0", lineHeight: 1.6 }}>{risk.recommendation}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      )}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Tab: Chat
// ─────────────────────────────────────────────────────────────────────────────

function ChatTab({ contractId }: { contractId: string }) {
  const [session, setSession] = useState<ChatSession | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [query, setQuery] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingSession, setLoadingSession] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    (async () => {
      try {
        const sessions = await getChatSessions(contractId);
        let s = sessions[0];
        if (!s) {
          s = await createChatSession(contractId);
        }
        setSession(s);
        const msgs = await getMessages(s.id);
        setMessages(msgs);
      } finally {
        setLoadingSession(false);
      }
    })();
  }, [contractId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = async () => {
    if (!query.trim() || !session || sending) return;
    const q = query.trim();
    setQuery("");
    setSending(true);

    const tempId = `temp-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      { id: tempId, session_id: session.id, sender: "user", content: q, created_at: new Date().toISOString() },
    ]);

    try {
      const result = await sendMessage(session.id, q);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== tempId),
        { id: `user-${tempId}`, session_id: session.id, sender: "user", content: q, created_at: new Date().toISOString() },
        { id: result.message_id, session_id: session.id, sender: "ai", content: result.answer, citations: JSON.stringify(result.citations), created_at: new Date().toISOString() },
      ]);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  if (loadingSession) return <LoadingCards count={1} />;

  const starters = [
    "What is the liability cap in this contract?",
    "Are there any Non-Compete clauses?",
    "What are the termination conditions?",
    "Who is responsible for data breaches?",
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 280px)", minHeight: 480 }}>
      <div
        style={{
          flex: 1, overflowY: "auto", padding: "16px 0",
          display: "flex", flexDirection: "column", gap: 16,
        }}
      >
        {messages.length === 0 ? (
          <div style={{ textAlign: "center", paddingTop: 40 }}>
            <div
              style={{
                width: 64, height: 64, borderRadius: 18, margin: "0 auto 16px",
                background: "linear-gradient(135deg, #6366f120, #8b5cf610)",
                border: "1px solid #6366f130",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 28,
              }}
            >
              💬
            </div>
            <p style={{ fontSize: 16, fontWeight: 600, color: "#f0f0ff", marginBottom: 8 }}>
              Ask anything about this contract
            </p>
            <p style={{ fontSize: 13, color: "#555577", marginBottom: 24 }}>
              Made with Love for DGH
            </p>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, maxWidth: 500, margin: "0 auto" }}>
              {starters.map((s) => (
                <button
                  key={s}
                  className="btn-ghost"
                  onClick={() => setQuery(s)}
                  style={{ fontSize: 12, padding: "8px 12px", textAlign: "left" }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className="fade-in"
              style={{
                display: "flex",
                justifyContent: msg.sender === "user" ? "flex-end" : "flex-start",
              }}
            >
              {msg.sender === "ai" && (
                <div
                  style={{
                    width: 32, height: 32, borderRadius: "50%", flexShrink: 0,
                    background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 14, marginRight: 10, alignSelf: "flex-end",
                  }}
                >
                  ✨
                </div>
              )}
              <div>
                <div className={msg.sender === "user" ? "chat-bubble-user" : "chat-bubble-ai"}>
                  <p style={{ whiteSpace: "pre-wrap" }}>{msg.content}</p>
                </div>
                {msg.sender === "ai" && msg.citations && (() => {
                  try {
                    const cits = JSON.parse(msg.citations);
                    if (cits.length > 0) {
                      return (
                        <div style={{ marginTop: 8, display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {cits.slice(0, 3).map((c: { source_label: string; page_number: number }, i: number) => (
                            <span
                              key={i}
                              style={{
                                fontSize: 11, padding: "3px 8px", borderRadius: 6,
                                background: "#6366f115", border: "1px solid #6366f130",
                                color: "#6366f1",
                              }}
                            >
                              {c.source_label} · Page {c.page_number}
                            </span>
                          ))}
                        </div>
                      );
                    }
                  } catch { /* ignore */ }
                  return null;
                })()}
              </div>
            </div>
          ))
        )}

        {sending && (
          <div style={{ display: "flex", alignItems: "flex-end", gap: 10 }}>
            <div
              style={{
                width: 32, height: 32, borderRadius: "50%",
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 14,
              }}
            >
              ✨
            </div>
            <div className="chat-bubble-ai" style={{ padding: "14px 18px" }}>
              <div style={{ display: "flex", gap: 5 }}>
                {[0, 1, 2].map((i) => (
                  <div key={i} className="pulse-dot" style={{ animationDelay: `${i * 0.2}s` }} />
                ))}
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      <div
        style={{
          borderTop: "1px solid #252545", paddingTop: 16,
          display: "flex", gap: 10, alignItems: "flex-end",
        }}
      >
        <textarea
          className="input"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSend(); } }}
          placeholder="Ask a question about this contract... (Enter to send)"
          rows={2}
          style={{ resize: "none", flex: 1 }}
          disabled={sending}
        />
        <button
          className="btn-primary"
          onClick={handleSend}
          disabled={!query.trim() || sending}
          style={{ padding: "10px 16px", alignSelf: "stretch", opacity: (!query.trim() || sending) ? 0.5 : 1 }}
        >
          {sending ? <div className="spinner" /> : (
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24">
              <path d="M22 2L11 13M22 2L15 22l-4-9-9-4 20-7z" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          )}
        </button>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Shared loading skeleton
// ─────────────────────────────────────────────────────────────────────────────

function LoadingCards({ count = 3 }: { count?: number }) {
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          style={{
            height: 120, borderRadius: 14, background: "#14142a",
            border: "1px solid #252545",
            opacity: 0.6 - i * 0.15,
          }}
        />
      ))}
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Processing view — shown while AI pipeline is running
// ─────────────────────────────────────────────────────────────────────────────

const PIPELINE_STEPS = [
  { key: "Saving File",           pct: 5  },
  { key: "Extracting Text",       pct: 10 },
  { key: "Chunking Document",     pct: 22 },
  { key: "Building Search Index", pct: 36 },
  { key: "Detecting Clauses",     pct: 52 },
  { key: "Analyzing Risks",       pct: 70 },
  { key: "Generating Summary",    pct: 88 },
];

function ProcessingView({
  contract,
  onComplete,
}: {
  contract: Contract;
  onComplete: () => void;
}) {
  const [pct, setPct]   = useState(contract.progress_pct ?? 0);
  const [step, setStep] = useState(contract.processing_step ?? "Starting…");
  const ref = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    ref.current = setInterval(async () => {
      try {
        const prog = await getProgress(contract.id);
        setPct(prog.progress_pct ?? 0);
        setStep(prog.processing_step ?? "");
        if (prog.status === "completed" || prog.status === "failed") {
          clearInterval(ref.current!);
          onComplete();
        }
      } catch { /* ignore polling errors */ }
    }, 2500);
    return () => { if (ref.current) clearInterval(ref.current); };
  }, [contract.id, onComplete]);

  const activeIndex = PIPELINE_STEPS.findIndex(s => step === s.key);

  return (
    <div style={{
      background: "linear-gradient(135deg, #0d0d2b, #12122a)",
      border: "1px solid #6366f130",
      borderRadius: 18, padding: "48px 40px", textAlign: "center",
    }}>
      {/* Spinner ring */}
      <div style={{ position: "relative", width: 80, height: 80, margin: "0 auto 28px" }}>
        <div style={{
          width: 80, height: 80, borderRadius: "50%",
          border: "3px solid #1a1a3e",
          position: "absolute",
        }} />
        <div style={{
          width: 80, height: 80, borderRadius: "50%",
          border: "3px solid transparent",
          borderTop: "3px solid #6366f1",
          borderRight: "3px solid #8b5cf6",
          position: "absolute",
          animation: "spin 1.2s linear infinite",
        }} />
        <div style={{
          position: "absolute", inset: 0,
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 26,
        }}>
          ⚡
        </div>
      </div>

      <h2 style={{ fontSize: 20, fontWeight: 800, color: "#e2e8f0", marginBottom: 8 }}>
        AI Pipeline Running
      </h2>
      <p style={{ fontSize: 15, color: "#6366f1", fontWeight: 600, marginBottom: 28 }}>
        {step === "completed" ? "Finishing up…" : (step || "Starting…")}
      </p>

      {/* Progress bar */}
      <div style={{ maxWidth: 400, margin: "0 auto 28px" }}>
        <div style={{
          height: 6, background: "#1a1a3e", borderRadius: 99,
          overflow: "hidden", marginBottom: 8,
        }}>
          <div style={{
            height: "100%", width: `${pct}%`,
            background: "linear-gradient(90deg, #6366f1, #8b5cf6)",
            transition: "width 0.6s ease",
            borderRadius: 99,
          }} />
        </div>
        <p style={{ fontSize: 13, color: "#555577" }}>{pct}% complete</p>
      </div>

      {/* Step pills */}
      <div style={{
        display: "flex", justifyContent: "center", gap: 6, flexWrap: "wrap",
        maxWidth: 520, margin: "0 auto",
      }}>
        {PIPELINE_STEPS.map((s, i) => {
          const done   = pct >= s.pct;
          const active = i === activeIndex;
          return (
            <span key={s.key} style={{
              padding: "4px 10px", borderRadius: 99, fontSize: 11, fontWeight: 600,
              background: done ? "#6366f120" : "#0d0d2b",
              color: done ? "#6366f1" : "#333355",
              border: `1px solid ${active ? "#6366f1" : done ? "#6366f130" : "#151530"}`,
              transition: "all 0.4s",
            }}>
              {done && !active ? "✓ " : ""}{s.key}
            </span>
          );
        })}
      </div>

      <p style={{ fontSize: 12, color: "#333355", marginTop: 24 }}>
        Large documents (50–100 pages) may take 60–120 seconds
      </p>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Failed view
// ─────────────────────────────────────────────────────────────────────────────

function FailedView({ contract }: { contract: Contract }) {
  const router = useRouter();
  return (
    <div style={{
      background: "#ef444408", border: "1px solid #ef444425",
      borderRadius: 18, padding: "48px 40px", textAlign: "center",
    }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>⚠️</div>
      <h2 style={{ fontSize: 20, fontWeight: 800, color: "#ef4444", marginBottom: 10 }}>
        Processing Failed
      </h2>
      <p style={{
        fontSize: 14, color: "#9999bb", maxWidth: 480,
        margin: "0 auto 24px", lineHeight: 1.6,
      }}>
        {contract.error_message ?? "An unexpected error occurred while processing this contract."}
      </p>
      <button
        onClick={() => router.push("/")}
        style={{
          padding: "10px 24px", borderRadius: 8, fontSize: 13, fontWeight: 600,
          background: "#ef4444", color: "#fff", border: "none", cursor: "pointer",
        }}>
        ← Back to Dashboard
      </button>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────────────────────
// Main Contract Detail Page
// ─────────────────────────────────────────────────────────────────────────────

type TabId = "summary" | "clauses" | "risks" | "chat";

const TABS: { id: TabId; label: string; icon: string }[] = [
  { id: "summary", label: "Summary", icon: "📋" },
  { id: "clauses", label: "Clauses", icon: "🔍" },
  { id: "risks",   label: "Risks",   icon: "⚠️" },
  { id: "chat",    label: "Chat",    icon: "💬" },
];

export default function ContractDetailPage() {
  const { id }  = useParams<{ id: string }>();
  const router  = useRouter();
  const { isLoaded, userId } = useAuth();
  const [contract,  setContract]  = useState<Contract | null>(null);
  const [activeTab, setActiveTab] = useState<TabId>("summary");
  const [loading,   setLoading]   = useState(true);

  const fetchContract = useCallback(async () => {
    if (!id) return;
    try {
      const c = await getContract(id);
      setContract(c);
    } catch {
      router.push("/");
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    if (isLoaded && !userId) {
      router.replace("/");
    }
  }, [isLoaded, userId, router]);

  useEffect(() => {
    if (!isLoaded || !userId || !id) return;
    let cancelled = false;
    (async () => {
      try {
        const c = await getContract(id);
        if (!cancelled) setContract(c);
      } catch {
        if (!cancelled) router.push("/");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isLoaded, userId, id, router]);

  /* ── Loading skeleton ──────────────────────────────────────────────────── */
  if (loading || !contract) {
    return (
      <div className="app-container" style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar />
        <main className="app-main" style={{ flex: 1, padding: "32px 40px" }}>
          <LoadingCards />
        </main>
      </div>
    );
  }

  const breadcrumb = (
    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 24, fontSize: 13, color: "#555577" }}>
      <button
        onClick={() => router.push("/")}
        style={{ background: "none", border: "none", color: "#6366f1", cursor: "pointer", fontSize: 13, fontFamily: "'Outfit', sans-serif", padding: 0 }}
      >
        Dashboard
      </button>
      <span>/</span>
      <span style={{ color: "#8888aa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", maxWidth: 320 }}>
        {contract.title}
      </span>
    </div>
  );

  /* ── Processing view ───────────────────────────────────────────────────── */
  if (contract.status === "processing" || contract.status === "pending") {
    return (
      <div className="app-container" style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar />
        <main className="app-main" style={{ flex: 1, padding: "32px 40px" }}>
          {breadcrumb}
          <div style={{
            marginBottom: 20, padding: "14px 20px",
            background: "#0d0d2b", border: "1px solid #1a1a3e", borderRadius: 12,
          }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#e2e8f0" }}>{contract.title}</p>
            <p style={{ fontSize: 11, color: "#555577", marginTop: 2 }}>
              {contract.file_type} · Queued for analysis
            </p>
          </div>
          <ProcessingView contract={contract} onComplete={fetchContract} />
        </main>
        <style>{`@keyframes spin { to{transform:rotate(360deg)} }`}</style>
      </div>
    );
  }

  /* ── Failed view ───────────────────────────────────────────────────────── */
  if (contract.status === "failed") {
    return (
      <div className="app-container" style={{ display: "flex", minHeight: "100vh" }}>
        <Sidebar />
        <main className="app-main" style={{ flex: 1, padding: "32px 40px" }}>
          {breadcrumb}
          <FailedView contract={contract} />
        </main>
      </div>
    );
  }

  /* ── Completed view (analysis tabs) ────────────────────────────────────── */
  return (
    <div className="app-container" style={{ display: "flex", minHeight: "100vh" }}>
      <Sidebar />
      <main className="app-main" style={{ flex: 1, padding: "32px 40px" }}>
        {breadcrumb}

        {/* Header card */}
        <div className="card" style={{ marginBottom: 28 }}>
          <div style={{ display: "flex", alignItems: "flex-start", gap: 16 }}>
            <div
              style={{
                width: 52, height: 52, borderRadius: 14, flexShrink: 0,
                background: contract.file_type === "PDF" ? "#ef444410" : "#3b82f610",
                border: `1px solid ${contract.file_type === "PDF" ? "#ef444425" : "#3b82f625"}`,
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 22,
              }}
            >
              📄
            </div>
            <div style={{ flex: 1 }}>
              <h1 style={{ fontSize: 20, fontWeight: 800, color: "#f0f0ff", marginBottom: 6 }}>
                {contract.title}
              </h1>
              <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                <span
                  style={{
                    fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6,
                    background: contract.file_type === "PDF" ? "#ef444415" : "#3b82f615",
                    color: contract.file_type === "PDF" ? "#ef4444" : "#3b82f6",
                    border: `1px solid ${contract.file_type === "PDF" ? "#ef444430" : "#3b82f630"}`,
                  }}
                >
                  {contract.file_type}
                </span>
                <span className="badge badge-completed">✓ Analysis Complete</span>
                {contract.page_count > 0 && (
                  <span style={{ fontSize: 12, color: "#555577" }}>
                    {contract.page_count} pages · {contract.chunk_count} chunks
                  </span>
                )}
                <span style={{ fontSize: 12, color: "#555577" }}>
                  {new Date(contract.created_at).toLocaleDateString("en-US", {
                    month: "long", day: "numeric", year: "numeric",
                  })}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Tab bar */}
        <div className="tab-bar" style={{ marginBottom: 24 }}>
          {TABS.map((tab) => (
            <button
              key={tab.id}
              className={`tab-item ${activeTab === tab.id ? "active" : ""}`}
              onClick={() => setActiveTab(tab.id)}
              id={`tab-${tab.id}`}
            >
              <span>{tab.icon}</span>
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content — only rendered when completed */}
        <div className="fade-in" key={activeTab}>
          {activeTab === "summary" && <SummaryTab contractId={id!} />}
          {activeTab === "clauses" && <ClausesTab contractId={id!} />}
          {activeTab === "risks"   && <RisksTab   contractId={id!} />}
          {activeTab === "chat"    && <ChatTab     contractId={id!} />}
        </div>
      </main>
    </div>
  );
}

"use client";
import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import Sidebar from "@/components/Sidebar";
import {
  getContracts, createComparison, getComparison,
  Contract, Comparison, ObligationChange, RiskDelta, ClauseDelta, DiffSummary,
} from "@/lib/api";

/* ── helpers ──────────────────────────────────────────────────────────────── */

function ImpactBadge({ impact }: { impact: string }) {
  const cfg: Record<string, { bg: string; color: string }> = {
    High: { bg: "#ef444415", color: "#ef4444" },
    Medium: { bg: "#f59e0b15", color: "#f59e0b" },
    Low: { bg: "#22c55e15", color: "#22c55e" },
  };
  const c = cfg[impact] ?? cfg.Medium;
  return (
    <span style={{
      padding: "2px 8px", borderRadius: 5, fontSize: 10, fontWeight: 700,
      background: c.bg, color: c.color,
    }}>
      {impact}
    </span>
  );
}

function ChangeTypePill({ type }: { type: string }) {
  const cfg: Record<string, { bg: string; color: string; icon: string }> = {
    added: { bg: "#22c55e15", color: "#22c55e", icon: "+" },
    removed: { bg: "#ef444415", color: "#ef4444", icon: "−" },
    modified: { bg: "#f59e0b15", color: "#f59e0b", icon: "~" },
  };
  const c = cfg[type] ?? cfg.modified;
  return (
    <span style={{
      width: 22, height: 22, borderRadius: "50%", fontSize: 13, fontWeight: 800,
      background: c.bg, color: c.color,
      display: "inline-flex", alignItems: "center", justifyContent: "center",
      flexShrink: 0,
    }}>
      {c.icon}
    </span>
  );
}

function AssessmentBadge({ assessment }: { assessment: string }) {
  const cfg: Record<string, { bg: string; color: string; icon: string }> = {
    "More Favorable": { bg: "#22c55e15", color: "#22c55e", icon: "↑" },
    "Less Favorable": { bg: "#ef444415", color: "#ef4444", icon: "↓" },
    "Neutral": { bg: "#6366f115", color: "#6366f1", icon: "→" },
  };
  const c = cfg[assessment] ?? cfg.Neutral;
  return (
    <span style={{
      padding: "6px 14px", borderRadius: 8, fontSize: 13, fontWeight: 700,
      background: c.bg, color: c.color,
    }}>
      {c.icon} {assessment}
    </span>
  );
}

/* ── main component ───────────────────────────────────────────────────────── */

export default function ComparePage() {
  const router = useRouter();
  const { isLoaded, userId } = useAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [v1Id, setV1Id] = useState("");
  const [v2Id, setV2Id] = useState("");
  const [comparison, setComparison] = useState<Comparison | null>(null);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (isLoaded && !userId) {
      router.replace("/");
    }
  }, [isLoaded, userId, router]);

  useEffect(() => {
    if (isLoaded && userId) {
      getContracts({ status: "completed", sort: "newest" })
        .then(setContracts)
        .catch(() => { });
    }
  }, [isLoaded, userId]);

  const stopPolling = () => {
    if (pollingRef.current) { clearInterval(pollingRef.current); pollingRef.current = null; }
  };

  const pollComparison = useCallback((compId: string) => {
    stopPolling();
    pollingRef.current = setInterval(async () => {
      try {
        const updated = await getComparison(compId);
        setComparison(updated);
        if (updated.status !== "processing") {
          stopPolling();
          setRunning(false);
        }
      } catch { /* ignore */ }
    }, 3000);
  }, []);

  useEffect(() => () => stopPolling(), []);

  const handleCompare = async () => {
    if (!v1Id || !v2Id) { setError("Please select both documents."); return; }
    if (v1Id === v2Id) { setError("Select two different documents."); return; }
    setError(null);
    setComparison(null);
    setRunning(true);
    try {
      const comp = await createComparison(v1Id, v2Id);
      setComparison(comp);
      pollComparison(comp.id);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Comparison failed.");
      setRunning(false);
    }
  };

  /* ── parsed fields ── */
  const diff = comparison?.diff_summary as DiffSummary | null | undefined;
  const obligations = comparison?.obligation_changes as ObligationChange[] | null | undefined;
  const clauseDelta = comparison?.clause_delta as ClauseDelta | null | undefined;
  const riskDelta = comparison?.risk_delta as RiskDelta | null | undefined;

  const completed = comparison?.status === "completed";
  const v1Label = contracts.find(c => c.id === v1Id)?.title || "Document V1";
  const v2Label = contracts.find(c => c.id === v2Id)?.title || "Document V2";

  return (
    <div className="app-container" style={{ display: "flex", minHeight: "100vh", background: "#080818" }}>
      <Sidebar />
      <main className="app-main" style={{ flex: 1, padding: "40px 48px", overflowY: "auto" }}>

        {/* Header */}
        <div style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800, color: "#e2e8f0", marginBottom: 6 }}>
            Version Comparison
          </h1>
          <p style={{ fontSize: 14, color: "#555577" }}>
            Compare two contracts to detect legal obligation changes, new risks, and clause deltas
          </p>
        </div>

        {/* Selector card */}
        <div style={{
          background: "linear-gradient(135deg, #0d0d2b, #12122a)",
          border: "1px solid #1a1a3e",
          borderRadius: 16, padding: "28px 28px 24px",
          marginBottom: 36,
        }}>
          <h2 style={{ fontSize: 15, fontWeight: 700, color: "#e2e8f0", marginBottom: 20 }}>
            Select Documents to Compare
          </h2>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, marginBottom: 20 }}>
            {/* V1 */}
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#6366f1", display: "block", marginBottom: 8 }}>
                CONTRACT V1 (Original)
              </label>
              <select
                id="v1-select"
                value={v1Id}
                onChange={e => setV1Id(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 8, fontSize: 13,
                  background: "#0a0a20", border: "1px solid #252545",
                  color: "#e2e8f0", outline: "none", cursor: "pointer",
                }}>
                <option value="">— Select document —</option>
                {contracts.filter(c => c.id !== v2Id).map(c => (
                  <option key={c.id} value={c.id}>{c.title} ({c.file_type})</option>
                ))}
              </select>
            </div>

            {/* V2 */}
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: "#8b5cf6", display: "block", marginBottom: 8 }}>
                CONTRACT V2 (Revised)
              </label>
              <select
                id="v2-select"
                value={v2Id}
                onChange={e => setV2Id(e.target.value)}
                style={{
                  width: "100%", padding: "10px 14px", borderRadius: 8, fontSize: 13,
                  background: "#0a0a20", border: "1px solid #252545",
                  color: "#e2e8f0", outline: "none", cursor: "pointer",
                }}>
                <option value="">— Select document —</option>
                {contracts.filter(c => c.id !== v1Id).map(c => (
                  <option key={c.id} value={c.id}>{c.title} ({c.file_type})</option>
                ))}
              </select>
            </div>
          </div>

          {error && (
            <p style={{ fontSize: 13, color: "#ef4444", marginBottom: 14 }}>{error}</p>
          )}

          <button
            id="run-comparison-btn"
            onClick={handleCompare}
            disabled={running || !v1Id || !v2Id}
            style={{
              padding: "11px 28px", borderRadius: 8, fontSize: 14, fontWeight: 700,
              background: running || !v1Id || !v2Id
                ? "#1a1a3e"
                : "linear-gradient(135deg, #6366f1, #8b5cf6)",
              color: running || !v1Id || !v2Id ? "#555577" : "#fff",
              border: "none", cursor: running || !v1Id || !v2Id ? "not-allowed" : "pointer",
              boxShadow: (!running && v1Id && v2Id) ? "0 4px 20px #6366f130" : "none",
              transition: "all 0.2s",
            }}>
            {running ? "⚙ Analysing…" : "⚡ Run Comparison"}
          </button>
        </div>

        {/* Processing state */}
        {comparison?.status === "processing" && (
          <div style={{
            background: "#0d0d2b", border: "1px solid #6366f130",
            borderRadius: 14, padding: "32px", textAlign: "center", marginBottom: 28,
          }}>
            <div style={{
              width: 44, height: 44, border: "3px solid #6366f120",
              borderTop: "3px solid #6366f1",
              borderRadius: "50%", margin: "0 auto 16px",
              animation: "spin 1s linear infinite",
            }} />
            <p style={{ fontSize: 15, fontWeight: 600, color: "#e2e8f0", marginBottom: 6 }}>
              Comparing <span style={{ color: "#6366f1" }}>{v1Label}</span> with <span style={{ color: "#8b5cf6" }}>{v2Label}</span>
            </p>
            <p style={{ fontSize: 13, color: "#555577" }}>
              Running comparison analysis. Please Wait while your documents are processed.            </p>
          </div>
        )}

        {/* Failed state */}
        {comparison?.status === "failed" && (
          <div style={{
            background: "#ef444408", border: "1px solid #ef444425",
            borderRadius: 14, padding: "24px", marginBottom: 28,
          }}>
            <p style={{ fontSize: 14, color: "#ef4444", fontWeight: 600 }}>
              Comparison failed: {comparison.error_message}
            </p>
          </div>
        )}

        {/* Results */}
        {completed && (
          <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>

            {/* Similarity header */}
            {diff && (
              <div style={{
                background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                border: "1px solid #1a1a3e", borderRadius: 14, padding: "24px 28px",
                display: "flex", alignItems: "center", gap: 32, flexWrap: "wrap",
              }}>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 600, color: "#8888aa", textTransform: "uppercase", marginBottom: 4 }}>
                    Similarity
                  </p>
                  <p style={{ fontSize: 36, fontWeight: 800, color: "#e2e8f0" }}>
                    {diff.similarity_pct}%
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 600, color: "#22c55e", textTransform: "uppercase", marginBottom: 4 }}>
                    Lines Added in V2
                  </p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: "#22c55e" }}>
                    +{diff.added_count}
                  </p>
                </div>
                <div>
                  <p style={{ fontSize: 11, fontWeight: 600, color: "#ef4444", textTransform: "uppercase", marginBottom: 4 }}>
                    Lines Removed from V1
                  </p>
                  <p style={{ fontSize: 28, fontWeight: 700, color: "#ef4444" }}>
                    −{diff.removed_count}
                  </p>
                </div>
                {riskDelta && (
                  <div style={{ marginLeft: "auto" }}>
                    <p style={{ fontSize: 11, fontWeight: 600, color: "#8888aa", marginBottom: 8 }}>
                      Overall Assessment
                    </p>
                    <AssessmentBadge assessment={riskDelta.overall_assessment} />
                  </div>
                )}
              </div>
            )}

            {/* Semantic summary */}
            {comparison?.semantic_analysis && (
              <div style={{
                background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                border: "1px solid #1a1a3e", borderRadius: 14, padding: "24px 28px",
              }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
                  🧠 Semantic Summary
                </h3>
                <p style={{ fontSize: 14, color: "#9999bb", lineHeight: 1.7 }}>
                  {comparison.semantic_analysis}
                </p>
              </div>
            )}

            {/* Two-column: obligation changes + clause delta */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

              {/* Obligation changes */}
              <div style={{
                background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                border: "1px solid #1a1a3e", borderRadius: 14, padding: "24px 28px",
              }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", marginBottom: 16, display: "flex", alignItems: "center", gap: 8 }}>
                  ⚖️ Obligation Changes
                  {obligations && (
                    <span style={{ fontSize: 12, background: "#6366f115", color: "#6366f1", padding: "2px 7px", borderRadius: 99 }}>
                      {obligations.length}
                    </span>
                  )}
                </h3>
                {!obligations || obligations.length === 0 ? (
                  <p style={{ fontSize: 13, color: "#555577" }}>No obligation changes detected.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    {obligations.map((o, i) => (
                      <div key={i} style={{
                        display: "flex", gap: 12, alignItems: "flex-start",
                        padding: "12px 14px", background: "#0a0a20",
                        border: "1px solid #151530", borderRadius: 10,
                      }}>
                        <ChangeTypePill type={o.change_type} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p style={{ fontSize: 13, color: "#e2e8f0", lineHeight: 1.5, marginBottom: 6 }}>
                            {o.description}
                          </p>
                          <ImpactBadge impact={o.impact} />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Clause delta */}
              <div style={{
                background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                border: "1px solid #1a1a3e", borderRadius: 14, padding: "24px 28px",
              }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", marginBottom: 16 }}>
                  📋 Clause Changes
                </h3>
                {!clauseDelta ? (
                  <p style={{ fontSize: 13, color: "#555577" }}>No clause data available.</p>
                ) : (
                  <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                    {clauseDelta.added.length > 0 && (
                      <div>
                        <p style={{ fontSize: 11, fontWeight: 700, color: "#22c55e", marginBottom: 8 }}>
                          + ADDED IN V2
                        </p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {clauseDelta.added.map((cl, i) => (
                            <span key={i} style={{
                              padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                              background: "#22c55e15", color: "#22c55e",
                            }}>{cl}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {clauseDelta.removed.length > 0 && (
                      <div>
                        <p style={{ fontSize: 11, fontWeight: 700, color: "#ef4444", marginBottom: 8 }}>
                          − REMOVED FROM V1
                        </p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {clauseDelta.removed.map((cl, i) => (
                            <span key={i} style={{
                              padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                              background: "#ef444415", color: "#ef4444",
                            }}>{cl}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {clauseDelta.modified.length > 0 && (
                      <div>
                        <p style={{ fontSize: 11, fontWeight: 700, color: "#f59e0b", marginBottom: 8 }}>
                          ~ MODIFIED
                        </p>
                        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                          {clauseDelta.modified.map((cl, i) => (
                            <span key={i} style={{
                              padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
                              background: "#f59e0b15", color: "#f59e0b",
                            }}>{cl}</span>
                          ))}
                        </div>
                      </div>
                    )}
                    {!clauseDelta.added.length && !clauseDelta.removed.length && !clauseDelta.modified.length && (
                      <p style={{ fontSize: 13, color: "#555577" }}>No clause changes detected.</p>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Risk delta */}
            {riskDelta && (
              <div style={{
                background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                border: "1px solid #1a1a3e", borderRadius: 14, padding: "24px 28px",
              }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", marginBottom: 18 }}>
                  ⚠️ Risk Delta
                </h3>
                <div style={{ display: "flex", gap: 28, flexWrap: "wrap" }}>
                  {[
                    { label: "New High Risks", val: riskDelta.new_high_risks, color: "#ef4444" },
                    { label: "New Medium Risks", val: riskDelta.new_medium_risks, color: "#f59e0b" },
                    { label: "Resolved Risks", val: riskDelta.resolved_risks, color: "#22c55e" },
                  ].map(r => (
                    <div key={r.label} style={{
                      background: "#0a0a20", border: "1px solid #151530",
                      borderRadius: 12, padding: "16px 22px", textAlign: "center",
                    }}>
                      <p style={{ fontSize: 28, fontWeight: 800, color: r.color, marginBottom: 4 }}>
                        {r.val}
                      </p>
                      <p style={{ fontSize: 12, color: "#8888aa" }}>{r.label}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Text diff sample */}
            {diff && (diff.added_sample.length > 0 || diff.removed_sample.length > 0) && (
              <div style={{
                background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                border: "1px solid #1a1a3e", borderRadius: 14, padding: "24px 28px",
              }}>
                <h3 style={{ fontSize: 14, fontWeight: 700, color: "#e2e8f0", marginBottom: 16 }}>
                  🔍 Text Diff Sample
                </h3>
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
                  <div>
                    <p style={{ fontSize: 11, fontWeight: 700, color: "#ef4444", marginBottom: 8 }}>
                      REMOVED FROM V1
                    </p>
                    <div style={{
                      background: "#0a0a20", border: "1px solid #ef444420",
                      borderRadius: 8, padding: 14, maxHeight: 200, overflowY: "auto",
                    }}>
                      {diff.removed_sample.slice(0, 8).map((line, i) => (
                        <p key={i} style={{
                          fontSize: 12, color: "#ef4444", fontFamily: "monospace",
                          lineHeight: 1.6, marginBottom: 2,
                        }}>
                          − {line}
                        </p>
                      ))}
                    </div>
                  </div>
                  <div>
                    <p style={{ fontSize: 11, fontWeight: 700, color: "#22c55e", marginBottom: 8 }}>
                      ADDED IN V2
                    </p>
                    <div style={{
                      background: "#0a0a20", border: "1px solid #22c55e20",
                      borderRadius: 8, padding: 14, maxHeight: 200, overflowY: "auto",
                    }}>
                      {diff.added_sample.slice(0, 8).map((line, i) => (
                        <p key={i} style={{
                          fontSize: 12, color: "#22c55e", fontFamily: "monospace",
                          lineHeight: 1.6, marginBottom: 2,
                        }}>
                          + {line}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      <style>{`
        @keyframes spin { to{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
}

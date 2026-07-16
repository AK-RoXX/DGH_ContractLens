"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import { useAuth, useUser } from "@clerk/nextjs";
import Sidebar from "@/components/Sidebar";
import UploadZone from "@/components/UploadZone";
import { getContracts, deleteContract, getProgress, Contract } from "@/lib/api";

function StatusBadge({ contract }: { contract: Contract }) {
  const cfg: Record<string, { bg: string; color: string; label: string }> = {
    completed:  { bg: "#22c55e18", color: "#22c55e", label: "Completed" },
    processing: { bg: "#f59e0b18", color: "#f59e0b", label: "Processing" },
    failed:     { bg: "#ef444418", color: "#ef4444", label: "Failed" },
    pending:    { bg: "#6366f118", color: "#6366f1", label: "Pending" },
  };
  const c = cfg[contract.status] ?? cfg.pending;

  if (contract.status === "processing") {
    return (
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <span style={{
          padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
          background: c.bg, color: c.color,
          display: "flex", alignItems: "center", gap: 5,
        }}>
          <span style={{
            width: 6, height: 6, borderRadius: "50%", background: c.color,
            animation: "pulse 1.5s ease infinite",
          }} />
          {contract.processing_step || "Processing"}
        </span>
        <span style={{ fontSize: 11, color: "#8888aa" }}>{contract.progress_pct}%</span>
      </div>
    );
  }

  return (
    <span style={{
      padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
      background: c.bg, color: c.color,
    }}>
      {c.label}
    </span>
  );
}

function MiniProgressBar({ pct }: { pct: number }) {
  return (
    <div style={{
      height: 3, background: "#1e1e3a", borderRadius: 99,
      overflow: "hidden", marginTop: 6,
    }}>
      <div style={{
        height: "100%", width: `${pct}%`,
        background: "linear-gradient(90deg, #6366f1, #8b5cf6)",
        transition: "width 0.5s ease",
        borderRadius: 99,
      }} />
    </div>
  );
}

export default function DashboardPage() {
  const router = useRouter();
  const { isLoaded, userId } = useAuth();
  const { user } = useUser();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState<string | null>(null);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await getContracts();
      setContracts(data);
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll progress for any processing contracts
  const pollProcessing = useCallback(async (contracts: Contract[]) => {
    const processing = contracts.filter(c => c.status === "processing");
    if (!processing.length) return;

    await Promise.all(processing.map(async (c) => {
      try {
        const prog = await getProgress(c.id);
        setContracts(prev => prev.map(p =>
          p.id === c.id
            ? { ...p, ...prog }
            : p
        ));
      } catch { /* ignore */ }
    }));
  }, []);

  useEffect(() => {
    if (isLoaded && !userId) {
      router.replace("/");
    }
  }, [isLoaded, userId, router]);

  useEffect(() => {
    if (isLoaded && userId) {
      load();
    }
  }, [isLoaded, userId, load]);

  // Set up polling whenever contracts list changes
  useEffect(() => {
    if (pollingRef.current) clearInterval(pollingRef.current);
    const hasProcessing = contracts.some(c => c.status === "processing");
    if (hasProcessing) {
      pollingRef.current = setInterval(() => pollProcessing(contracts), 3000);
    }
    return () => { if (pollingRef.current) clearInterval(pollingRef.current); };
  }, [contracts, pollProcessing]);

  const handleUploaded = (contract: Contract) => {
    setContracts(prev => [contract, ...prev]);
  };

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    setDeleting(id);
    try {
      await deleteContract(id);
      setContracts(prev => prev.filter(c => c.id !== id));
    } finally {
      setDeleting(null);
    }
  };

  const fmt = (d: string) => new Date(d).toLocaleDateString("en-IN", {
    day: "numeric", month: "short", year: "numeric",
  });

  return (
    <div className="app-container" style={{ display: "flex", minHeight: "100vh", background: "#080818" }}>
      <Sidebar />
      <main className="app-main" style={{ flex: 1, padding: "40px 48px", overflowY: "auto" }}>

        {/* Header */}
        <div style={{ marginBottom: 40 }}>
          <h1 style={{ fontSize: 30, fontWeight: 800, color: "#e2e8f0", marginBottom: 6 }}>
            Welcome back, <span style={{ background: "linear-gradient(135deg, #6366f1, #a855f7)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>{user?.firstName || user?.username || "User"}</span>!
          </h1>
          <p style={{ fontSize: 14, color: "#8888aa" }}>
            Upload contracts and track AI analysis progress in real-time.
          </p>
        </div>

        {/* Upload Zone */}
        <div style={{ marginBottom: 48, maxWidth: 560 }}>
          <UploadZone onUploaded={handleUploaded} />
        </div>

        {/* Contracts */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <h2 style={{ fontSize: 18, fontWeight: 700, color: "#e2e8f0" }}>
              Recent Contracts
              {contracts.length > 0 && (
                <span style={{
                  marginLeft: 10, fontSize: 12, fontWeight: 600,
                  background: "#6366f118", color: "#6366f1",
                  padding: "2px 8px", borderRadius: 99,
                }}>
                  {contracts.length}
                </span>
              )}
            </h2>
            {contracts.length > 4 && (
              <button
                onClick={() => router.push("/contracts")}
                style={{
                  fontSize: 12, color: "#6366f1", background: "none",
                  border: "none", cursor: "pointer", fontWeight: 600,
                }}>
                View all →
              </button>
            )}
          </div>

          {loading && (
            <div style={{ textAlign: "center", padding: "60px 0", color: "#555577" }}>
              Loading contracts…
            </div>
          )}

          {!loading && contracts.length === 0 && (
            <div style={{
              textAlign: "center", padding: "60px 0",
              border: "1px dashed #1e1e3a", borderRadius: 14,
            }}>
              <p style={{ fontSize: 32, marginBottom: 10 }}>📭</p>
              <p style={{ color: "#555577", fontSize: 14 }}>
                No contracts yet. Upload your first document above.
              </p>
            </div>
          )}

          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {contracts.slice(0, 8).map(c => (
              <div
                key={c.id}
                id={`contract-card-${c.id}`}
                onClick={() => c.status === "completed" && router.push(`/contracts/${c.id}`)}
                style={{
                  background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                  border: "1px solid #1a1a3e",
                  borderRadius: 12,
                  padding: "16px 20px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  cursor: c.status === "completed" ? "pointer" : "default",
                  transition: "border-color 0.15s, background 0.15s",
                }}
                onMouseEnter={e => {
                  if (c.status === "completed") {
                    (e.currentTarget as HTMLDivElement).style.borderColor = "#6366f140";
                    (e.currentTarget as HTMLDivElement).style.background =
                      "linear-gradient(135deg, #0f0f2e, #14143a)";
                  }
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = "#1a1a3e";
                  (e.currentTarget as HTMLDivElement).style.background =
                    "linear-gradient(135deg, #0d0d2b, #12122a)";
                }}
              >
                {/* Left: icon + info */}
                <div style={{ display: "flex", alignItems: "center", gap: 14, flex: 1, minWidth: 0 }}>
                  <span style={{
                    fontSize: 22,
                    background: c.file_type === "PDF" ? "#ef444412" : "#3b82f612",
                    border: `1px solid ${c.file_type === "PDF" ? "#ef444420" : "#3b82f620"}`,
                    borderRadius: 8,
                    padding: "6px 8px",
                  }}>
                    {c.file_type === "PDF" ? "📕" : "📘"}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      fontSize: 14, fontWeight: 600, color: "#e2e8f0",
                      whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                    }}>
                      {c.title}
                    </p>
                    <div style={{ display: "flex", alignItems: "center", gap: 12, marginTop: 3 }}>
                      <StatusBadge contract={c} />
                      {c.page_count > 0 && (
                        <span style={{ fontSize: 11, color: "#555577" }}>
                          {c.page_count} pages
                        </span>
                      )}
                      <span style={{ fontSize: 11, color: "#555577" }}>{fmt(c.created_at)}</span>
                    </div>
                    {c.status === "processing" && (
                      <MiniProgressBar pct={c.progress_pct ?? 0} />
                    )}
                    {c.status === "failed" && c.error_message && (
                      <p style={{ fontSize: 11, color: "#ef4444", marginTop: 3 }}>
                        {c.error_message.slice(0, 80)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Right: actions */}
                <div style={{ display: "flex", gap: 8, marginLeft: 16, flexShrink: 0 }}>
                  {c.status === "completed" && (
                    <button
                      id={`view-btn-${c.id}`}
                      onClick={e => { e.stopPropagation(); router.push(`/contracts/${c.id}`); }}
                      style={{
                        padding: "6px 14px", borderRadius: 7, fontSize: 12, fontWeight: 600,
                        background: "#6366f1", color: "#fff", border: "none", cursor: "pointer",
                      }}>
                      View →
                    </button>
                  )}
                  <button
                    id={`delete-btn-${c.id}`}
                    onClick={e => handleDelete(e, c.id)}
                    disabled={deleting === c.id}
                    style={{
                      padding: "6px 12px", borderRadius: 7, fontSize: 12, fontWeight: 600,
                      background: "#ef444415", color: "#ef4444",
                      border: "1px solid #ef444420", cursor: "pointer",
                    }}>
                    {deleting === c.id ? "…" : "✕"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </main>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes spin  { to{transform:rotate(360deg)} }
      `}</style>
    </div>
  );
}

"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Sidebar from "@/components/Sidebar";
import UploadZone from "@/components/UploadZone";
import { getContracts, uploadContract, deleteContract, type Contract } from "@/lib/api";

function StatusBadge({ status }: { status: Contract["status"] }) {
  const map = {
    completed:  { label: "Completed",  cls: "badge-completed",  dot: "#22c55e" },
    processing: { label: "Processing", cls: "badge-processing", dot: "#6366f1" },
    pending:    { label: "Pending",    cls: "badge-pending",    dot: "#f59e0b" },
    failed:     { label: "Failed",     cls: "badge-failed",     dot: "#ef4444" },
  };
  const { label, cls, dot } = map[status] ?? map.pending;
  return (
    <span className={`badge ${cls}`}>
      <span style={{ width: 6, height: 6, borderRadius: "50%", background: dot, display: "inline-block" }} />
      {label}
    </span>
  );
}

function FileTypePill({ type }: { type: string }) {
  return (
    <span
      style={{
        fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 6,
        background: type === "PDF" ? "#ef444415" : "#3b82f615",
        color: type === "PDF" ? "#ef4444" : "#3b82f6",
        border: `1px solid ${type === "PDF" ? "#ef444430" : "#3b82f630"}`,
        letterSpacing: "0.04em",
      }}
    >
      {type}
    </span>
  );
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric", hour: "2-digit", minute: "2-digit",
  });
}

export default function DashboardPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const fetchContracts = useCallback(async () => {
    try {
      const data = await getContracts();
      setContracts(data);
    } catch {
      setError("Failed to load contracts. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchContracts(); }, [fetchContracts]);

  const handleUpload = async (file: File) => {
    setUploading(true);
    setError(null);
    try {
      await uploadContract(file);
      await fetchContracts();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm("Delete this contract and all its analysis data?")) return;
    setDeletingId(id);
    try {
      await deleteContract(id);
      setContracts((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError("Delete failed. Please try again.");
    } finally {
      setDeletingId(null);
    }
  };

  const stats = {
    total: contracts.length,
    completed: contracts.filter((c) => c.status === "completed").length,
    highRisk: 0, // placeholder — would need aggregated risk data
  };

  return (
    <div style={{ display: "flex", minHeight: "100vh" }}>
      <Sidebar />

      <main style={{ flex: 1, padding: "32px 40px", maxWidth: 1100 }}>
        {/* Header */}
        <div style={{ marginBottom: 36 }}>
          <h1
            style={{ fontSize: 28, fontWeight: 800, marginBottom: 6 }}
            className="gradient-text"
          >
            Contract Dashboard
          </h1>
          <p style={{ color: "#8888aa", fontSize: 14 }}>
            Upload and analyze contracts with AI-powered clause detection and risk analysis.
          </p>
        </div>

        {/* Stats */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 32 }}>
          {[
            {
              label: "Total Contracts",
              value: stats.total,
              icon: "📄",
              color: "#6366f1",
            },
            {
              label: "Analyzed",
              value: stats.completed,
              icon: "✅",
              color: "#22c55e",
            },
            {
              label: "Processing",
              value: contracts.filter((c) => c.status === "processing").length,
              icon: "⚡",
              color: "#f59e0b",
            },
          ].map((stat) => (
            <div key={stat.label} className="card" style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 48, height: 48, borderRadius: 14,
                  background: `${stat.color}15`,
                  border: `1px solid ${stat.color}30`,
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 22,
                }}
              >
                {stat.icon}
              </div>
              <div>
                <p style={{ fontSize: 26, fontWeight: 800, color: stat.color, lineHeight: 1 }}>
                  {stat.value}
                </p>
                <p style={{ fontSize: 12, color: "#8888aa", marginTop: 4 }}>{stat.label}</p>
              </div>
            </div>
          ))}
        </div>

        {/* Upload Zone */}
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 16, fontWeight: 700, color: "#f0f0ff", marginBottom: 14 }}>
            Upload New Contract
          </h2>
          <UploadZone onUpload={handleUpload} uploading={uploading} />
        </div>

        {/* Error */}
        {error && (
          <div
            className="fade-in"
            style={{
              background: "#ef444415", border: "1px solid #ef444430",
              borderRadius: 10, padding: "12px 16px",
              color: "#ef4444", fontSize: 13, marginBottom: 20,
              display: "flex", alignItems: "center", gap: 8,
            }}
          >
            <svg width="16" height="16" fill="none" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
              <path d="M12 8v4M12 16h.01" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
            {error}
            <button
              onClick={() => setError(null)}
              style={{ marginLeft: "auto", background: "none", border: "none", cursor: "pointer", color: "#ef4444" }}
            >
              ✕
            </button>
          </div>
        )}

        {/* Contracts List */}
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: "#f0f0ff" }}>
              Recent Contracts
            </h2>
            <span style={{ fontSize: 12, color: "#555577" }}>
              {contracts.length} {contracts.length === 1 ? "document" : "documents"}
            </span>
          </div>

          {loading ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {[1, 2, 3].map((i) => (
                <div
                  key={i}
                  style={{
                    height: 76, borderRadius: 14, background: "#14142a",
                    border: "1px solid #252545", animation: "pulse-dot 1.5s ease infinite",
                    opacity: 0.6,
                  }}
                />
              ))}
            </div>
          ) : contracts.length === 0 ? (
            <div
              style={{
                textAlign: "center", padding: "60px 20px",
                background: "#0f0f1a", border: "1px dashed #252545",
                borderRadius: 16,
              }}
            >
              <div style={{ fontSize: 48, marginBottom: 16 }}>📋</div>
              <p style={{ fontSize: 16, fontWeight: 600, color: "#f0f0ff", marginBottom: 8 }}>
                No contracts yet
              </p>
              <p style={{ fontSize: 13, color: "#555577" }}>
                Upload your first PDF or DOCX contract above to get started.
              </p>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {contracts.map((contract, i) => (
                <div
                  key={contract.id}
                  className="card fade-in"
                  style={{
                    cursor: contract.status === "completed" ? "pointer" : "default",
                    display: "flex", alignItems: "center", gap: 16, padding: "16px 20px",
                    animationDelay: `${i * 0.05}s`,
                  }}
                  onClick={() =>
                    contract.status === "completed" && router.push(`/contracts/${contract.id}`)
                  }
                >
                  {/* File icon */}
                  <div
                    style={{
                      width: 44, height: 44, borderRadius: 12, flexShrink: 0,
                      background: contract.file_type === "PDF" ? "#ef444410" : "#3b82f610",
                      border: `1px solid ${contract.file_type === "PDF" ? "#ef444425" : "#3b82f625"}`,
                      display: "flex", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <svg
                      width="20"
                      height="20"
                      fill="none"
                      viewBox="0 0 24 24"
                      style={{ color: contract.file_type === "PDF" ? "#ef4444" : "#3b82f6" }}
                    >
                      <path
                        d="M9 3H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V9l-6-6z"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinejoin="round"
                      />
                      <path d="M9 3v6h6" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
                    </svg>
                  </div>

                  {/* Info */}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                      <p
                        style={{
                          fontSize: 14, fontWeight: 600, color: "#f0f0ff",
                          overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
                        }}
                      >
                        {contract.title}
                      </p>
                      <FileTypePill type={contract.file_type} />
                    </div>
                    <p style={{ fontSize: 12, color: "#555577" }}>
                      {formatDate(contract.created_at)}
                    </p>
                  </div>

                  {/* Status */}
                  <StatusBadge status={contract.status} />

                  {/* Actions */}
                  {contract.status === "completed" && (
                    <button
                      className="btn-ghost"
                      onClick={(e) => { e.stopPropagation(); router.push(`/contracts/${contract.id}`); }}
                      style={{ padding: "6px 12px", fontSize: 12, marginLeft: 4 }}
                    >
                      View Analysis
                    </button>
                  )}

                  <button
                    className="btn-danger"
                    onClick={(e) => handleDelete(contract.id, e)}
                    disabled={deletingId === contract.id}
                    style={{ padding: "6px 10px" }}
                    title="Delete contract"
                  >
                    {deletingId === contract.id ? (
                      <div className="spinner" style={{ width: 14, height: 14 }} />
                    ) : (
                      <svg width="14" height="14" fill="none" viewBox="0 0 24 24">
                        <path
                          d="M3 6h18M8 6V4a1 1 0 011-1h6a1 1 0 011 1v2m3 0v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

"use client";
import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@clerk/nextjs";
import Sidebar from "@/components/Sidebar";
import { getContracts, deleteContract, getProgress, Contract, ContractFilters } from "@/lib/api";

type TabId = "all" | "completed" | "processing" | "failed";

const TABS: { id: TabId; label: string }[] = [
  { id: "all",        label: "All" },
  { id: "completed",  label: "Completed" },
  { id: "processing", label: "Processing" },
  { id: "failed",     label: "Failed" },
];

function StatusBadge({ status, step }: { status: string; step?: string }) {
  const cfg: Record<string, { bg: string; color: string }> = {
    completed:  { bg: "#22c55e18", color: "#22c55e" },
    processing: { bg: "#f59e0b18", color: "#f59e0b" },
    failed:     { bg: "#ef444418", color: "#ef4444" },
    pending:    { bg: "#6366f118", color: "#6366f1" },
  };
  const c = cfg[status] ?? cfg.pending;
  const label = status === "processing" && step ? step : status.charAt(0).toUpperCase() + status.slice(1);
  return (
    <span style={{
      padding: "3px 10px", borderRadius: 6, fontSize: 11, fontWeight: 600,
      background: c.bg, color: c.color,
      display: "inline-flex", alignItems: "center", gap: 5,
    }}>
      {status === "processing" && (
        <span style={{
          width: 5, height: 5, borderRadius: "50%", background: c.color,
          animation: "pulse 1.5s ease infinite", flexShrink: 0,
        }} />
      )}
      {label}
    </span>
  );
}

export default function ContractsPage() {
  const router = useRouter();
  const { isLoaded, userId } = useAuth();
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<TabId>("all");
  const [search, setSearch] = useState("");
  const [fileType, setFileType] = useState<"" | "PDF" | "DOCX">("");
  const [sort, setSort] = useState<ContractFilters["sort"]>("newest");
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const filters: ContractFilters = { sort };
      if (tab !== "all")   filters.status    = tab;
      if (fileType)        filters.file_type = fileType;
      const data = await getContracts(filters);
      setContracts(data);
    } finally {
      setLoading(false);
    }
  }, [tab, sort, fileType]);

  useEffect(() => {
    if (isLoaded && !userId) {
      router.replace("/");
    }
  }, [isLoaded, userId, router]);

  useEffect(() => {
    if (!isLoaded || !userId) return;
    let cancelled = false;
    (async () => {
      try {
        const filters: ContractFilters = { sort };
        if (tab !== "all")   filters.status    = tab;
        if (fileType)        filters.file_type = fileType;
        const data = await getContracts(filters);
        if (!cancelled) setContracts(data);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [isLoaded, userId, tab, sort, fileType]);

  // Poll processing contracts
  useEffect(() => {
    const processing = contracts.filter(c => c.status === "processing");
    if (!processing.length) return;
    const interval = setInterval(async () => {
      await Promise.all(processing.map(async c => {
        try {
          const prog = await getProgress(c.id);
          setContracts(prev => prev.map(p => p.id === c.id ? { ...p, ...prog } : p));
          if (prog.status !== "processing") load();
        } catch { /* ignore */ }
      }));
    }, 3000);
    return () => clearInterval(interval);
  }, [contracts, load]);

  const filtered = contracts.filter(c =>
    c.title.toLowerCase().includes(search.toLowerCase())
  );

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

  const counts = {
    all:        contracts.length,
    completed:  contracts.filter(c => c.status === "completed").length,
    processing: contracts.filter(c => c.status === "processing").length,
    failed:     contracts.filter(c => c.status === "failed").length,
  };

  return (
    <div className="app-container" style={{ display: "flex", minHeight: "100vh", background: "#080818" }}>
      <Sidebar />
      <main className="app-main" style={{ flex: 1, padding: "40px 48px", overflowY: "auto" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 36 }}>
          <div>
            <h1 style={{ fontSize: 30, fontWeight: 800, color: "#e2e8f0", marginBottom: 6 }}>
              Contracts
            </h1>
            <p style={{ fontSize: 14, color: "#555577" }}>
              {counts.all} document{counts.all !== 1 ? "s" : ""} · {counts.completed} analysed
            </p>
          </div>
          <button
            id="upload-new-btn"
            onClick={() => router.push("/")}
            style={{
              padding: "10px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
              color: "#fff", border: "none", cursor: "pointer",
              boxShadow: "0 4px 20px #6366f130",
            }}>
            + Upload New
          </button>
        </div>

        {/* Tab bar */}
        <div style={{
          display: "flex", gap: 4, marginBottom: 24,
          background: "#0d0d2b", borderRadius: 10, padding: 4,
          width: "fit-content",
        }}>
          {TABS.map(t => (
            <button
              key={t.id}
              id={`tab-${t.id}`}
              onClick={() => { setLoading(true); setTab(t.id); }}
              style={{
                padding: "7px 18px", borderRadius: 7, fontSize: 13, fontWeight: 600,
                border: "none", cursor: "pointer",
                background: tab === t.id
                  ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                  : "transparent",
                color: tab === t.id ? "#fff" : "#555577",
                transition: "all 0.15s",
              }}>
              {t.label}
              {counts[t.id] > 0 && (
                <span style={{
                  marginLeft: 6, fontSize: 10, fontWeight: 700,
                  background: tab === t.id ? "#ffffff25" : "#6366f120",
                  color: tab === t.id ? "#fff" : "#6366f1",
                  padding: "1px 6px", borderRadius: 99,
                }}>
                  {counts[t.id]}
                </span>
              )}
            </button>
          ))}
        </div>

        {/* Filters row */}
        <div style={{ display: "flex", gap: 10, marginBottom: 24, flexWrap: "wrap" }}>
          <input
            id="search-input"
            type="text"
            placeholder="Search by title…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            style={{
              padding: "9px 16px", borderRadius: 8, fontSize: 13,
              background: "#0d0d2b", border: "1px solid #1a1a3e",
              color: "#e2e8f0", outline: "none", minWidth: 220,
            }}
          />

          <select
            id="filetype-filter"
            value={fileType}
            onChange={e => { setLoading(true); setFileType(e.target.value as "" | "PDF" | "DOCX"); }}
            style={{
              padding: "9px 14px", borderRadius: 8, fontSize: 13,
              background: "#0d0d2b", border: "1px solid #1a1a3e",
              color: "#e2e8f0", outline: "none", cursor: "pointer",
            }}>
            <option value="">All Types</option>
            <option value="PDF">PDF</option>
            <option value="DOCX">DOCX</option>
          </select>

          <select
            id="sort-select"
            value={sort}
            onChange={e => { setLoading(true); setSort(e.target.value as ContractFilters["sort"]); }}
            style={{
              padding: "9px 14px", borderRadius: 8, fontSize: 13,
              background: "#0d0d2b", border: "1px solid #1a1a3e",
              color: "#e2e8f0", outline: "none", cursor: "pointer",
            }}>
            <option value="newest">Newest First</option>
            <option value="oldest">Oldest First</option>
            <option value="title_asc">Title A–Z</option>
            <option value="title_desc">Title Z–A</option>
          </select>

          {(search || fileType) && (
            <button
              id="clear-filters-btn"
              onClick={() => { setLoading(true); setSearch(""); setFileType(""); }}
              style={{
                padding: "9px 14px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                background: "transparent", border: "1px solid #252545",
                color: "#8888aa", cursor: "pointer",
              }}>
              Clear Filters
            </button>
          )}
        </div>

        {/* Contract list */}
        {loading ? (
          <div style={{ textAlign: "center", padding: "80px 0", color: "#555577" }}>
            Loading…
          </div>
        ) : filtered.length === 0 ? (
          <div style={{
            textAlign: "center", padding: "80px 0",
            border: "1px dashed #1e1e3a", borderRadius: 14,
          }}>
            <p style={{ fontSize: 32, marginBottom: 10 }}>📭</p>
            <p style={{ color: "#555577", fontSize: 14 }}>
              {search ? `No contracts matching "${search}"` : "No contracts in this category."}
            </p>
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {filtered.map(c => (
              <div
                key={c.id}
                id={`contract-row-${c.id}`}
                onClick={() => c.status === "completed" && router.push(`/contracts/${c.id}`)}
                style={{
                  background: "linear-gradient(135deg, #0d0d2b, #12122a)",
                  border: "1px solid #1a1a3e",
                  borderRadius: 12,
                  padding: "18px 22px",
                  display: "flex", alignItems: "center",
                  justifyContent: "space-between",
                  cursor: c.status === "completed" ? "pointer" : "default",
                  transition: "border-color 0.15s",
                }}
                onMouseEnter={e => {
                  if (c.status === "completed")
                    (e.currentTarget as HTMLDivElement).style.borderColor = "#6366f140";
                }}
                onMouseLeave={e => {
                  (e.currentTarget as HTMLDivElement).style.borderColor = "#1a1a3e";
                }}
              >
                {/* Icon + Info */}
                <div style={{ display: "flex", alignItems: "center", gap: 16, flex: 1, minWidth: 0 }}>
                  <span style={{
                    fontSize: 24,
                    background: c.file_type === "PDF" ? "#ef444412" : "#3b82f612",
                    border: `1px solid ${c.file_type === "PDF" ? "#ef444420" : "#3b82f620"}`,
                    borderRadius: 8, padding: "6px 10px", flexShrink: 0,
                  }}>
                    {c.file_type === "PDF" ? "📕" : "📘"}
                  </span>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{
                      fontSize: 15, fontWeight: 700, color: "#e2e8f0", marginBottom: 4,
                      whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
                    }}>
                      {c.title}
                    </p>

                    <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
                      <StatusBadge status={c.status} step={c.processing_step} />

                      {c.page_count > 0 && (
                        <span style={{ fontSize: 12, color: "#555577" }}>
                          📄 {c.page_count} pages
                        </span>
                      )}
                      {c.chunk_count > 0 && (
                        <span style={{ fontSize: 12, color: "#555577" }}>
                          🧩 {c.chunk_count} chunks
                        </span>
                      )}
                      <span style={{ fontSize: 12, color: "#555577" }}>
                        🗓 {fmt(c.created_at)}
                      </span>
                    </div>

                    {c.status === "processing" && (
                      <div style={{ marginTop: 8 }}>
                        <div style={{ height: 3, background: "#1e1e3a", borderRadius: 99, overflow: "hidden" }}>
                          <div style={{
                            height: "100%", width: `${c.progress_pct || 0}%`,
                            background: "linear-gradient(90deg, #6366f1, #8b5cf6)",
                            transition: "width 0.5s ease", borderRadius: 99,
                          }} />
                        </div>
                        <p style={{ fontSize: 11, color: "#555577", marginTop: 3 }}>
                          {c.progress_pct || 0}% complete
                        </p>
                      </div>
                    )}

                    {c.status === "failed" && c.error_message && (
                      <p style={{ fontSize: 11, color: "#ef4444", marginTop: 4 }}>
                        {c.error_message.slice(0, 100)}
                      </p>
                    )}
                  </div>
                </div>

                {/* Actions */}
                <div style={{ display: "flex", gap: 8, marginLeft: 16, flexShrink: 0 }}>
                  {c.status === "completed" && (
                    <button
                      id={`view-btn-${c.id}`}
                      onClick={e => { e.stopPropagation(); router.push(`/contracts/${c.id}`); }}
                      style={{
                        padding: "7px 16px", borderRadius: 7, fontSize: 12, fontWeight: 600,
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
                      padding: "7px 12px", borderRadius: 7, fontSize: 12, fontWeight: 600,
                      background: "#ef444415", color: "#ef4444",
                      border: "1px solid #ef444420", cursor: "pointer",
                    }}>
                    {deleting === c.id ? "…" : "✕"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <style>{`
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
      `}</style>
    </div>
  );
}

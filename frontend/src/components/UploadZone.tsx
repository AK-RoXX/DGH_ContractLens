"use client";
import { useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { uploadContract, Contract } from "@/lib/api";

interface UploadZoneProps {
  onUploaded?: (contract: Contract) => void;
}

export default function UploadZone({ onUploaded }: UploadZoneProps) {
  const router = useRouter();
  const [dragging, setDragging] = useState(false);
  const [state, setState] = useState<"idle" | "uploading" | "queued" | "error">("idle");
  const [error, setError] = useState<string | null>(null);
  const [queued, setQueued] = useState<{ id: string; title: string } | null>(null);

  const handleFile = useCallback(async (file: File) => {
    const ext = file.name.split(".").pop()?.toLowerCase();
    if (!["pdf", "docx"].includes(ext ?? "")) {
      setError("Only PDF and DOCX files are supported.");
      setState("error");
      return;
    }

    setState("uploading");
    setError(null);
    try {
      const contract = await uploadContract(file);
      setQueued({ id: contract.id, title: contract.title });
      setState("queued");
      onUploaded?.(contract);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Upload failed.");
      setState("error");
    }
  }, [onUploaded]);

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  const onInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  };

  const reset = () => { setState("idle"); setError(null); setQueued(null); };

  /* ── Queued state ── */
  if (state === "queued" && queued) {
    return (
      <div style={{
        background: "linear-gradient(135deg, #0f172a, #1e1b4b)",
        border: "1px solid #6366f130",
        borderRadius: 16,
        padding: "32px 28px",
        textAlign: "center",
      }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>⚡</div>
        <p style={{ fontSize: 16, fontWeight: 700, color: "#e2e8f0", marginBottom: 6 }}>
          {queued.title}
        </p>
        <p style={{ fontSize: 13, color: "#8888aa", marginBottom: 20 }}>
          Added to queue — AI pipeline running in the background
        </p>
        <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
          <button
            id="view-processing-btn"
            onClick={() => router.push(`/contracts/${queued.id}`)}
            style={{
              padding: "9px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: "#6366f1", color: "#fff", border: "none", cursor: "pointer",
            }}>
            Track Progress →
          </button>
          <button
            id="upload-another-btn"
            onClick={reset}
            style={{
              padding: "9px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600,
              background: "transparent", color: "#8888aa",
              border: "1px solid #252545", cursor: "pointer",
            }}>
            Upload Another
          </button>
        </div>
      </div>
    );
  }

  /* ── Uploading state ── */
  if (state === "uploading") {
    return (
      <div style={{
        background: "linear-gradient(135deg, #0f172a, #1e1b4b)",
        border: "1px solid #6366f130",
        borderRadius: 16,
        padding: "40px 28px",
        textAlign: "center",
      }}>
        <div style={{
          width: 40, height: 40, border: "3px solid #6366f130",
          borderTop: "3px solid #6366f1",
          borderRadius: "50%", margin: "0 auto 16px",
          animation: "spin 1s linear infinite",
        }} />
        <p style={{ fontSize: 14, color: "#8888aa" }}>Uploading file…</p>
      </div>
    );
  }

  /* ── Error state ── */
  if (state === "error") {
    return (
      <div style={{
        background: "#ef444408",
        border: "1px solid #ef444430",
        borderRadius: 16,
        padding: "32px 28px",
        textAlign: "center",
      }}>
        <div style={{ fontSize: 32, marginBottom: 10 }}>⚠️</div>
        <p style={{ fontSize: 14, color: "#ef4444", marginBottom: 16 }}>{error}</p>
        <button
          id="upload-retry-btn"
          onClick={reset}
          style={{
            padding: "8px 20px", borderRadius: 8, fontSize: 13, fontWeight: 600,
            background: "#ef4444", color: "#fff", border: "none", cursor: "pointer",
          }}>
          Try Again
        </button>
      </div>
    );
  }

  /* ── Idle state ── */
  return (
    <label
      id="upload-drop-zone"
      htmlFor="file-input"
      onDragEnter={() => setDragging(true)}
      onDragLeave={() => setDragging(false)}
      onDragOver={(e) => e.preventDefault()}
      onDrop={onDrop}
      style={{
        display: "block",
        background: dragging
          ? "linear-gradient(135deg, #6366f115, #8b5cf612)"
          : "linear-gradient(135deg, #0f172a, #1a1a3e)",
        border: `2px dashed ${dragging ? "#6366f1" : "#252545"}`,
        borderRadius: 16,
        padding: "48px 32px",
        textAlign: "center",
        cursor: "pointer",
        transition: "all 0.2s ease",
      }}>
      <input
        id="file-input"
        type="file"
        accept=".pdf,.docx"
        onChange={onInputChange}
        style={{ display: "none" }}
      />
      <div style={{ fontSize: 48, marginBottom: 16, filter: dragging ? "none" : "grayscale(0.3)" }}>
        📄
      </div>
      <p style={{ fontSize: 17, fontWeight: 700, color: "#e2e8f0", marginBottom: 8 }}>
        {dragging ? "Drop to upload" : "Drop your contract here"}
      </p>
      <p style={{ fontSize: 13, color: "#555577", marginBottom: 20 }}>
        PDF or DOCX · up to 100 pages · AI analysis starts immediately
      </p>
      <span style={{
        display: "inline-block",
        padding: "10px 24px",
        borderRadius: 8,
        background: "linear-gradient(135deg, #6366f1, #8b5cf6)",
        color: "#fff",
        fontSize: 13,
        fontWeight: 600,
        boxShadow: "0 4px 20px #6366f140",
      }}>
        Browse Files
      </span>
    </label>
  );
}

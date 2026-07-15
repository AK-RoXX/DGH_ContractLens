"use client";

import { useCallback, useState } from "react";

interface UploadZoneProps {
  onUpload: (file: File) => void;
  uploading: boolean;
}

export default function UploadZone({ onUpload, uploading }: UploadZoneProps) {
  const [dragging, setDragging] = useState(false);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files[0];
      if (file) onUpload(file);
    },
    [onUpload]
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onUpload(file);
    e.target.value = "";
  };

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      style={{
        border: `2px dashed ${dragging ? "#6366f1" : "#303060"}`,
        borderRadius: 16,
        padding: "48px 32px",
        textAlign: "center",
        background: dragging ? "#6366f108" : "#0f0f1a",
        transition: "all 0.25s ease",
        cursor: uploading ? "not-allowed" : "pointer",
        position: "relative",
      }}
    >
      {uploading ? (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 16,
              background: "linear-gradient(135deg, #6366f120, #8b5cf610)",
              border: "1px solid #6366f130",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
            }}
          >
            <div className="spinner" />
          </div>
          <div>
            <p style={{ fontSize: 16, fontWeight: 600, color: "#f0f0ff", marginBottom: 6 }}>
              Processing Contract...
            </p>
            <p style={{ fontSize: 13, color: "#8888aa", maxWidth: 340, margin: "0 auto" }}>
              Extracting text, embedding chunks, detecting clauses &amp; risks.
              <br />
              This may take 15–60 seconds.
            </p>
          </div>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              fontSize: 12,
              color: "#6366f1",
              fontWeight: 500,
            }}
          >
            <div className="pulse-dot" style={{ background: "#6366f1" }} />
            AI pipeline running
          </div>
        </div>
      ) : (
        <label
          htmlFor="file-upload"
          style={{ cursor: "pointer", display: "block" }}
        >
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            <div
              style={{
                width: 64,
                height: 64,
                borderRadius: 18,
                background: dragging
                  ? "linear-gradient(135deg, #6366f1, #8b5cf6)"
                  : "linear-gradient(135deg, #6366f120, #8b5cf610)",
                border: `1px solid ${dragging ? "#6366f1" : "#6366f130"}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.25s",
              }}
            >
              <svg
                width="28"
                height="28"
                fill="none"
                viewBox="0 0 24 24"
                style={{ color: dragging ? "white" : "#6366f1" }}
              >
                <path
                  d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M12 4v12m-4-4l4-4 4 4"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            <div>
              <p style={{ fontSize: 17, fontWeight: 600, color: "#f0f0ff", marginBottom: 6 }}>
                {dragging ? "Drop your contract here" : "Upload a Contract"}
              </p>
              <p style={{ fontSize: 13, color: "#8888aa" }}>
                Drag &amp; drop a PDF or DOCX file, or{" "}
                <span style={{ color: "#6366f1", fontWeight: 500 }}>browse</span>
              </p>
            </div>

            <div style={{ display: "flex", gap: 8 }}>
              {["PDF", "DOCX"].map((fmt) => (
                <span
                  key={fmt}
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    padding: "3px 10px",
                    borderRadius: 100,
                    background: "#6366f115",
                    border: "1px solid #6366f130",
                    color: "#6366f1",
                  }}
                >
                  {fmt}
                </span>
              ))}
              <span
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  padding: "3px 10px",
                  borderRadius: 100,
                  background: "#303060",
                  border: "1px solid #404070",
                  color: "#8888aa",
                }}
              >
                Max 25MB
              </span>
            </div>
          </div>

          <input
            id="file-upload"
            type="file"
            accept=".pdf,.docx"
            onChange={handleFileChange}
            style={{ display: "none" }}
            disabled={uploading}
          />
        </label>
      )}
    </div>
  );
}

"use client";
import { useState, useEffect } from "react";
import Link from "next/link";
import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";

// Mock data to drive the interactive landing page scan simulation
const SIMULATED_CLAUSES = [
  { type: "Confidentiality", text: "Recipient shall keep all Disclosing Party's Info strictly confidential...", risk: "Low" },
  { type: "Indemnity", text: "Provider shall indemnify, defend, and hold harmless client from any third-party claims...", risk: "Medium" },
  { type: "Limitation of Liability", text: "Total aggregate liability of either party is capped at $10,000...", risk: "High" },
];

export default function LandingPage() {
  const [activeFeature, setActiveFeature] = useState(0);
  const [scanStep, setScanStep] = useState(0);

  // Auto-scanning simulator loop
  useEffect(() => {
    const timer = setInterval(() => {
      setScanStep((prev) => (prev + 1) % 4);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  const features = [
    {
      title: "Granular Clause Extraction",
      desc: "Instantly parse 12+ legal clause types including Indemnity, Liability Caps, and Governing Law. Retain exact page citations.",
      icon: "🔍",
      color: "#6366f1",
    },
    {
      title: "Automated Risk Scoring",
      desc: "Get highlighted warnings of severe or unfavorable conditions. Access mitigation recommendations written in plain English.",
      icon: "⚠️",
      color: "#f59e0b",
    },
    {
      title: "Interactive RAG Chat",
      desc: "Ask complex contextual questions about your contract obligations and receive cited answers pointing to specific pages.",
      icon: "💬",
      color: "#06b6d4",
    },
    {
      title: "Semantic Diff Comparison",
      desc: "Compare V1 and V2 contract revisions to detect shifts in obligations, liability changes, and clause additions.",
      icon: "↔️",
      color: "#8b5cf6",
    },
  ];

  return (
    <div style={{ minHeight: "100vh", position: "relative", overflowX: "hidden" }}>
      {/* Background glow meshes */}
      <div style={{
        position: "absolute", top: -100, left: "50%", transform: "translateX(-50%)",
        width: "80vw", height: 500, filter: "blur(140px)", opacity: 0.12,
        background: "radial-gradient(circle, #6366f1 0%, #8b5cf6 50%, transparent 100%)",
        zIndex: -1, pointerEvents: "none",
      }} />
      <div style={{
        position: "absolute", top: 800, right: -200,
        width: 400, height: 400, filter: "blur(120px)", opacity: 0.08,
        background: "radial-gradient(circle, #06b6d4 0%, transparent 100%)",
        zIndex: -1, pointerEvents: "none",
      }} />

      {/* Navigation bar */}
      <header style={{
        display: "flex", justifyContent: "space-between", alignItems: "center",
        padding: "24px 6%", maxWidth: 1400, margin: "0 auto",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <img
            src="/contractlens_logo.png"
            alt="ContractLens Icon"
            style={{
              height: 28,
              width: 28,
              objectFit: "contain",
            }}
          />
          <span style={{ fontSize: 20, fontWeight: 800, color: "#f0f0ff", fontFamily: "'Outfit', sans-serif", letterSpacing: "0.2px" }}>
            ContractLens
          </span>
        </div>

        <nav style={{ display: "flex", alignItems: "center", gap: 28 }}>
          <a href="#features" style={{ fontSize: 14, color: "#8888aa", textDecoration: "none", fontWeight: 500 }}>Features</a>
          <a href="#tech" style={{ fontSize: 14, color: "#8888aa", textDecoration: "none", fontWeight: 500 }}>Technology</a>
          
          <Show when="signed-out">
            <SignInButton mode="modal">
              <button style={{ background: "none", border: "none", color: "#8888aa", cursor: "pointer", fontSize: 14, fontWeight: 600 }}>
                Sign In
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button style={{
                padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
                border: "none", cursor: "pointer", boxShadow: "0 4px 14px #6366f130",
              }}>
                Get Started
              </button>
            </SignUpButton>
          </Show>

          <Show when="signed-in">
            <Link href="/dashboard">
              <button style={{
                padding: "8px 18px", borderRadius: 8, fontSize: 13, fontWeight: 600,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
                border: "none", cursor: "pointer", boxShadow: "0 4px 14px #6366f130",
              }}>
                Dashboard →
              </button>
            </Link>
          </Show>
        </nav>
      </header>

      {/* Hero section */}
      <section style={{
        textAlign: "center", padding: "80px 24px 40px",
        maxWidth: 820, margin: "0 auto",
      }}>
        <div style={{
          display: "inline-flex", alignItems: "center", gap: 6,
          background: "#6366f112", border: "1px solid #6366f125",
          padding: "4px 12px", borderRadius: 99, marginBottom: 24,
        }}>
          <span style={{ fontSize: 12 }}>✨</span>
          <span style={{ fontSize: 11, fontWeight: 700, color: "#a5b4fc", letterSpacing: "0.05em", textTransform: "uppercase" }}>
            Production Serverless v2.0
          </span>
        </div>

        <h1 style={{
          fontSize: "clamp(32px, 5vw, 56px)", fontWeight: 800, lineHeight: 1.15,
          color: "#fff", letterSpacing: "-0.02em", marginBottom: 20,
        }}>
          AI-Powered Contract <span style={{ background: "linear-gradient(135deg, #6366f1, #8b5cf6)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Intelligence</span>
        </h1>

        <p style={{
          fontSize: "clamp(14px, 2vw, 18px)", color: "#8888aa",
          lineHeight: 1.6, marginBottom: 36, maxWidth: 680, margin: "0 auto 36px",
        }}>
          Upload PDF/DOCX contracts and receive instant clause classification, automated risk reviews, and interactive chat backed by serverless Pinecone vector index.
        </p>

        <div style={{ display: "flex", gap: 14, justifyContent: "center" }}>
          <Show when="signed-in">
            <Link href="/dashboard">
              <button style={{
                padding: "12px 28px", borderRadius: 10, fontSize: 15, fontWeight: 700,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
                border: "none", cursor: "pointer", boxShadow: "0 6px 20px #6366f140",
              }}>
                Go to Dashboard
              </button>
            </Link>
          </Show>
          <Show when="signed-out">
            <SignUpButton mode="modal" fallbackRedirectUrl="/dashboard">
              <button style={{
                padding: "12px 28px", borderRadius: 10, fontSize: 15, fontWeight: 700,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
                border: "none", cursor: "pointer", boxShadow: "0 6px 20px #6366f140",
              }}>
                Upload Contract Free
              </button>
            </SignUpButton>
          </Show>

          <a href="#features">
            <button style={{
              padding: "12px 28px", borderRadius: 10, fontSize: 15, fontWeight: 700,
              background: "#121225", color: "#a5b4fc",
              border: "1px solid #252545", cursor: "pointer",
            }}>
              Explore Features
            </button>
          </a>
        </div>
      </section>

      {/* Interactive Scan Simulation Display */}
      <section style={{ maxWidth: 1000, margin: "40px auto 120px", padding: "0 24px" }}>
        <div style={{
          background: "linear-gradient(135deg, #0d0d1e, #121228)",
          border: "1px solid #1a1a3e", borderRadius: 20, padding: 36,
          boxShadow: "0 20px 50px #00000080",
          position: "relative", minHeight: 380, display: "flex", flexDirection: "column",
        }}>
          {/* Header elements */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", borderBottom: "1px solid #252545", paddingBottom: 16, marginBottom: 20 }}>
            <div style={{ display: "flex", gap: 6 }}>
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ef4444" }} />
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#f59e0b" }} />
              <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#22c55e" }} />
            </div>
            <span style={{ fontSize: 11, color: "#555577", fontFamily: "monospace" }}>DEMO_SCAN_PROCESSOR.EXE</span>
          </div>

          {/* Simulation steps */}
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center" }}>
            {scanStep === 0 && (
              <div style={{ textAlign: "center", animation: "fade-in 0.3s ease" }}>
                <div style={{ fontSize: 48, marginBottom: 16 }}>📄</div>
                <p style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>Drop your contract here</p>
                <p style={{ fontSize: 12, color: "#555577", marginTop: 4 }}>Simulating file upload integration...</p>
              </div>
            )}

            {scanStep === 1 && (
              <div style={{ textAlign: "center", animation: "fade-in 0.3s ease" }}>
                <div style={{
                  width: 48, height: 48, borderRadius: "50%",
                  border: "3px solid #6366f120", borderTopColor: "#6366f1",
                  margin: "0 auto 16px", animation: "spin 1s linear infinite",
                }} />
                <p style={{ fontSize: 16, fontWeight: 700, color: "#fff" }}>AI pipeline running</p>
                <p style={{ fontSize: 12, color: "#6366f1", marginTop: 4 }}>Generating embeddings & extracting clauses...</p>
              </div>
            )}

            {(scanStep === 2 || scanStep === 3) && (
              <div style={{ width: "100%", animation: "fade-in 0.5s ease" }}>
                <p style={{ fontSize: 13, color: "#8888aa", marginBottom: 16, fontWeight: 600 }}>
                  ✨ Detected Legal Provisions
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  {SIMULATED_CLAUSES.slice(0, scanStep === 2 ? 2 : 3).map((cl, i) => (
                    <div key={cl.type} style={{
                      background: "#070715", border: "1px solid #1a1a38",
                      borderRadius: 10, padding: "14px 18px", display: "flex",
                      justifyContent: "space-between", alignItems: "center",
                      animation: "slide-in 0.35s ease", animationDelay: `${i * 0.15}s`,
                    }}>
                      <div style={{ flex: 1, marginRight: 16 }}>
                        <span style={{
                          fontSize: 10, fontWeight: 700, color: cl.risk === "High" ? "#ef4444" : cl.risk === "Medium" ? "#f59e0b" : "#22c55e",
                          background: cl.risk === "High" ? "#ef444410" : cl.risk === "Medium" ? "#f59e0b10" : "#22c55e10",
                          padding: "2px 6px", borderRadius: 4, marginRight: 8,
                        }}>
                          {cl.risk} Risk
                        </span>
                        <span style={{ fontSize: 13, fontWeight: 700, color: "#f0f0ff" }}>{cl.type}</span>
                        <p style={{ fontSize: 12, color: "#555577", marginTop: 4, fontStyle: "italic", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {cl.text}
                        </p>
                      </div>
                      <span style={{ fontSize: 12, color: "#6366f1", fontWeight: 600 }}>✓ Extracted</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Features grid */}
      <section id="features" style={{ background: "#060613", padding: "100px 6%", borderTop: "1px solid #151530" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          <div style={{ textAlign: "center", marginBottom: 60 }}>
            <h2 style={{ fontSize: 32, fontWeight: 800, color: "#fff", marginBottom: 12 }}>
              Built for Fast Document Audits
            </h2>
            <p style={{ color: "#8888aa", maxWidth: 600, margin: "0 auto" }}>
              Experience the combined power of state-of-the-art LLMs and high-speed vector index searches.
            </p>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))", gap: 24 }}>
            {features.map((feat, idx) => (
              <div
                key={feat.title}
                onClick={() => setActiveFeature(idx)}
                style={{
                  background: "#0d0d24", border: `1px solid ${activeFeature === idx ? feat.color : "#1a1a38"}`,
                  borderRadius: 16, padding: 28, cursor: "pointer",
                  transition: "all 0.25s",
                  boxShadow: activeFeature === idx ? `0 8px 30px ${feat.color}15` : "none",
                }}
              >
                <span style={{ fontSize: 32, display: "block", marginBottom: 16 }}>{feat.icon}</span>
                <h3 style={{ fontSize: 16, fontWeight: 700, color: "#fff", marginBottom: 8 }}>{feat.title}</h3>
                <p style={{ fontSize: 13, color: "#8888aa", lineHeight: 1.6 }}>{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Tech stack section */}
      <section id="tech" style={{ padding: "100px 6%", maxWidth: 1200, margin: "0 auto" }}>
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: 32, fontWeight: 800, color: "#fff", marginBottom: 16 }}>
              Production Serverless Stack
            </h2>
            <p style={{ color: "#8888aa", fontSize: 14, lineHeight: 1.7, marginBottom: 24 }}>
              ContractLens is designed to deploy entirely on serverless architectures, avoiding large local deep learning model memory overheads on hosts like Vercel. We execute Gemini embeddings on-demand and scale search collections inside Pinecone.
            </p>

            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              {[
                { label: "Vector Cloud Database", val: "Pinecone Serverless Index (Cosine metric)" },
                { label: "Contextual AI Models", val: "Gemini 2.5 Flash + Text-Embedding-004" },
                { label: "Relational Persistence", val: "Neon Serverless PostgreSQL (SQLModel)" },
                { label: "Secure Auth Control", val: "Clerk Multi-tenant JWT Token Validation" },
              ].map(t => (
                <div key={t.label} style={{ display: "flex", gap: 12, alignItems: "center" }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#6366f1" }} />
                  <p style={{ fontSize: 13 }}>
                    <strong style={{ color: "#fff" }}>{t.label}:</strong> <span style={{ color: "#8888aa" }}>{t.val}</span>
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Stats Panel */}
          <div style={{
            background: "linear-gradient(135deg, #0d0d2b, #12122a)",
            border: "1px solid #1a1a3e", borderRadius: 20, padding: 32,
            display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16,
          }}>
            {[
              { num: "50+", unit: "pages/min", label: "Analysis Speed" },
              { num: "98.4%", unit: "acc", label: "Clause Extraction accuracy" },
              { num: "< 2s", unit: "latency", label: "Search Index retrieval" },
              { num: "100%", unit: "cloud", label: "Serverless execution" },
            ].map(s => (
              <div key={s.label} style={{ background: "#08081a", border: "1px solid #151530", padding: 20, borderRadius: 12, textAlign: "center" }}>
                <p style={{ fontSize: 24, fontWeight: 800, color: "#6366f1" }}>
                  {s.num} <span style={{ fontSize: 11, color: "#555577", fontWeight: 500 }}>{s.unit}</span>
                </p>
                <p style={{ fontSize: 12, color: "#8888aa", marginTop: 4 }}>{s.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA section */}
      <section style={{ padding: "80px 6% 120px", textAlign: "center" }}>
        <div style={{
          background: "linear-gradient(135deg, #6366f112, #8b5cf608)",
          border: "1px solid #6366f125", borderRadius: 24, padding: "56px 24px",
          maxWidth: 960, margin: "0 auto", position: "relative", overflow: "hidden",
        }}>
          <h2 style={{ fontSize: 32, fontWeight: 800, color: "#fff", marginBottom: 12 }}>
            Ready to Analyze Your Contracts?
          </h2>
          <p style={{ color: "#8888aa", fontSize: 14, marginBottom: 28, maxWidth: 480, margin: "0 auto 28px" }}>
            Sign up now and upload up to 5 documents per day. No credit card required.
          </p>

          <Show when="signed-in">
            <Link href="/dashboard">
              <button style={{
                padding: "12px 32px", borderRadius: 8, fontSize: 14, fontWeight: 700,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
                border: "none", cursor: "pointer", boxShadow: "0 6px 20px #6366f130",
              }}>
                Enter Dashboard
              </button>
            </Link>
          </Show>
          <Show when="signed-out">
            <SignUpButton mode="modal" fallbackRedirectUrl="/dashboard">
              <button style={{
                padding: "12px 32px", borderRadius: 8, fontSize: 14, fontWeight: 700,
                background: "linear-gradient(135deg, #6366f1, #8b5cf6)", color: "#fff",
                border: "none", cursor: "pointer", boxShadow: "0 6px 20px #6366f130",
              }}>
                Get Started Free
              </button>
            </SignUpButton>
          </Show>
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: "1px solid #1a1a3e", padding: "32px 6%", textAlign: "center", color: "#555577", fontSize: 12 }}>
        <p>© 2026 ContractLens AI. Designed with love. All rights reserved.</p>
      </footer>

      <style>{`
        @keyframes spin { to{transform:rotate(360deg)} }
        @keyframes fade-in { from{opacity:0} to{opacity:1} }
        @keyframes slide-in { from{opacity:0; transform:translateY(10px)} to{opacity:1; transform:translateY(0)} }
      `}</style>
    </div>
  );
}

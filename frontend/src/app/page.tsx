"use client";

import Link from "next/link";
import { Show, SignInButton, SignUpButton } from "@clerk/nextjs";

const signals = [
  { label: "Risk overview", value: "3 findings", tone: "amber" },
  { label: "Clauses indexed", value: "24 clauses", tone: "blue" },
  { label: "Source citations", value: "Page-level", tone: "green" },
];

export default function LandingPage() {
  return (
    <main className="landing-page">
      <header className="landing-nav">
        <Link href="/" className="brand-mark">
          <span className="brand-icon">CL</span>
          <span>ContractLens</span>
        </Link>
        <nav className="landing-links" aria-label="Primary navigation">
          <a href="#workflow">Workflow</a>
          <a href="#signals">What we review</a>
          <Show when="signed-out">
            <SignInButton mode="modal"><button className="nav-sign-in">Sign in</button></SignInButton>
            <SignUpButton mode="modal" fallbackRedirectUrl="/dashboard"><button className="btn-primary">Start reviewing</button></SignUpButton>
          </Show>
          <Show when="signed-in">
            <Link href="/dashboard" className="btn-primary">Open workspace</Link>
          </Show>
        </nav>
      </header>

      <section className="landing-hero">
        <div className="hero-copy">
          <p className="eyebrow"><span /> Contract intelligence for busy teams</p>
          <h1>Read every agreement with <em>more certainty.</em></h1>
          <p className="hero-lede">Upload a contract and get a structured review of clauses, obligations, risks, and source pages in minutes.</p>
          <div className="hero-actions">
            <Show when="signed-out">
              <SignUpButton mode="modal" fallbackRedirectUrl="/dashboard"><button className="btn-primary btn-large">Analyze a contract <span>→</span></button></SignUpButton>
            </Show>
            <Show when="signed-in"><Link href="/dashboard" className="btn-primary btn-large">Analyze a contract <span>→</span></Link></Show>
            <a className="text-link" href="#workflow">See how it works <span>↓</span></a>
          </div>
          <p className="trust-note"><span className="lock-mark">⌁</span> Your documents stay scoped to your workspace</p>
        </div>

        <div className="review-preview" aria-label="Contract analysis preview">
          <div className="preview-topline"><span className="doc-label"><span className="pdf-badge">PDF</span> Vendor Services Agreement</span><span className="review-status">● Review complete</span></div>
          <div className="preview-body">
            <div className="document-column">
              <p className="document-kicker">Agreement / Section 08</p>
              <h2>Limitation of Liability</h2>
              <p>Except for the obligations described in Section 11, each party&apos;s total liability arising from this agreement shall not exceed the fees paid during the preceding twelve-month period.</p>
              <p className="highlighted-line">The liability cap does not apply to confidentiality breaches.</p>
              <p>Neither party shall be liable for indirect, incidental, special, or consequential damages.</p>
              <span className="page-marker">Page 8 of 18</span>
            </div>
            <aside className="insight-column">
              <div className="insight-heading"><span className="spark">✦</span> Lens findings</div>
              <div className="finding finding-warn"><span>!</span><div><strong>High risk</strong><p>Liability cap may be below contract value.</p></div></div>
              <div className="finding finding-good"><span>✓</span><div><strong>Clause detected</strong><p>Confidentiality exception on page 8.</p></div></div>
              <div className="citation">Source <b>§ 8.2 · p. 8</b><br /><small>View in document →</small></div>
            </aside>
          </div>
        </div>
      </section>

      <section className="signal-strip" id="signals">
        {signals.map((signal) => <div className={`signal-item ${signal.tone}`} key={signal.label}><span className="signal-dot" /><div><p>{signal.label}</p><strong>{signal.value}</strong></div></div>)}
      </section>

      <section className="workflow-section" id="workflow">
        <div className="section-heading"><p className="eyebrow"><span /> A clearer review process</p><h2>From dense document to<br /><em>decisive next step.</em></h2></div>
        <div className="workflow-grid">
          <article><span className="step-number">01</span><h3>Upload once</h3><p>Bring in PDF or DOCX agreements. The original file remains available as your source of truth.</p></article>
          <article><span className="step-number">02</span><h3>Find what matters</h3><p>See clauses, obligations, and risk levels organized with exact page references.</p></article>
          <article><span className="step-number">03</span><h3>Move with context</h3><p>Ask questions, compare versions, and turn analysis into a confident review decision.</p></article>
        </div>
      </section>

      <footer className="landing-footer"><span>ContractLens</span><span>AI-assisted review. Human-led decisions.</span></footer>
      <style>{`
        .landing-page{min-height:100vh;background:#f7f9fb;color:#172b3a;overflow:hidden}.landing-nav{max-width:1240px;margin:auto;padding:26px 32px;display:flex;align-items:center;justify-content:space-between}.brand-mark{display:flex;align-items:center;gap:10px;color:#172b3a;text-decoration:none;font-weight:700}.brand-icon{width:32px;height:32px;display:grid;place-items:center;background:#1f5f85;color:#fff;font-size:11px;letter-spacing:.08em}.landing-links{display:flex;align-items:center;gap:28px}.landing-links a{font-size:13px;color:#617386;text-decoration:none}.nav-sign-in{border:0;background:none;color:#486174;cursor:pointer;font-size:13px}.btn-primary{display:inline-flex;align-items:center;gap:10px;background:#1f5f85;color:#fff;border:0;border-radius:6px;padding:10px 16px;text-decoration:none;font-weight:600;font-size:13px;cursor:pointer}.btn-primary:hover{background:#174a68}.btn-large{padding:14px 20px;font-size:14px}.landing-hero{max-width:1240px;margin:60px auto 0;padding:0 32px 72px;display:grid;grid-template-columns:minmax(300px,.82fr) minmax(500px,1.18fr);gap:72px;align-items:center}.hero-copy{padding:20px 0}.eyebrow{display:flex;align-items:center;gap:9px;color:#1f5f85;font-size:11px;font-weight:700;letter-spacing:.12em;text-transform:uppercase}.eyebrow span{display:inline-block;width:24px;height:1px;background:#b7791f}.hero-copy h1{font-family:'Libre Baskerville',Georgia,serif;font-size:clamp(38px,4.5vw,64px);font-weight:400;line-height:1.14;letter-spacing:0;margin:22px 0}.hero-copy h1 em,.section-heading em{color:#1f5f85;font-style:normal}.hero-lede{max-width:470px;color:#617386;font-size:17px;line-height:1.7}.hero-actions{display:flex;align-items:center;gap:24px;margin:32px 0 18px}.text-link{color:#486174;font-size:13px;text-decoration:none}.text-link span{color:#b7791f;margin-left:5px}.trust-note{color:#8a9aaa;font-size:11px}.lock-mark{color:#2f8f83;font-size:17px;margin-right:5px}.review-preview{background:#fff;border:1px solid #dce3eb;box-shadow:0 22px 55px #253b4d16}.preview-topline{display:flex;justify-content:space-between;gap:16px;padding:18px 22px;border-bottom:1px solid #e6edf2;font-size:12px}.doc-label{font-weight:600}.pdf-badge{color:#b53c36;background:#fff0ee;padding:4px 6px;font-size:9px;margin-right:8px}.review-status{color:#25855a;font-size:11px}.preview-body{display:grid;grid-template-columns:1.15fr .85fr;min-height:330px}.document-column{padding:34px 30px;position:relative}.document-kicker{font-size:10px;color:#8a9aaa;text-transform:uppercase;letter-spacing:.12em}.document-column h2{font-family:'Libre Baskerville',Georgia,serif;font-size:22px;font-weight:400;margin:22px 0 16px}.document-column p{color:#617386;font-family:Georgia,serif;font-size:13px;line-height:1.8;margin-bottom:14px}.document-column .highlighted-line{color:#76500c;background:#fff4cc;border-left:3px solid #d9a62e;padding:7px 10px}.page-marker{position:absolute;bottom:24px;color:#9aa9b5;font-size:10px}.insight-column{background:#f4f7f9;border-left:1px solid #e0e8ed;padding:25px 20px}.insight-heading{font-size:12px;font-weight:700;margin-bottom:20px}.spark{color:#b7791f;margin-right:6px}.finding{display:flex;gap:10px;padding:13px 0;border-top:1px solid #dce3eb}.finding>span{width:20px;height:20px;border-radius:50%;display:grid;place-items:center;font-weight:700;font-size:12px}.finding-warn>span{background:#fff0d2;color:#a66b0d}.finding-good>span{background:#dff2e7;color:#25855a}.finding strong{font-size:11px}.finding p{color:#718494;font-size:11px;line-height:1.5;margin-top:4px}.citation{margin-top:22px;border:1px solid #dce3eb;background:#fff;padding:12px;color:#617386;font-size:10px;line-height:1.7}.citation b{color:#1f5f85}.citation small{color:#1f5f85}.signal-strip{max-width:1176px;margin:0 auto;padding:20px 0;border-top:1px solid #dce3eb;border-bottom:1px solid #dce3eb;display:grid;grid-template-columns:repeat(3,1fr)}.signal-item{display:flex;align-items:center;gap:12px;padding:0 30px;border-right:1px solid #dce3eb}.signal-item:last-child{border:0}.signal-dot{width:8px;height:8px;border-radius:50%;background:#b7791f}.signal-item.blue .signal-dot{background:#1f5f85}.signal-item.green .signal-dot{background:#2f8f83}.signal-item p{font-size:11px;color:#8a9aaa;margin-bottom:3px}.signal-item strong{font-size:15px}.workflow-section{max-width:1176px;margin:0 auto;padding:110px 0 90px;display:grid;grid-template-columns:.8fr 1.2fr;gap:90px}.section-heading h2{font-family:'Libre Baskerville',Georgia,serif;font-weight:400;font-size:34px;line-height:1.3;margin-top:20px}.workflow-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:22px}.workflow-grid article{border-top:2px solid #1f5f85;padding-top:16px}.step-number{font-size:11px;color:#b7791f;font-weight:700}.workflow-grid h3{font-size:16px;margin:32px 0 10px}.workflow-grid p{color:#617386;font-size:13px;line-height:1.7}.landing-footer{max-width:1176px;margin:auto;padding:24px 0 34px;border-top:1px solid #dce3eb;display:flex;justify-content:space-between;color:#8a9aaa;font-size:11px}.landing-footer span:first-child{color:#172b3a;font-weight:700}
        @media(max-width:900px){.landing-nav{padding:20px 18px}.landing-links a,.nav-sign-in{display:none}.landing-hero{margin-top:25px;padding:0 18px 52px;display:block}.hero-copy h1{font-size:42px}.hero-lede{font-size:15px}.review-preview{margin-top:48px}.preview-body{grid-template-columns:1fr}.insight-column{border-left:0;border-top:1px solid #e0e8ed}.signal-strip{margin:0 18px;grid-template-columns:1fr;padding:0}.signal-item{padding:16px 0;border-right:0;border-bottom:1px solid #dce3eb}.workflow-section{display:block;padding:72px 18px}.workflow-grid{grid-template-columns:1fr;gap:35px;margin-top:45px}.workflow-grid h3{margin-top:16px}.landing-footer{margin:0 18px;display:block;line-height:2.2}}
      `}</style>
    </main>
  );
}
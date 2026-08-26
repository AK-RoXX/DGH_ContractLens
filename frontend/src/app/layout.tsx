import type { Metadata } from "next";
import { ClerkProvider } from "@clerk/nextjs";
import "./globals.css";

export const metadata: Metadata = {
  title: "ContractLens AI — Intelligent Contract Analysis",
  description:
    "AI-powered contract intelligence platform. Upload PDF/DOCX contracts and get instant clause detection, risk analysis, and smart Q&A.",
  keywords: "contract analysis, AI legal, clause detection, risk analysis, contract review",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ClerkProvider>
      <html lang="en" suppressHydrationWarning>
        <head>
          <link rel="preconnect" href="https://fonts.googleapis.com" />
          <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
          <link
            href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Libre+Baskerville:wght@400;700&display=swap"
            rel="stylesheet"
          />
        </head>
        <body style={{ background: "#f5f7fa", color: "#172b3a", fontFamily: "'DM Sans', sans-serif" }}>
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}

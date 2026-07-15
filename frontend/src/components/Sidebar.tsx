"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";

const navItems = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: (
      <svg width="18" height="18" fill="none" viewBox="0 0 24 24">
        <path d="M3 9.5L12 3l9 6.5V21H3V9.5z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="9" y="14" width="6" height="7" rx="1" stroke="currentColor" strokeWidth="1.8" />
      </svg>
    ),
  },
  {
    href: "/contracts",
    label: "Contracts",
    icon: (
      <svg width="18" height="18" fill="none" viewBox="0 0 24 24">
        <rect x="4" y="2" width="16" height="20" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M8 8h8M8 12h8M8 16h5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
  {
    href: "/compare",
    label: "Compare",
    icon: (
      <svg width="18" height="18" fill="none" viewBox="0 0 24 24">
        <rect x="2" y="3" width="9" height="18" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <rect x="13" y="3" width="9" height="18" rx="2" stroke="currentColor" strokeWidth="1.8" />
        <path d="M11 12h2" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function Sidebar() {
  const pathname = usePathname();
  const { user } = useUser();

  return (
    <aside
      className="app-sidebar"
      style={{
        width: 240,
        minHeight: "100vh",
        background: "#0f0f1a",
        borderRight: "1px solid #252545",
        display: "flex",
        flexDirection: "column",
        flexShrink: 0,
        position: "sticky",
        top: 0,
        height: "100vh",
        overflow: "hidden",
      }}
    >
      {/* Logo */}
      <div
        style={{
          padding: "20px 20px 18px",
          borderBottom: "1px solid #252545",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <img
          src="/contractlens_logo.png"
          alt="ContractLens Icon"
          style={{
            height: 28,
            width: 28,
            objectFit: "contain",
          }}
        />
        <span style={{ fontSize: 17, fontWeight: 800, color: "#f0f0ff", fontFamily: "'Outfit', sans-serif", letterSpacing: "0.2px" }}>
          ContractLens
        </span>
      </div>

      {/* Nav */}
      <nav style={{ padding: "16px 12px", flex: 1 }}>
        <p
          style={{
            fontSize: 10,
            fontWeight: 600,
            color: "#555577",
            letterSpacing: "0.1em",
            textTransform: "uppercase",
            padding: "0 8px",
            marginBottom: 8,
          }}
        >
          Navigation
        </p>
        {navItems.map((item) => {
          const isActive = pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 12px",
                borderRadius: 10,
                fontSize: 14,
                fontWeight: 500,
                color: isActive ? "#f0f0ff" : "#8888aa",
                background: isActive ? "linear-gradient(135deg, #6366f120, #8b5cf610)" : "transparent",
                border: isActive ? "1px solid #6366f130" : "1px solid transparent",
                textDecoration: "none",
                marginBottom: 4,
                transition: "all 0.2s",
              }}
            >
              <span style={{ color: isActive ? "#6366f1" : "inherit" }}>{item.icon}</span>
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Clerk UserButton Profile Footer */}
      <div
        style={{
          padding: "16px 20px",
          borderTop: "1px solid #252545",
          display: "flex",
          alignItems: "center",
          gap: 12,
        }}
      >
        <UserButton
          appearance={{
            elements: {
              avatarBox: { width: 32, height: 32 },
            }
          }}
        />
        {user && (
          <div style={{ minWidth: 0 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: "#f0f0ff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {user.fullName || user.primaryEmailAddress?.emailAddress.split("@")[0]}
            </p>
            <p style={{ fontSize: 11, color: "#555577", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              User Profile
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

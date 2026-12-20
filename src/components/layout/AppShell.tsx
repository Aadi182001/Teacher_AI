"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { cn } from "@/lib/utils/format";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  matchPrefix?: boolean;
}

const CORE_NAV: NavItem[] = [
  { href: "/", label: "Dashboard", icon: "bi-grid-1x2" },
  { href: "/question-papers", label: "Question Papers", icon: "bi-file-earmark-text", matchPrefix: true },
  { href: "/answer-keys", label: "Answer Keys", icon: "bi-key", matchPrefix: true },
  { href: "/lesson-plans", label: "Lesson Plans", icon: "bi-journal-bookmark", matchPrefix: true },
  { href: "/resources", label: "Session Workspace", icon: "bi-folder2-open", matchPrefix: true },
];

const UTILITY_NAV: NavItem[] = [
  { href: "/settings", label: "Settings", icon: "bi-sliders", matchPrefix: true },
];

function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const { resources, settings } = useSessionWorkspace();

  const isActive = (item: NavItem) => {
    if (item.href === "/") return pathname === "/";
    return item.matchPrefix ? pathname.startsWith(item.href) : pathname === item.href;
  };

  return (
    <div className="d-flex flex-column h-100">
      <div className="px-3 py-3 border-bottom d-flex align-items-center gap-2">
        <div
          className="tai-icon-badge bg-tai-primary text-white"
          style={{ width: 38, height: 38, fontSize: "1.1rem" }}
          aria-hidden="true"
        >
          <i className="bi bi-mortarboard-fill" />
        </div>
        <div className="lh-sm">
          <div className="fw-bold text-tai-primary" style={{ fontSize: "1rem", letterSpacing: "-0.01em" }}>
            TEACHER AI
          </div>
          <div className="text-muted" style={{ fontSize: "0.72rem" }}>
            Assessment & Planning Suite
          </div>
        </div>
      </div>

      <nav className="p-2 flex-grow-1" aria-label="Main navigation">
        <div className="tai-section-divider-label mt-1 mb-1">Modules</div>
        <div className="d-flex flex-column gap-1">
          {CORE_NAV.map((item) => {
            const active = isActive(item);
            const count =
              item.href === "/question-papers"
                ? resources.filter((r) => r.type === "question_paper").length
                : item.href === "/answer-keys"
                  ? resources.filter((r) => r.type === "answer_key").length
                  : item.href === "/lesson-plans"
                    ? resources.filter((r) => r.type === "lesson_plan").length
                    : item.href === "/resources"
                      ? resources.length
                      : 0;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                className={cn("tai-nav-link justify-content-between", active && "active")}
              >
                <span className="d-flex align-items-center gap-2">
                  <i className={cn("bi", item.icon)} aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {count > 0 && (
                  <span className="badge rounded-pill text-bg-light border text-secondary fw-semibold">
                    {count}
                  </span>
                )}
              </Link>
            );
          })}
        </div>

        <div className="tai-section-divider-label mt-3 mb-1">Preferences</div>
        <div className="d-flex flex-column gap-1">
          {UTILITY_NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn("tai-nav-link", isActive(item) && "active")}
            >
              <i className={cn("bi", item.icon)} aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          ))}
        </div>

        <div className="tai-section-divider-label mt-3 mb-1">Future Roadmap</div>
        <div className="d-flex flex-column gap-1 px-1">
          <div className="tai-nav-link disabled-future justify-content-between" title="Planned future module — not implemented yet">
            <span className="d-flex align-items-center gap-2">
              <i className="bi bi-file-earmark-check" aria-hidden="true" />
              <span>PaperCheck AI</span>
            </span>
            <span className="badge text-bg-light border text-muted" style={{ fontSize: "0.65rem" }}>
              Planned
            </span>
          </div>
          <div className="tai-nav-link disabled-future justify-content-between" title="Planned future module — not implemented yet">
            <span className="d-flex align-items-center gap-2">
              <i className="bi bi-graph-up-arrow" aria-hidden="true" />
              <span>ClassInsight AI</span>
            </span>
            <span className="badge text-bg-light border text-muted" style={{ fontSize: "0.65rem" }}>
              Planned
            </span>
          </div>
        </div>
      </nav>

      <div className="p-3 border-top bg-light">
        <div className="small fw-semibold text-truncate" title={settings.teacherName}>
          {settings.teacherName}
        </div>
        <div className="text-muted text-truncate" style={{ fontSize: "0.75rem" }}>
          {settings.defaultBoard} · {settings.defaultClass}
        </div>
        <div className="text-muted mt-1" style={{ fontSize: "0.7rem" }}>
          <i className="bi bi-info-circle me-1" aria-hidden="true" />
          No database connected (session only)
        </div>
      </div>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { aiStatus, aiStatusLoading } = useSessionWorkspace();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="tai-shell">
      {/* Desktop Sidebar */}
      <aside className="tai-sidebar" aria-label="Sidebar">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div
          className="position-fixed top-0 start-0 w-100 h-100 d-lg-none"
          style={{ zIndex: 1050, backgroundColor: "rgba(15, 23, 42, 0.45)" }}
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <div
            className="bg-white h-100 shadow-lg position-relative"
            style={{ width: 270, maxWidth: "85vw" }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="btn btn-sm btn-light border position-absolute top-0 end-0 m-2"
              aria-label="Close navigation"
              onClick={() => setMobileMenuOpen(false)}
            >
              <i className="bi bi-x-lg" />
            </button>
            <SidebarContent onNavigate={() => setMobileMenuOpen(false)} />
          </div>
        </div>
      )}

      {/* Main area */}
      <div className="tai-main-wrap">
        <header className="tai-topbar px-3 px-lg-4 d-flex align-items-center justify-content-between gap-2">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary d-lg-none"
              aria-label="Open navigation menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <i className="bi bi-list fs-5" />
            </button>
            <Link
              href="/"
              className="fw-bold text-tai-primary text-decoration-none d-lg-none text-truncate"
            >
              TEACHER AI
            </Link>
            <span className="tai-session-pill d-none d-sm-inline-flex" title="All created items live in memory for this browser tab only. Export DOCX, PDF, or JSON to keep your work.">
              <i className="bi bi-clock-history" aria-hidden="true" />
              Temporary Session · No DB
            </span>
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            {aiStatusLoading ? (
              <span className="tai-ai-pill-off">Checking AI…</span>
            ) : aiStatus?.configured ? (
              <span
                className="tai-ai-pill-ok text-truncate"
                style={{ maxWidth: "46vw" }}
                title={`Active server provider: ${aiStatus.activeProvider} (${aiStatus.activeModel})`}
              >
                <i className="bi bi-check-circle-fill flex-shrink-0" aria-hidden="true" />
                <span className="text-truncate">AI Ready: {aiStatus.activeProvider}</span>
              </span>
            ) : (
              <span
                className="tai-ai-pill-off text-truncate"
                style={{ maxWidth: "46vw" }}
                title="Configure GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY in .env.local to enable live AI generation."
              >
                <i className="bi bi-exclamation-circle flex-shrink-0" aria-hidden="true" />
                <span className="text-truncate">AI Key Not Set</span>
              </span>
            )}
            <Link href="/settings" className="btn btn-sm btn-light border d-none d-md-inline-flex align-items-center gap-1">
              <i className="bi bi-sliders" aria-hidden="true" />
              <span>Settings</span>
            </Link>
          </div>
        </header>

        <main className="tai-content">{children}</main>
      </div>
    </div>
  );
}

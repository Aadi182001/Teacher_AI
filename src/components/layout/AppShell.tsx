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

const MAIN_NAV: NavItem[] = [
  { href: "/", label: "Home", icon: "bi-house" },
  { href: "/question-papers", label: "Question Papers", icon: "bi-file-earmark-text", matchPrefix: true },
  { href: "/answer-keys", label: "Answer Keys", icon: "bi-key", matchPrefix: true },
  { href: "/lesson-plans", label: "Lesson Plans", icon: "bi-journal-bookmark", matchPrefix: true },
  { href: "/resources", label: "My Work", icon: "bi-folder2-open", matchPrefix: true },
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
          style={{ width: 36, height: 36, fontSize: "1.05rem" }}
          aria-hidden="true"
        >
          <i className="bi bi-mortarboard-fill" />
        </div>
        <div className="fw-bold text-tai-primary" style={{ fontSize: "1.05rem", letterSpacing: "-0.01em" }}>
          TEACHER AI
        </div>
      </div>

      <nav className="p-2 flex-grow-1" aria-label="Main navigation">
        <div className="d-flex flex-column gap-1 mt-1">
          {MAIN_NAV.map((item) => {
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
      </nav>

      <div className="p-3 border-top bg-light">
        <div className="small fw-semibold text-truncate" title={settings.teacherName}>
          {settings.teacherName}
        </div>
        <div className="text-muted text-truncate" style={{ fontSize: "0.75rem" }}>
          {settings.defaultBoard} · {settings.defaultClass}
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
          </div>

          <div className="d-flex align-items-center gap-2 flex-shrink-0">
            {!aiStatusLoading && aiStatus && !aiStatus.configured && (
              <span className="tai-ai-pill-off text-truncate" style={{ maxWidth: "60vw" }}>
                <i className="bi bi-exclamation-circle flex-shrink-0" aria-hidden="true" />
                <span className="text-truncate">Drafting offline</span>
              </span>
            )}
          </div>
        </header>

        <main className="tai-content">{children}</main>
      </div>
    </div>
  );
}

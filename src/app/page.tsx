"use client";

import Link from "next/link";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { RESOURCE_TYPE_LABELS, ResourceType } from "@/lib/contracts/common";

function resourceHref(type: ResourceType, id: string): string {
  if (type === "question_paper") return `/question-papers/${id}`;
  if (type === "answer_key") return `/answer-keys/${id}`;
  return `/lesson-plans/${id}`;
}

export default function DashboardPage() {
  const { resources, settings } = useSessionWorkspace();

  const recentResources = [...resources]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6);

  return (
    <div className="d-flex flex-column gap-4" style={{ maxWidth: 1040, margin: "0 auto" }}>
      {/* Simple teacher greeting */}
      <section className="pt-2">
        <div className="text-muted small mb-1">
          {settings.schoolName ? `${settings.schoolName} · ` : ""}
          {settings.defaultBoard} · {settings.defaultClass}
          {settings.academicYear ? ` · Academic Year ${settings.academicYear}` : ""}
        </div>
        <h1 className="h2 fw-bold text-tai-primary mb-1">
          Welcome, {settings.teacherName}
        </h1>
        <p className="text-muted mb-0">
          Choose what you would like to make today.
        </p>
      </section>

      {/* 3 clear primary choices */}
      <section aria-label="Main actions">
        <div className="row g-3 g-md-4">
          <div className="col-md-4">
            <div className="tai-card tai-card-hover p-4 h-100 d-flex flex-column">
              <div className="tai-icon-badge bg-primary-subtle text-primary mb-3">
                <i className="bi bi-file-earmark-text" aria-hidden="true" />
              </div>
              <h2 className="h5 fw-bold mb-2">Question Paper</h2>
              <p className="text-muted small flex-grow-1 mb-4">
                Create a test or exam paper and download it as Word or PDF.
              </p>
              <Link href="/question-papers/new" className="btn btn-primary w-100">
                Create Paper
              </Link>
            </div>
          </div>

          <div className="col-md-4">
            <div className="tai-card tai-card-hover p-4 h-100 d-flex flex-column">
              <div className="tai-icon-badge bg-success-subtle text-success mb-3">
                <i className="bi bi-key" aria-hidden="true" />
              </div>
              <h2 className="h5 fw-bold mb-2">Answer Key</h2>
              <p className="text-muted small flex-grow-1 mb-4">
                Create model answers and marking steps from your question paper.
              </p>
              <Link href="/answer-keys/new" className="btn btn-primary w-100">
                Create Answer Key
              </Link>
            </div>
          </div>

          <div className="col-md-4">
            <div className="tai-card tai-card-hover p-4 h-100 d-flex flex-column">
              <div className="tai-icon-badge bg-info-subtle text-info-emphasis mb-3">
                <i className="bi bi-journal-bookmark" aria-hidden="true" />
              </div>
              <h2 className="h5 fw-bold mb-2">Lesson Plan</h2>
              <p className="text-muted small flex-grow-1 mb-4">
                Plan a daily, weekly, monthly, or chapter lesson.
              </p>
              <Link href="/lesson-plans/new" className="btn btn-primary w-100">
                Create Lesson Plan
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Work */}
      <section aria-label="Recent work">
        {recentResources.length === 0 ? (
          <div className="tai-card p-4 text-center text-muted small">
            Your created papers, answer keys, and lesson plans will appear here.
          </div>
        ) : (
          <div className="tai-card overflow-hidden">
            <div className="px-4 py-3 border-bottom d-flex align-items-center justify-content-between gap-2">
              <h2 className="h6 fw-bold mb-0">Recent Work</h2>
              <Link href="/resources" className="small text-decoration-none text-nowrap flex-shrink-0">
                View all <i className="bi bi-arrow-right ms-1" />
              </Link>
            </div>
            <div className="list-group list-group-flush">
              {recentResources.map((r) => (
                <div
                  key={r.id}
                  className="list-group-item px-4 py-3 d-flex align-items-center justify-content-between gap-3"
                >
                  <div className="min-w-0">
                    <Link
                      href={resourceHref(r.type, r.id)}
                      className="fw-semibold text-dark text-decoration-none d-block text-truncate"
                    >
                      {r.title}
                    </Link>
                    <div className="small text-muted text-truncate">
                      {RESOURCE_TYPE_LABELS[r.type]} · {r.classLevel} · {r.subject}
                    </div>
                  </div>
                  <Link
                    href={resourceHref(r.type, r.id)}
                    className="btn btn-sm btn-outline-primary flex-shrink-0"
                  >
                    Open
                  </Link>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Single calm, plain-language note */}
      <p className="text-muted small text-center mb-0 pb-2">
        Work is kept only until you close this page. Download Word or PDF to save it.
      </p>
    </div>
  );
}

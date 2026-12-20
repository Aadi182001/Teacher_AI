"use client";

import Link from "next/link";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadges";
import { formatDateTime, formatMinutes, formatNumber } from "@/lib/utils/format";

export default function QuestionPapersPage() {
  const { resources, duplicateResource, deleteResource } =
    useSessionWorkspace();

  const papers = resources
    .filter((r) => r.type === "question_paper")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold text-tai-primary mb-1">Question Papers</h1>
          <p className="text-muted small mb-0">
            Create test or exam papers and download them as Word or PDF.
          </p>
        </div>
        <Link href="/question-papers/new" className="btn btn-sm btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          New Question Paper
        </Link>
      </div>

      {papers.length === 0 ? (
        <EmptyState
          icon="bi-file-earmark-text"
          title="No question papers yet"
          description="Create your first test or exam paper to get started."
          primaryAction={{ label: "Create Question Paper", href: "/question-papers/new" }}
        />
      ) : (
        <div className="row g-3">
          {papers.map((paper) => (
            <div className="col-md-6 col-xl-4" key={paper.id}>
              <div className="tai-card tai-card-hover p-3 h-100 d-flex flex-column">
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <StatusBadge status={paper.status} />
                </div>
                <Link
                  href={`/question-papers/${paper.id}`}
                  className="h6 fw-semibold text-dark text-decoration-none mb-1"
                >
                  {paper.title}
                </Link>
                <div className="small text-muted mb-2">
                  {paper.board} · {paper.classLevel} · {paper.subject}
                </div>
                <div className="small text-muted mb-3">
                  <strong>{formatNumber(paper.totalMarks)} Marks</strong> ·{" "}
                  {formatMinutes(paper.durationMinutes)} · {paper.sections.length} Sections
                  <div className="mt-1">Updated {formatDateTime(paper.updatedAt)}</div>
                </div>
                <div className="mt-auto d-flex gap-2">
                  <Link
                    href={`/question-papers/${paper.id}`}
                    className="btn btn-sm btn-primary flex-grow-1"
                  >
                    Open Editor
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    title="Duplicate"
                    onClick={() => duplicateResource(paper.id)}
                  >
                    <i className="bi bi-copy" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    title="Delete"
                    onClick={() => deleteResource(paper.id)}
                  >
                    <i className="bi bi-trash" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadges";
import { formatDateTime, formatNumber } from "@/lib/utils/format";

export default function AnswerKeysPage() {
  const { resources, duplicateResource, deleteResource } = useSessionWorkspace();
  const keys = resources
    .filter((r) => r.type === "answer_key")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold text-tai-primary mb-1">Answer Keys</h1>
          <p className="text-muted small mb-0">
            Create model answers and marking steps from your question paper, then download as Word or PDF.
          </p>
        </div>
        <Link href="/answer-keys/new" className="btn btn-sm btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          New Answer Key
        </Link>
      </div>

      {keys.length === 0 ? (
        <EmptyState
          icon="bi-key"
          title="No answer keys yet"
          description="Pick one of your question papers to create model answers and marking steps."
          primaryAction={{ label: "Create Answer Key", href: "/answer-keys/new" }}
        />
      ) : (
        <div className="row g-3">
          {keys.map((ak) => (
            <div className="col-md-6 col-xl-4" key={ak.id}>
              <div className="tai-card tai-card-hover p-3 h-100 d-flex flex-column">
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <StatusBadge status={ak.status} />
                </div>
                <Link
                  href={`/answer-keys/${ak.id}`}
                  className="h6 fw-semibold text-dark text-decoration-none mb-1"
                >
                  {ak.title}
                </Link>
                <div className="small text-muted mb-2">
                  Source: {ak.sourcePaperTitle}
                </div>
                <div className="small text-muted mb-3">
                  <strong>{formatNumber(ak.totalMarks)} Marks</strong> · {ak.items.length} items ·{" "}
                  {ak.items.filter((i) => i.reviewFlag).length} flagged
                  <div className="mt-1">Updated {formatDateTime(ak.updatedAt)}</div>
                </div>
                <div className="mt-auto d-flex gap-2">
                  <Link
                    href={`/answer-keys/${ak.id}`}
                    className="btn btn-sm btn-primary flex-grow-1"
                  >
                    Open Editor
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    title="Duplicate"
                    onClick={() => duplicateResource(ak.id)}
                  >
                    <i className="bi bi-copy" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    title="Delete"
                    onClick={() => deleteResource(ak.id)}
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

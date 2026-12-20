"use client";

import Link from "next/link";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { PLANNING_MODE_LABELS } from "@/lib/contracts/lesson-plan";
import { EmptyState } from "@/components/common/EmptyState";
import { StatusBadge } from "@/components/common/StatusBadges";
import { formatDateTime } from "@/lib/utils/format";

export default function LessonPlansPage() {
  const { resources, duplicateResource, deleteResource } =
    useSessionWorkspace();
  const plans = resources
    .filter((r) => r.type === "lesson_plan")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold text-tai-primary mb-1">Lesson Plans</h1>
          <p className="text-muted small mb-0">
            Plan daily, weekly, monthly, or chapter lessons and download as Word or PDF.
          </p>
        </div>
        <Link href="/lesson-plans/new" className="btn btn-sm btn-primary">
          <i className="bi bi-plus-lg me-1" aria-hidden="true" />
          New Lesson Plan
        </Link>
      </div>

      {plans.length === 0 ? (
        <EmptyState
          icon="bi-journal-bookmark"
          title="No lesson plans yet"
          description="Create your first daily, weekly, monthly, or chapter lesson plan."
          primaryAction={{ label: "Create Lesson Plan", href: "/lesson-plans/new" }}
        />
      ) : (
        <div className="row g-3">
          {plans.map((plan) => (
            <div className="col-md-6 col-xl-4" key={plan.id}>
              <div className="tai-card tai-card-hover p-3 h-100 d-flex flex-column">
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <StatusBadge status={plan.status} />
                  <span className="badge text-bg-light border text-secondary">
                    {PLANNING_MODE_LABELS[plan.planningMode]}
                  </span>
                </div>
                <Link
                  href={`/lesson-plans/${plan.id}`}
                  className="h6 fw-semibold text-dark text-decoration-none mb-1"
                >
                  {plan.title}
                </Link>
                <div className="small text-muted mb-2">
                  {plan.board} · {plan.classLevel} · {plan.subject}
                </div>
                <div className="small text-muted mb-3">
                  {plan.lessons.length} lessons · {plan.availablePeriods} ×{" "}
                  {plan.periodLengthMinutes} min budget
                  <div className="mt-1">Updated {formatDateTime(plan.updatedAt)}</div>
                </div>
                <div className="mt-auto d-flex gap-2">
                  <Link
                    href={`/lesson-plans/${plan.id}`}
                    className="btn btn-sm btn-primary flex-grow-1"
                  >
                    Open Editor
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    title="Duplicate"
                    onClick={() => duplicateResource(plan.id)}
                  >
                    <i className="bi bi-copy" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    title="Delete"
                    onClick={() => deleteResource(plan.id)}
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

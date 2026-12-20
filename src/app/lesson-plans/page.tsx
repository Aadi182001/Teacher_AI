"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { createSampleDemoLessonPlan } from "@/lib/templates/lesson-plan-templates";
import { PLANNING_MODE_LABELS } from "@/lib/contracts/lesson-plan";
import { EmptyState } from "@/components/common/EmptyState";
import { OriginBadge, StatusBadge } from "@/components/common/StatusBadges";
import { formatDateTime } from "@/lib/utils/format";

export default function LessonPlansPage() {
  const router = useRouter();
  const { resources, settings, upsertResource, duplicateResource, deleteResource } =
    useSessionWorkspace();
  const plans = resources
    .filter((r) => r.type === "lesson_plan")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const handleLoadSample = () => {
    const sample = createSampleDemoLessonPlan(settings.schoolName);
    upsertResource(sample);
    router.push(`/lesson-plans/${sample.id}`);
  };

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold text-tai-primary mb-1">Lesson Planner</h1>
          <p className="text-muted small mb-0">
            Build daily, weekly, monthly, and chapter-wise classroom plans with period-fit checks,
            adaptations, and DOCX/PDF export.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleLoadSample}>
            Load 3-Period Sample
          </button>
          <Link href="/lesson-plans/new" className="btn btn-sm btn-primary">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            New Lesson Plan
          </Link>
        </div>
      </div>

      {plans.length === 0 ? (
        <EmptyState
          icon="bi-journal-bookmark"
          title="No lesson plans in this session yet"
          description="Set your planning period, available classes, and chapter topic to generate or author structured classroom plans."
          primaryAction={{ label: "Create Lesson Plan", href: "/lesson-plans/new" }}
          secondaryAction={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleLoadSample}>
              Load Sample Demo Plan
            </button>
          }
        />
      ) : (
        <div className="row g-3">
          {plans.map((plan) => (
            <div className="col-md-6 col-xl-4" key={plan.id}>
              <div className="tai-card tai-card-hover p-3 h-100 d-flex flex-column">
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <StatusBadge status={plan.status} />
                  <OriginBadge origin={plan.origin} />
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

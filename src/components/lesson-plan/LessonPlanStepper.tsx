"use client";

export type LessonPlanStepId = 1 | 2 | 3;

interface StepDef {
  id: LessonPlanStepId;
  num: string;
  label: string;
  shortLabel: string;
}

const STEPS: StepDef[] = [
  { id: 1, num: "01", label: "Basic Information", shortLabel: "Basic Info" },
  { id: 2, num: "02", label: "Schedule & Availability", shortLabel: "Schedule" },
  { id: 3, num: "03", label: "Review & Generate", shortLabel: "Review" },
];

interface LessonPlanStepperProps {
  currentStep: LessonPlanStepId;
  maxReachedStep: LessonPlanStepId;
  onSelectStep: (step: LessonPlanStepId) => void;
}

export function LessonPlanStepper({
  currentStep,
  maxReachedStep,
  onSelectStep,
}: LessonPlanStepperProps) {
  return (
    <nav
      aria-label="Lesson plan setup progress"
      className="tai-card p-2 p-sm-3"
    >
      <ol
        className="list-unstyled mb-0 align-items-center"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
          gap: "0.45rem",
        }}
      >
        {STEPS.map((step, idx) => {
          const isCurrent = step.id === currentStep;
          const isCompleted = step.id < currentStep || (step.id <= maxReachedStep && !isCurrent);
          const canNavigate = step.id <= maxReachedStep && !isCurrent;

          return (
            <li key={step.id} className="d-flex align-items-center min-w-0">
              <button
                type="button"
                disabled={!canNavigate && !isCurrent}
                aria-current={isCurrent ? "step" : undefined}
                onClick={() => {
                  if (canNavigate) onSelectStep(step.id);
                }}
                className={`btn w-100 d-flex align-items-center justify-content-center justify-content-sm-start gap-1 gap-sm-2 text-start px-1 px-sm-3 py-2 border min-w-0 ${
                  isCurrent
                    ? "btn-primary border-primary"
                    : isCompleted
                      ? "bg-light text-tai-primary border-primary-subtle"
                      : "bg-white text-muted border-light-subtle"
                }`}
                style={{
                  borderRadius: "0.6rem",
                  cursor: canNavigate ? "pointer" : "default",
                  opacity: !isCurrent && !isCompleted ? 0.72 : 1,
                }}
              >
                <span
                  className={`d-inline-flex align-items-center justify-content-center rounded-circle fw-bold flex-shrink-0 ${
                    isCurrent
                      ? "bg-white text-tai-primary"
                      : isCompleted
                        ? "bg-success-subtle text-success-emphasis"
                        : "bg-light text-muted"
                  }`}
                  style={{ width: 22, height: 22, fontSize: "0.7rem" }}
                  aria-hidden="true"
                >
                  {isCompleted && step.id < currentStep ? (
                    <i className="bi bi-check-lg" />
                  ) : (
                    step.num
                  )}
                </span>
                <span className="small fw-semibold text-truncate d-none d-sm-inline">
                  {step.label}
                </span>
                <span
                  className="fw-semibold text-truncate d-sm-none"
                  style={{ fontSize: "0.72rem" }}
                >
                  {step.shortLabel}
                </span>
              </button>

              {idx < STEPS.length - 1 && (
                <i
                  className="bi bi-chevron-right text-muted ms-1 d-none d-md-inline flex-shrink-0 small"
                  aria-hidden="true"
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

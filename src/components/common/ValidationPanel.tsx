"use client";

import { ValidationResult } from "@/lib/contracts/common";

interface ValidationPanelProps {
  title?: string;
  result: ValidationResult;
  extraContent?: React.ReactNode;
}

export function ValidationPanel({
  title = "Deterministic Validation",
  result,
  extraContent,
}: ValidationPanelProps) {
  const errors = result.issues.filter((i) => i.severity === "error");
  const warnings = result.issues.filter((i) => i.severity === "warning");
  const infos = result.issues.filter((i) => i.severity === "info");

  const headerTone =
    errors.length > 0
      ? "bg-danger-subtle text-danger-emphasis border-danger-subtle"
      : warnings.length > 0
        ? "bg-warning-subtle text-warning-emphasis border-warning-subtle"
        : "bg-success-subtle text-success-emphasis border-success-subtle";

  return (
    <div className="tai-card overflow-hidden">
      <div className={`px-3 py-2 border-bottom d-flex align-items-center justify-content-between ${headerTone}`}>
        <span className="fw-semibold small d-flex align-items-center gap-2">
          <i
            className={`bi ${
              errors.length > 0
                ? "bi-x-octagon-fill"
                : warnings.length > 0
                  ? "bi-exclamation-triangle-fill"
                  : "bi-check-circle-fill"
            }`}
            aria-hidden="true"
          />
          {title}
        </span>
        <span className="badge text-bg-light border small">
          {errors.length > 0
            ? `${errors.length} Blocking`
            : warnings.length > 0
              ? `${warnings.length} Warning${warnings.length > 1 ? "s" : ""}`
              : "All Checks Passed"}
        </span>
      </div>

      <div className="p-3">
        {extraContent}

        {result.issues.length === 0 ? (
          <p className="small text-success mb-0">
            <i className="bi bi-shield-check me-1" aria-hidden="true" />
            All structural and arithmetic checks passed. Ready for teacher review and export.
          </p>
        ) : (
          <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
            {errors.map((issue, idx) => (
              <li key={`err-${idx}`} className="small d-flex align-items-start gap-2 text-danger">
                <i className="bi bi-x-circle-fill mt-1 flex-shrink-0" aria-hidden="true" />
                <span>
                  {issue.location && <strong className="me-1">[{issue.location}]</strong>}
                  {issue.message}
                </span>
              </li>
            ))}
            {warnings.map((issue, idx) => (
              <li key={`warn-${idx}`} className="small d-flex align-items-start gap-2 text-warning-emphasis">
                <i className="bi bi-exclamation-triangle-fill mt-1 flex-shrink-0" aria-hidden="true" />
                <span>
                  {issue.location && <strong className="me-1">[{issue.location}]</strong>}
                  {issue.message}
                </span>
              </li>
            ))}
            {infos.map((issue, idx) => (
              <li key={`info-${idx}`} className="small d-flex align-items-start gap-2 text-muted">
                <i className="bi bi-info-circle-fill mt-1 flex-shrink-0" aria-hidden="true" />
                <span>
                  {issue.location && <strong className="me-1">[{issue.location}]</strong>}
                  {issue.message}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

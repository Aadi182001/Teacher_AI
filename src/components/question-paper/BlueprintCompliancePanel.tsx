"use client";

import { DistributionRow, PaperBlueprintReport } from "@/lib/validators/question-paper-validator";
import { AllocationDeviation } from "@/lib/contracts/question-paper";
import { formatNumber } from "@/lib/utils/format";

function StatusDot({ status }: { status: "pass" | "warning" | "fail" }) {
  if (status === "pass") {
    return <i className="bi bi-check-circle-fill text-success flex-shrink-0 mt-1" aria-hidden="true" />;
  }
  if (status === "warning") {
    return <i className="bi bi-exclamation-triangle-fill text-warning-emphasis flex-shrink-0 mt-1" aria-hidden="true" />;
  }
  return <i className="bi bi-x-circle-fill text-danger flex-shrink-0 mt-1" aria-hidden="true" />;
}

function MatchPill({ row }: { row: DistributionRow }) {
  if (row.matchKind === "exact") {
    return <span className="badge text-bg-success-subtle text-success-emphasis ms-1" style={{ fontSize: "0.62rem" }}>Exact</span>;
  }
  if (row.matchKind === "rounding") {
    return (
      <span
        className="badge text-bg-info-subtle text-info-emphasis ms-1"
        style={{ fontSize: "0.62rem" }}
        title={
          !row.isExactIntegerTarget
            ? `Target equals ${row.targetMarksExact}m (not an exact integer mark).`
            : "Within tolerance, not exact 0% deviation."
        }
      >
        {row.isExactIntegerTarget ? "Tolerance" : "Rounding"}
      </span>
    );
  }
  if (row.matchKind === "close") {
    return <span className="badge text-bg-warning-subtle text-warning-emphasis ms-1" style={{ fontSize: "0.62rem" }}>Close</span>;
  }
  if (row.matchKind === "violated") {
    return <span className="badge text-bg-danger-subtle text-danger-emphasis ms-1" style={{ fontSize: "0.62rem" }}>Off Target</span>;
  }
  return null;
}

function DistributionTable({
  heading,
  rows,
}: {
  heading: string;
  rows: DistributionRow[];
}) {
  if (rows.length === 0) return null;
  return (
    <div>
      <div className="fw-semibold small text-tai-primary mb-1">{heading}</div>
      <div className="d-flex flex-column gap-1">
        {rows.map((row) => {
          const barClass =
            row.status === "violated"
              ? "bg-danger"
              : row.status === "close"
                ? "bg-warning"
                : row.matchKind === "exact"
                  ? "bg-success"
                  : row.matchKind === "rounding"
                    ? "bg-info"
                    : "bg-secondary";
          return (
            <div key={row.key} className="small">
              <div className="d-flex justify-content-between gap-2 align-items-center">
                <span className="text-truncate">
                  {row.label}
                  <MatchPill row={row} />
                </span>
                <span className="text-nowrap">
                  <strong>{formatNumber(row.actualMarks)}m</strong> ({row.actualPct}%)
                  {row.targetPct !== null && (
                    <span className="text-muted"> / {row.targetPct}%</span>
                  )}
                </span>
              </div>
              <div className="progress" style={{ height: 5 }}>
                <div
                  className={`progress-bar ${barClass}`}
                  role="progressbar"
                  style={{ width: `${Math.min(100, Math.max(0, row.actualPct))}%` }}
                  aria-valuenow={row.actualPct}
                  aria-valuemin={0}
                  aria-valuemax={100}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function BlueprintCompliancePanel({
  report,
  structuralPassed,
  allocationDeviations,
  allocationRouteGuarantee,
}: {
  report: PaperBlueprintReport;
  structuralPassed?: boolean;
  allocationDeviations?: AllocationDeviation[];
  allocationRouteGuarantee?: string;
}) {
  const passedCount = report.requirementChecks.filter((c) => c.status === "pass").length;
  const deviationCount = allocationDeviations?.length ?? 0;

  return (
    <div className="tai-card overflow-hidden">
      <div
        className={`px-3 py-2 border-bottom d-flex align-items-center justify-content-between ${
          report.isBlueprintCompliant
            ? "bg-success-subtle text-success-emphasis border-success-subtle"
            : "bg-warning-subtle text-warning-emphasis border-warning-subtle"
        }`}
      >
        <span className="fw-semibold small d-flex align-items-center gap-2">
          <i
            className={`bi ${
              report.isBlueprintCompliant ? "bi-clipboard-check-fill" : "bi-clipboard-x-fill"
            }`}
            aria-hidden="true"
          />
          Blueprint Compliance
        </span>
        <span className="badge text-bg-light border small">
          {passedCount}/{report.requirementChecks.length} Met
        </span>
      </div>

      <div className="p-3 d-flex flex-column gap-3">
        {/* 4 separated status layers (M2.2) */}
        <div className="d-flex flex-column gap-1 border-bottom pb-2 small">
          <div className="d-flex justify-content-between align-items-center">
            <span className="text-muted">1. Structural Validity</span>
            <span className={`badge ${structuralPassed === false ? "text-bg-danger" : "text-bg-success"}`}>
              {structuralPassed === false ? "Issues" : "Valid"}
            </span>
          </div>
          <div className="d-flex justify-content-between align-items-center">
            <span className="text-muted">2. Slot Allocation Plan</span>
            <span className={`badge ${deviationCount > 0 ? "text-bg-warning" : "text-bg-success"}`}>
              {deviationCount > 0 ? `${deviationCount} AI Drift` : "Matched"}
            </span>
          </div>
          <div className="d-flex justify-content-between align-items-center">
            <span className="text-muted">3. Blueprint Compliance</span>
            <span className={`badge ${report.isBlueprintCompliant ? "text-bg-success" : "text-bg-danger"}`}>
              {report.isBlueprintCompliant ? "Compliant" : "Not Compliant"}
            </span>
          </div>
          <div className="d-flex justify-content-between align-items-center">
            <span className="text-muted">4. Academic Review</span>
            <span className="badge text-bg-light border text-warning-emphasis">
              Teacher Review Needed
            </span>
          </div>
        </div>

        {deviationCount > 0 && allocationDeviations && (
          <div className="alert alert-warning py-2 px-2 small mb-0">
            <div className="fw-semibold mb-1">AI deviations from fixed slot plan:</div>
            <ul className="mb-0 ps-3">
              {allocationDeviations.slice(0, 6).map((d, i) => (
                <li key={i}>
                  Q{d.questionNumber} <code>{d.field}</code>: expected <strong>{d.expected}</strong>, AI returned <strong>{d.received}</strong>
                </li>
              ))}
            </ul>
          </div>
        )}

        {allocationRouteGuarantee && (
          <div className="small text-muted border-bottom pb-2">
            <strong>Attempt-route note:</strong> {allocationRouteGuarantee}
          </div>
        )}

        <div className="small text-muted border-bottom pb-2">
          Calculated on <strong>effective attemptable marks</strong> ({formatNumber(report.effectiveTotalMarks)} / {formatNumber(report.targetTotalMarks)} marks across {report.attemptableQuestionCount} attemptable items; {report.totalQuestions} printed including choices).
        </div>

        <ul className="list-unstyled mb-0 d-flex flex-column gap-2">
          {report.requirementChecks.map((check) => (
            <li key={check.id} className="small d-flex align-items-start gap-2">
              <StatusDot status={check.status} />
              <div>
                <div className="fw-semibold">{check.label}</div>
                <div className="text-muted">{check.detail}</div>
              </div>
            </li>
          ))}
        </ul>

        <div className="border-top pt-2 d-flex flex-column gap-3">
          <DistributionTable heading="Difficulty (Effective Marks)" rows={report.difficultyBreakdown} />
          <DistributionTable heading="Question Types (Effective Marks)" rows={report.questionTypeBreakdown} />
          {report.competencyBreakdown.some((r) => r.targetPct !== null || r.actualMarks > 0) && (
            <DistributionTable heading="Competency Mix (Effective Marks)" rows={report.competencyBreakdown} />
          )}
        </div>
      </div>
    </div>
  );
}

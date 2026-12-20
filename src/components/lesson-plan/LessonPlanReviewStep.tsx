"use client";

import React, { useState } from "react";
import {
  PLANNING_MODE_LABELS,
  PlanningMode,
  SESSION_KIND_LABELS,
  STUDENT_LEVEL_LABELS,
  StudentLevel,
} from "@/lib/contracts/lesson-plan";
import { ReferenceMaterialMeta } from "@/lib/contracts/question-paper";
import { DeterministicSchedulePlan } from "@/lib/scheduling/lesson-scheduler";

const SESSION_KIND_BADGE: Record<string, string> = {
  instruction: "bg-primary-subtle text-primary border border-primary-subtle",
  revision: "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
  assessment: "bg-danger-subtle text-danger-emphasis border border-danger-subtle",
  practical: "bg-success-subtle text-success-emphasis border border-success-subtle",
};

const MONTH_NAMES = [
  "",
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

interface LessonPlanReviewStepProps {
  board: string;
  academicYear: string;
  classLevel: string;
  subject: string;
  chapterOrTopic: string;
  planningMode: PlanningMode;
  language: "English" | "Marathi";
  studentLevel: StudentLevel;
  periodLengthMinutes: number;
  availablePeriods: number;
  startDate: string;
  endDate: string;
  month: number;
  year: number;
  useMonthCalendar: boolean;
  revisionPeriods: number;
  practicalPeriods: number;
  previewSchedule: DeterministicSchedulePlan;
  classContext: string;
  setClassContext: (v: string) => void;
  referenceNotes: string;
  setReferenceNotes: (v: string) => void;
  referenceFiles: ReferenceMaterialMeta[];
  extractingFile: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
  onUploadReference: (file: File) => Promise<void>;
  aiConfigured: boolean;
  generating: boolean;
  onPrevious: () => void;
  onEditStep: (step: 1 | 2) => void;
  onGenerateAi: () => Promise<void>;
  onCreateBlank: () => void;
}

export function LessonPlanReviewStep({
  board,
  academicYear,
  classLevel,
  subject,
  chapterOrTopic,
  planningMode,
  language,
  studentLevel,
  periodLengthMinutes,
  availablePeriods,
  startDate,
  endDate,
  month,
  year,
  useMonthCalendar,
  revisionPeriods,
  practicalPeriods,
  previewSchedule,
  classContext,
  setClassContext,
  referenceNotes,
  setReferenceNotes,
  referenceFiles,
  extractingFile,
  fileInputRef,
  onUploadReference,
  aiConfigured,
  generating,
  onPrevious,
  onEditStep,
  onGenerateAi,
  onCreateBlank,
}: LessonPlanReviewStepProps) {
  const [extraOpen, setExtraOpen] = useState(
    Boolean(classContext.trim() || referenceNotes.trim() || referenceFiles.length > 0),
  );

  const effectivePeriods = planningMode === "daily" ? 1 : availablePeriods;
  const dateLabel =
    planningMode === "monthly"
      ? useMonthCalendar
        ? `${MONTH_NAMES[month]} ${year}`
        : "Undated sequence"
      : startDate
        ? endDate && planningMode === "weekly"
          ? `${startDate} to ${endDate}`
          : startDate
        : "Not specified";

  return (
    <div className="d-flex flex-column gap-3">
      {/* A & B: Clean Academic + Schedule Summary */}
      <div className="row g-3">
        <div className="col-md-6">
          <div className="tai-card p-3 p-sm-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 fw-bold text-tai-primary mb-0">Academic Summary</h2>
              <button
                type="button"
                className="btn btn-sm btn-link p-0 text-decoration-none"
                onClick={() => onEditStep(1)}
              >
                Edit
              </button>
            </div>
            <dl className="row g-2 small mb-0">
              <dt className="col-5 text-muted fw-normal">Board</dt>
              <dd className="col-7 mb-0 fw-semibold">{board}</dd>
              <dt className="col-5 text-muted fw-normal">Class &amp; Subject</dt>
              <dd className="col-7 mb-0 fw-semibold">
                {classLevel} · {subject}
              </dd>
              <dt className="col-5 text-muted fw-normal">Chapter / Topic</dt>
              <dd className="col-7 mb-0 fw-semibold">{chapterOrTopic || "—"}</dd>
              <dt className="col-5 text-muted fw-normal">Planning Mode</dt>
              <dd className="col-7 mb-0">{PLANNING_MODE_LABELS[planningMode]}</dd>
              <dt className="col-5 text-muted fw-normal">Language</dt>
              <dd className="col-7 mb-0">{language}</dd>
              <dt className="col-5 text-muted fw-normal">Student Level</dt>
              <dd className="col-7 mb-0">{STUDENT_LEVEL_LABELS[studentLevel]}</dd>
              {academicYear && (
                <>
                  <dt className="col-5 text-muted fw-normal">Academic Year</dt>
                  <dd className="col-7 mb-0">{academicYear}</dd>
                </>
              )}
            </dl>
          </div>
        </div>

        <div className="col-md-6">
          <div className="tai-card p-3 p-sm-4 h-100">
            <div className="d-flex justify-content-between align-items-center mb-2">
              <h2 className="h6 fw-bold text-tai-primary mb-0">Schedule Summary</h2>
              <button
                type="button"
                className="btn btn-sm btn-link p-0 text-decoration-none"
                onClick={() => onEditStep(2)}
              >
                Edit
              </button>
            </div>
            <dl className="row g-2 small mb-0">
              <dt className="col-6 text-muted fw-normal">Available Periods</dt>
              <dd className="col-6 mb-0 fw-semibold">{effectivePeriods}</dd>
              <dt className="col-6 text-muted fw-normal">Period Duration</dt>
              <dd className="col-6 mb-0 fw-semibold">{periodLengthMinutes} min</dd>
              <dt className="col-6 text-muted fw-normal">Total Available Time</dt>
              <dd className="col-6 mb-0 fw-semibold">
                {previewSchedule.totalAvailableMinutes} min
              </dd>
              <dt className="col-6 text-muted fw-normal">Scheduled Sessions</dt>
              <dd className="col-6 mb-0 fw-semibold">
                {previewSchedule.totalScheduledPeriods}
              </dd>
              <dt className="col-6 text-muted fw-normal">Dates</dt>
              <dd className="col-6 mb-0">{dateLabel}</dd>
              {planningMode !== "daily" && (
                <>
                  <dt className="col-6 text-muted fw-normal">Revision Sessions</dt>
                  <dd className="col-6 mb-0">{revisionPeriods}</dd>
                  <dt className="col-6 text-muted fw-normal">Practical Sessions</dt>
                  <dd className="col-6 mb-0">{practicalPeriods}</dd>
                </>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* C: Live Schedule Preview */}
      <div className="tai-card p-3 p-sm-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h6 fw-bold text-tai-primary mb-0">
            <i className="bi bi-calendar3 me-2" aria-hidden="true" />
            Schedule Preview
          </h2>
          <div className="d-flex flex-wrap gap-2">
            <span
              className={`badge ${
                previewSchedule.feasible
                  ? "bg-success-subtle text-success-emphasis border border-success-subtle"
                  : "bg-danger-subtle text-danger-emphasis border border-danger-subtle"
              }`}
            >
              {previewSchedule.feasible ? "Ready" : "Schedule Conflict"}
            </span>
            <span className="badge bg-light border text-dark">
              {previewSchedule.totalScheduledPeriods} session
              {previewSchedule.totalScheduledPeriods === 1 ? "" : "s"} ·{" "}
              {previewSchedule.totalScheduledMinutes} min
            </span>
          </div>
        </div>

        {previewSchedule.conflicts.length > 0 && (
          <div className="alert alert-danger py-2 px-3 small mb-3" role="alert">
            <div className="fw-semibold mb-1">
              <i className="bi bi-exclamation-octagon-fill me-2" aria-hidden="true" />
              Cannot generate this schedule yet:
            </div>
            <ul className="mb-0 ps-3">
              {previewSchedule.conflicts.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </div>
        )}

        {previewSchedule.warnings.length > 0 && (
          <div className="alert alert-warning py-2 px-3 small mb-3">
            {previewSchedule.warnings.map((w, i) => (
              <div key={i}>
                <i className="bi bi-exclamation-triangle me-1" aria-hidden="true" />
                {w}
              </div>
            ))}
          </div>
        )}

        {previewSchedule.sessions.length > 0 ? (
          <div className="table-responsive" style={{ maxHeight: 280, overflowY: "auto" }}>
            <table className="table table-sm align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 42 }}>#</th>
                  <th style={{ width: 150 }}>Date / Day</th>
                  <th>Topic</th>
                  <th style={{ width: 130 }}>Type</th>
                  <th style={{ width: 85 }} className="text-end">
                    Duration
                  </th>
                </tr>
              </thead>
              <tbody>
                {previewSchedule.sessions.map((s) => (
                  <tr key={s.sequence}>
                    <td className="text-muted">{s.sequence}</td>
                    <td>
                      <div className="fw-semibold">{s.scheduledDate || s.dayLabel}</div>
                      {s.scheduledDate && (
                        <div className="text-muted" style={{ fontSize: "0.72rem" }}>
                          {s.dayLabel}
                        </div>
                      )}
                    </td>
                    <td>{s.topic}</td>
                    <td>
                      <span
                        className={`badge ${
                          SESSION_KIND_BADGE[s.sessionKind] ?? "bg-light text-dark"
                        }`}
                      >
                        {SESSION_KIND_LABELS[s.sessionKind]}
                      </span>
                    </td>
                    <td className="text-end text-nowrap">{s.durationMinutes} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-muted small">
            No sessions can fit with the current schedule settings. Go back to adjust dates
            or weekdays.
          </div>
        )}

        {previewSchedule.pendingTopics.length > 0 && (
          <div className="small text-warning-emphasis mt-2">
            <strong>Topics not yet covered:</strong>{" "}
            {previewSchedule.pendingTopics.join(", ")}
          </div>
        )}
      </div>

      {/* D: Collapsible Additional Teaching Information (Optional) */}
      <div className="tai-card overflow-hidden">
        <button
          type="button"
          aria-expanded={extraOpen}
          aria-controls="lp-extra-teaching-info"
          onClick={() => setExtraOpen((prev) => !prev)}
          className="btn w-100 d-flex align-items-center justify-content-between px-3 px-sm-4 py-3 text-start border-0"
        >
          <span className="small fw-semibold text-tai-primary d-flex align-items-center gap-2">
            <i className="bi bi-paperclip" aria-hidden="true" />
            Additional Teaching Information (Optional)
            {referenceFiles.length > 0 && (
              <span className="badge rounded-pill bg-primary-subtle text-primary border border-primary-subtle">
                {referenceFiles.length} file{referenceFiles.length > 1 ? "s" : ""}
              </span>
            )}
          </span>
          <i
            className={`bi ${extraOpen ? "bi-chevron-up" : "bi-chevron-down"} text-muted small`}
            aria-hidden="true"
          />
        </button>

        {extraOpen && (
          <div
            id="lp-extra-teaching-info"
            className="px-3 px-sm-4 pb-3 pb-sm-4 pt-2 border-top d-flex flex-column gap-3"
          >
            <div>
              <label className="form-label small fw-semibold" htmlFor="lp-ctx">
                Classroom Context
              </label>
              <textarea
                id="lp-ctx"
                rows={2}
                className="form-control form-control-sm"
                placeholder="e.g., Mixed-ability class, limited lab equipment…"
                value={classContext}
                onChange={(e) => setClassContext(e.target.value)}
              />
            </div>

            <div>
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
                <label className="form-label small fw-semibold mb-0" htmlFor="lp-refs">
                  Reference Notes or Chapter Material
                </label>
                <div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt"
                    className="d-none"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void onUploadReference(f);
                    }}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    disabled={extractingFile}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {extractingFile ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
                        Reading file…
                      </>
                    ) : (
                      <>
                        <i className="bi bi-upload me-1" aria-hidden="true" />
                        Upload PDF / DOCX / TXT
                      </>
                    )}
                  </button>
                </div>
              </div>

              {referenceFiles.length > 0 && (
                <div className="d-flex flex-wrap gap-1 mb-2">
                  {referenceFiles.map((rf) => (
                    <span key={rf.id} className="badge bg-light border text-dark small">
                      <i className="bi bi-file-earmark-text me-1" aria-hidden="true" />
                      {rf.fileName} ({rf.charCount} chars{rf.truncated ? ", truncated" : ""})
                    </span>
                  ))}
                </div>
              )}

              <textarea
                id="lp-refs"
                rows={3}
                className="form-control form-control-sm"
                placeholder="Paste chapter notes or upload a PDF, DOCX, or TXT file…"
                value={referenceNotes}
                onChange={(e) => setReferenceNotes(e.target.value)}
              />
            </div>
          </div>
        )}
      </div>

      {/* E: Final Actions & Stage Navigation */}
      <div className="tai-card p-3 p-sm-4 d-flex flex-column gap-3">
        {!aiConfigured && (
          <div className="alert alert-light border small py-2 px-3 mb-0">
            <i className="bi bi-info-circle text-tai-primary me-2" aria-hidden="true" />
            Automatic drafting is currently unavailable. You can still click{" "}
            <strong>Create Blank Lesson Plan</strong> to fill it in manually.
          </div>
        )}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2">
          <button
            type="button"
            className="btn btn-outline-secondary"
            disabled={generating}
            onClick={onPrevious}
          >
            <i className="bi bi-arrow-left me-1" aria-hidden="true" />
            Previous
          </button>

          <div className="d-flex flex-wrap gap-2">
            <button
              type="button"
              className="btn btn-outline-primary"
              disabled={generating || !previewSchedule.feasible}
              onClick={onCreateBlank}
            >
              <i className="bi bi-pencil-square me-1" aria-hidden="true" />
              Create Blank Lesson Plan
            </button>
            <button
              type="button"
              className="btn btn-primary d-inline-flex align-items-center gap-2"
              disabled={generating || !previewSchedule.feasible}
              onClick={() => void onGenerateAi()}
            >
              {generating ? (
                <>
                  <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                  Creating Plan…
                </>
              ) : (
                <>
                  <i className="bi bi-stars" aria-hidden="true" />
                  Generate Lesson Plan with AI
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

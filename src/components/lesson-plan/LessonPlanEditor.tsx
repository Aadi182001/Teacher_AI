"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LessonPlanDocument,
  LessonUnit,
  PLANNING_MODE_LABELS,
  SESSION_KIND_LABELS,
  STUDENT_LEVEL_LABELS,
  SessionKind,
  TEACHING_METHOD_LABELS,
  TeachingMethod,
} from "@/lib/contracts/lesson-plan";
import { validateLessonPlan } from "@/lib/validators/lesson-plan-validator";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { ExportActions } from "@/components/common/ExportActions";
import { OriginBadge, ProviderBadge, StatusBadge } from "@/components/common/StatusBadges";
import { ValidationPanel } from "@/components/common/ValidationPanel";
import { createId } from "@/lib/utils/id";

function splitLines(value: string): string[] {
  return value.split("\n");
}

const SESSION_KIND_BADGE: Record<string, string> = {
  instruction: "bg-primary-subtle text-primary border border-primary-subtle",
  revision: "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
  assessment: "bg-danger-subtle text-danger-emphasis border border-danger-subtle",
  practical: "bg-success-subtle text-success-emphasis border border-success-subtle",
};

function StatusChip({ label, ok }: { label: string; ok: boolean }) {
  return (
    <div className="d-flex justify-content-between align-items-center small">
      <span className="text-muted">{label}</span>
      <span
        className={`badge ${
          ok
            ? "bg-success-subtle text-success-emphasis border border-success-subtle"
            : "bg-warning-subtle text-warning-emphasis border border-warning-subtle"
        }`}
      >
        {ok ? "Valid" : "Needs Attention"}
      </span>
    </div>
  );
}

export function LessonPlanEditor({ plan }: { plan: LessonPlanDocument }) {
  const router = useRouter();
  const { upsertResource, duplicateResource, deleteResource } = useSessionWorkspace();
  const [selectedLessonId, setSelectedLessonId] = useState<string>(plan.lessons[0]?.id ?? "");
  const [regenBusy, setRegenBusy] = useState<string | null>(null);
  const [regenGuidance, setRegenGuidance] = useState("");
  const [regenError, setRegenError] = useState<string | null>(null);

  const validation = useMemo(() => validateLessonPlan(plan), [plan]);

  const updatePlan = (next: LessonPlanDocument) => {
    upsertResource({ ...next, updatedAt: new Date().toISOString() });
  };

  const resequence = (lessons: LessonUnit[]): LessonUnit[] =>
    lessons.map((l, idx) => ({ ...l, sequence: idx + 1 }));

  const updateLesson = (lessonId: string, patch: Partial<LessonUnit>) => {
    updatePlan({
      ...plan,
      lessons: plan.lessons.map((l) => (l.id === lessonId ? { ...l, ...patch } : l)),
    });
  };

  const toggleLessonMethod = (lesson: LessonUnit, method: TeachingMethod) => {
    const current = lesson.methodology ?? [];
    const next = current.includes(method)
      ? current.filter((m) => m !== method)
      : [...current, method];
    updateLesson(lesson.id, { methodology: next });
  };

  const addLesson = () => {
    const seq = plan.lessons.length + 1;
    const dur = plan.periodLengthMinutes;
    const nextLesson: LessonUnit = {
      id: createId("les"),
      sequence: seq,
      dayLabel: `Period ${seq}`,
      sessionKind: "instruction",
      topic: plan.chapterOrTopic,
      title: `${plan.chapterOrTopic} — Part ${seq}`,
      durationMinutes: dur,
      methodology: plan.teachingMethods ?? [],
      objectives: [""],
      expectedOutcomes: [""],
      priorKnowledge: [""],
      keyConcepts: [""],
      explanation: "",
      teachingSteps: [""],
      teacherActivities: [],
      studentActivities: [],
      classroomInteraction: "",
      activities: [
        { id: createId("act"), phase: "Opening", description: "", minutes: 5 },
        { id: createId("act"), phase: "Main Activity", description: "", minutes: Math.max(dur - 10, 5) },
        { id: createId("act"), phase: "Wrap-up", description: "", minutes: 5 },
      ],
      resources: [],
      classroomQuestions: [],
      checksForUnderstanding: [],
      formativeAssessment: "",
      homework: "",
      supportAdaptation: "",
      challengeAdaptation: "",
      revisionPoints: [],
      shortPeriodAlternative: "",
      longPeriodAlternative: "",
    };
    updatePlan({ ...plan, lessons: [...plan.lessons, nextLesson] });
    setSelectedLessonId(nextLesson.id);
  };

  const deleteLesson = (lessonId: string) => {
    const next = resequence(plan.lessons.filter((l) => l.id !== lessonId));
    updatePlan({ ...plan, lessons: next });
    if (selectedLessonId === lessonId) {
      setSelectedLessonId(next[0]?.id ?? "");
    }
  };

  const moveLesson = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= plan.lessons.length) return;
    const next = [...plan.lessons];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    updatePlan({ ...plan, lessons: resequence(next) });
  };

  const handleRegenerate = async (sessionIds: string[], label: string) => {
    setRegenError(null);
    setRegenBusy(label);
    try {
      const res = await fetch("/api/lesson-plans/regenerate-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          sessionIds,
          teacherGuidance: regenGuidance.trim() || undefined,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setRegenError(body?.error?.message || `Regeneration failed (HTTP ${res.status}).`);
        return;
      }
      if (body?.resource) {
        updatePlan(body.resource);
      }
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Network error while regenerating session.");
    } finally {
      setRegenBusy(null);
    }
  };

  const selectedLesson =
    plan.lessons.find((l) => l.id === selectedLessonId) ?? plan.lessons[0];

  const exportBlockReason = !validation.isValid
    ? "Resolve blocking duration or schedule errors before exporting."
    : undefined;

  return (
    <div className="d-flex flex-column gap-3">
      {/* Header bar */}
      <div className="tai-card p-3">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
          <div className="min-w-0 flex-grow-1">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Link href="/lesson-plans" className="small text-decoration-none text-muted">
                <i className="bi bi-arrow-left me-1" />
                Lesson Plans
              </Link>
              <StatusBadge status={plan.status} />
              <OriginBadge origin={plan.origin} />
              <ProviderBadge meta={plan.generationMeta} />
              <span className="badge text-bg-light border text-secondary">
                {PLANNING_MODE_LABELS[plan.planningMode]}
              </span>
              {plan.studentLevel && (
                <span className="badge text-bg-light border text-secondary">
                  {STUDENT_LEVEL_LABELS[plan.studentLevel]}
                </span>
              )}
            </div>
            <input
              type="text"
              className="form-control form-control-lg fw-bold border-0 px-0 py-0 bg-transparent text-tai-primary"
              value={plan.title}
              aria-label="Lesson plan title"
              onChange={(e) => updatePlan({ ...plan, title: e.target.value })}
            />
            <div className="small text-muted mt-1">
              {plan.board} · {plan.classLevel} · {plan.subject} · {plan.chapterOrTopic} ·{" "}
              {plan.availablePeriods} periods × {plan.periodLengthMinutes} min
              {plan.academicYear ? ` · AY ${plan.academicYear}` : ""}
              {plan.teacherName ? ` · Prepared by ${plan.teacherName}` : ""}
            </div>
          </div>

          <div className="d-flex flex-column align-items-lg-end gap-2 no-print">
            <ExportActions resource={plan} disabledReason={exportBlockReason} />
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className="btn btn-sm btn-outline-primary"
                onClick={addLesson}
              >
                <i className="bi bi-plus-lg me-1" />
                Add Session
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                disabled={regenBusy !== null || plan.lessons.length === 0}
                onClick={() =>
                  void handleRegenerate(
                    plan.lessons.map((l) => l.id),
                    "all",
                  )
                }
              >
                {regenBusy === "all" ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-1" />
                    Regenerating…
                  </>
                ) : (
                  <>
                    <i className="bi bi-arrow-repeat me-1" />
                    Regen All
                  </>
                )}
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  plan.status === "reviewed" ? "btn-outline-warning" : "btn-outline-success"
                }`}
                disabled={plan.status !== "reviewed" && !validation.isValid}
                onClick={() =>
                  updatePlan({
                    ...plan,
                    status: plan.status === "reviewed" ? "draft" : "reviewed",
                  })
                }
              >
                <i className={`bi ${plan.status === "reviewed" ? "bi-arrow-counterclockwise" : "bi-check2-circle"} me-1`} />
                {plan.status === "reviewed" ? "Back to Draft" : "Mark Reviewed"}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                title="Duplicate plan"
                onClick={() => {
                  const copy = duplicateResource(plan.id);
                  if (copy) router.push(`/lesson-plans/${copy.id}`);
                }}
              >
                <i className="bi bi-copy" />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                title="Delete from session"
                onClick={() => {
                  deleteResource(plan.id);
                  router.push("/lesson-plans");
                }}
              >
                <i className="bi bi-trash" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {regenError && (
        <div className="alert alert-danger small mb-0" role="alert">
          <i className="bi bi-x-octagon-fill me-2" />
          {regenError}
        </div>
      )}

      {/* Overview summary + schedule table */}
      <div className="tai-card p-3">
        <div className="row g-3 align-items-center mb-2">
          <div className="col-md-8">
            <label className="form-label small fw-bold mb-1">Plan Overview / Summary</label>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Brief overview of learning progression…"
              value={plan.summary}
              onChange={(e) => updatePlan({ ...plan, summary: e.target.value })}
            />
          </div>
          <div className="col-md-4">
            <div className="d-flex flex-wrap gap-2 justify-content-md-end pt-md-3">
              {typeof plan.estimatedCompletionPct === "number" && (
                <span className="badge bg-light border text-dark">
                  Est. Completion: {plan.estimatedCompletionPct}%
                </span>
              )}
              {plan.pendingTopics && plan.pendingTopics.length > 0 && (
                <span
                  className="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle"
                  title={plan.pendingTopics.join(", ")}
                >
                  {plan.pendingTopics.length} Pending Topic{plan.pendingTopics.length > 1 ? "s" : ""}
                </span>
              )}
            </div>
          </div>
        </div>

        {plan.pendingTopics && plan.pendingTopics.length > 0 && (
          <div className="alert alert-warning py-2 px-3 small mb-2">
            <strong>Pending Topics (outside scheduled slots):</strong>{" "}
            {plan.pendingTopics.join(", ")}
          </div>
        )}

        <div className="table-responsive">
          <table className="table table-sm table-hover align-middle mb-0 small">
            <thead className="table-light">
              <tr>
                <th>#</th>
                <th>Day / Period</th>
                <th>Type</th>
                <th>Title</th>
                <th>Date</th>
                <th>Duration</th>
                <th className="text-end no-print">Order</th>
              </tr>
            </thead>
            <tbody>
              {plan.lessons.map((l, idx) => (
                <tr
                  key={l.id}
                  className={selectedLesson?.id === l.id ? "table-primary" : ""}
                  style={{ cursor: "pointer" }}
                  onClick={() => setSelectedLessonId(l.id)}
                >
                  <td>{l.sequence}</td>
                  <td>{l.dayLabel}</td>
                  <td>
                    <span className={`badge ${SESSION_KIND_BADGE[l.sessionKind ?? "instruction"] ?? "bg-light text-dark"}`}>
                      {SESSION_KIND_LABELS[l.sessionKind ?? "instruction"]}
                    </span>
                  </td>
                  <td className="fw-semibold">{l.title}</td>
                  <td className="text-muted">{l.scheduledDate || "—"}</td>
                  <td>{l.durationMinutes} min</td>
                  <td className="text-end no-print" onClick={(e) => e.stopPropagation()}>
                    <div className="btn-group btn-group-sm">
                      <button
                        type="button"
                        className="btn btn-outline-secondary py-0"
                        disabled={idx === 0}
                        onClick={() => moveLesson(idx, -1)}
                      >
                        <i className="bi bi-arrow-up" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-secondary py-0"
                        disabled={idx === plan.lessons.length - 1}
                        onClick={() => moveLesson(idx, 1)}
                      >
                        <i className="bi bi-arrow-down" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-outline-danger py-0"
                        onClick={() => deleteLesson(l.id)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="row g-3 align-items-start">
        <div className="col-lg-4 order-lg-2">
          <div className="tai-sticky-panel d-flex flex-column gap-3">
            {/* 5-Layer Status Card */}
            <div className="tai-card p-3 d-flex flex-column gap-2">
              <h3 className="h6 fw-bold mb-1">5-Layer Quality Check</h3>
              <StatusChip label="1. Schedule Validity" ok={Boolean(validation.summary.scheduleValid)} />
              <StatusChip label="2. Duration Validity" ok={Boolean(validation.summary.durationValid)} />
              <StatusChip label="3. Topic Coverage" ok={Boolean(validation.summary.topicCoverageValid)} />
              <StatusChip label="4. Pedagogical Completeness" ok={Boolean(validation.summary.pedagogicalComplete)} />
              <div className="d-flex justify-content-between align-items-center small pt-1 border-top">
                <span className="text-muted">5. Academic Review</span>
                <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">
                  {plan.status === "reviewed" ? "Teacher Reviewed" : "Teacher Review Needed"}
                </span>
              </div>
            </div>

            <ValidationPanel
              title="Duration & Completeness Details"
              result={validation}
              extraContent={
                <div className="small border-bottom pb-2 mb-2 d-flex flex-column gap-1">
                  <div className="d-flex justify-content-between">
                    <span>Planned / Available Time</span>
                    <strong
                      className={
                        Number(validation.summary.totalPlannedMinutes) <=
                        Number(validation.summary.totalAvailableMinutes)
                          ? "text-success"
                          : "text-danger"
                      }
                    >
                      {String(validation.summary.totalPlannedMinutes)} /{" "}
                      {String(validation.summary.totalAvailableMinutes)} min
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between text-muted">
                    <span>Sessions / Available Periods</span>
                    <span>
                      {String(validation.summary.lessonCount)} /{" "}
                      {String(validation.summary.availablePeriods)}
                    </span>
                  </div>
                </div>
              }
            />
          </div>
        </div>

        <div className="col-lg-8 order-lg-1">
          {selectedLesson ? (
            <div className="tai-card p-3 p-md-4 d-flex flex-column gap-3">
              <div className="tai-section-header d-flex flex-wrap justify-content-between align-items-center gap-2">
                <div className="d-flex flex-wrap align-items-center gap-2">
                  <span className="fw-bold text-tai-primary">
                    Lesson {selectedLesson.sequence}: {selectedLesson.title}
                  </span>
                  <span className={`badge ${SESSION_KIND_BADGE[selectedLesson.sessionKind ?? "instruction"] ?? "bg-light text-dark"}`}>
                    {SESSION_KIND_LABELS[selectedLesson.sessionKind ?? "instruction"]}
                  </span>
                </div>
                <div className="d-flex align-items-center gap-2 no-print">
                  <span className="badge bg-tai-primary text-white">
                    {selectedLesson.durationMinutes} min
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary py-0"
                    disabled={regenBusy !== null}
                    onClick={() => void handleRegenerate([selectedLesson.id], selectedLesson.id)}
                  >
                    {regenBusy === selectedLesson.id ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" />
                        Regenerating…
                      </>
                    ) : (
                      <>
                        <i className="bi bi-stars me-1" />
                        Regen Session
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="row g-2 no-print">
                <div className="col-12">
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    placeholder="Optional guidance for regenerating this session (e.g., add a pair-work activity, simplify language)…"
                    value={regenGuidance}
                    onChange={(e) => setRegenGuidance(e.target.value)}
                  />
                </div>
              </div>

              <div className="row g-2">
                <div className="col-md-3">
                  <label className="form-label small fw-semibold mb-1">Day / Period</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={selectedLesson.dayLabel}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, { dayLabel: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-semibold mb-1">Lesson Title</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={selectedLesson.title}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, { title: e.target.value })
                    }
                  />
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small fw-semibold mb-1">Date</label>
                  <input
                    type="date"
                    className="form-control form-control-sm"
                    value={selectedLesson.scheduledDate ?? ""}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        scheduledDate: e.target.value || undefined,
                      })
                    }
                  />
                </div>
                <div className="col-6 col-md-2">
                  <label className="form-label small fw-semibold mb-1">Minutes</label>
                  <input
                    type="number"
                    min={5}
                    max={360}
                    className="form-control form-control-sm"
                    value={selectedLesson.durationMinutes}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        durationMinutes: Math.max(5, Number(e.target.value) || 5),
                      })
                    }
                  />
                </div>
                <div className="col-md-7">
                  <label className="form-label small fw-semibold mb-1">Assigned Topic</label>
                  <input
                    type="text"
                    className="form-control form-control-sm"
                    value={selectedLesson.topic ?? ""}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, { topic: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-semibold mb-1">Session Type</label>
                  <select
                    className="form-select form-select-sm"
                    value={selectedLesson.sessionKind ?? "instruction"}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        sessionKind: e.target.value as SessionKind,
                      })
                    }
                  >
                    {Object.entries(SESSION_KIND_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <span className="form-label small fw-semibold d-block mb-1">Teaching Methods</span>
                <div className="d-flex flex-wrap gap-1">
                  {(Object.entries(TEACHING_METHOD_LABELS) as Array<[TeachingMethod, string]>).map(
                    ([m, label]) => {
                      const active = (selectedLesson.methodology ?? []).includes(m);
                      return (
                        <button
                          key={m}
                          type="button"
                          className={`btn btn-sm py-0 ${active ? "btn-primary" : "btn-outline-secondary"}`}
                          onClick={() => toggleLessonMethod(selectedLesson, m)}
                        >
                          {label}
                        </button>
                      );
                    },
                  )}
                </div>
              </div>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Learning Objectives (one per line)
                  </label>
                  <textarea
                    rows={3}
                    className="form-control form-control-sm"
                    value={selectedLesson.objectives.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        objectives: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Expected Learning Outcomes (one per line)
                  </label>
                  <textarea
                    rows={3}
                    className="form-control form-control-sm"
                    value={selectedLesson.expectedOutcomes.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        expectedOutcomes: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Prior Knowledge (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.priorKnowledge.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        priorKnowledge: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Key Concepts (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.keyConcepts.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        keyConcepts: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Concept Explanation
                  </label>
                  <textarea
                    rows={3}
                    className="form-control form-control-sm"
                    placeholder="Concise explanation notes for classroom delivery…"
                    value={selectedLesson.explanation ?? ""}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, { explanation: e.target.value })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Teaching Steps (one per line)
                  </label>
                  <textarea
                    rows={3}
                    className="form-control form-control-sm"
                    value={selectedLesson.teachingSteps.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        teachingSteps: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Teacher Activities (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={(selectedLesson.teacherActivities ?? []).join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        teacherActivities: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Student Activities (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={(selectedLesson.studentActivities ?? []).join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        studentActivities: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Classroom Interaction
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    placeholder="How teacher and students interact during this period…"
                    value={selectedLesson.classroomInteraction ?? ""}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, { classroomInteraction: e.target.value })
                    }
                  />
                </div>
              </div>

              {/* Timed activities */}
              <div>
                <div className="d-flex justify-content-between align-items-center mb-1">
                  <span className="small fw-semibold">
                    Activities & Time Allocation (
                    {selectedLesson.activities.reduce((s, a) => s + a.minutes, 0)} /{" "}
                    {selectedLesson.durationMinutes} min)
                  </span>
                  <button
                    type="button"
                    className="btn btn-sm btn-link p-0 text-decoration-none no-print"
                    onClick={() =>
                      updateLesson(selectedLesson.id, {
                        activities: [
                          ...selectedLesson.activities,
                          { id: createId("act"), phase: "Activity", description: "", minutes: 5 },
                        ],
                      })
                    }
                  >
                    + Add activity
                  </button>
                </div>
                <div className="d-flex flex-column gap-2">
                  {selectedLesson.activities.map((act, aIdx) => (
                    <div key={act.id} className="row g-2 align-items-center">
                      <div className="col-md-3">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Phase"
                          value={act.phase}
                          onChange={(e) => {
                            const next = [...selectedLesson.activities];
                            next[aIdx] = { ...act, phase: e.target.value };
                            updateLesson(selectedLesson.id, { activities: next });
                          }}
                        />
                      </div>
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Activity description…"
                          value={act.description}
                          onChange={(e) => {
                            const next = [...selectedLesson.activities];
                            next[aIdx] = { ...act, description: e.target.value };
                            updateLesson(selectedLesson.id, { activities: next });
                          }}
                        />
                      </div>
                      <div className="col-8 col-md-2">
                        <div className="input-group input-group-sm">
                          <input
                            type="number"
                            min={0}
                            className="form-control"
                            value={act.minutes}
                            onChange={(e) => {
                              const next = [...selectedLesson.activities];
                              next[aIdx] = { ...act, minutes: Number(e.target.value) || 0 };
                              updateLesson(selectedLesson.id, { activities: next });
                            }}
                          />
                          <span className="input-group-text">m</span>
                        </div>
                      </div>
                      <div className="col-4 col-md-1 text-end no-print">
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          onClick={() =>
                            updateLesson(selectedLesson.id, {
                              activities: selectedLesson.activities.filter((a) => a.id !== act.id),
                            })
                          }
                        >
                          <i className="bi bi-x" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="row g-3">
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Teaching Aids & Resources (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.resources.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        resources: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Classroom Questions (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.classroomQuestions.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        classroomQuestions: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Checks for Understanding (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.checksForUnderstanding.join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        checksForUnderstanding: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">Formative Assessment</label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.formativeAssessment}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        formativeAssessment: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">Homework / Follow-up</label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.homework}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, { homework: e.target.value })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Support Adaptation (students needing help)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.supportAdaptation}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        supportAdaptation: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Challenge Adaptation (advanced learners)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={selectedLesson.challengeAdaptation}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        challengeAdaptation: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-12">
                  <label className="form-label small fw-semibold mb-1">
                    Revision Points (one per line)
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    value={(selectedLesson.revisionPoints ?? []).join("\n")}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        revisionPoints: splitLines(e.target.value),
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Shorter Period Alternative
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    placeholder="How to trim if the period runs shorter…"
                    value={selectedLesson.shortPeriodAlternative ?? ""}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        shortPeriodAlternative: e.target.value,
                      })
                    }
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-semibold mb-1">
                    Longer Period Alternative
                  </label>
                  <textarea
                    rows={2}
                    className="form-control form-control-sm"
                    placeholder="Extension activity if extra time is available…"
                    value={selectedLesson.longPeriodAlternative ?? ""}
                    onChange={(e) =>
                      updateLesson(selectedLesson.id, {
                        longPeriodAlternative: e.target.value,
                      })
                    }
                  />
                </div>
              </div>
            </div>
          ) : (
            <div className="tai-card p-4 text-center text-muted small">
              Click “Add Session” to begin building your schedule.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

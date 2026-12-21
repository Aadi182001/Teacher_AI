"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AnswerKeyDocument,
  AnswerKeyItem,
  RegenerateScope,
} from "@/lib/contracts/answer-key";
import {
  COMPETENCY_LABELS,
  QUESTION_TYPE_LABELS,
} from "@/lib/contracts/question-paper";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { ExportActions } from "@/components/common/ExportActions";
import { OriginBadge, ProviderBadge, StatusBadge } from "@/components/common/StatusBadges";
import { ValidationPanel } from "@/components/common/ValidationPanel";
import { createId } from "@/lib/utils/id";
import { formatNumber } from "@/lib/utils/format";

export function AnswerKeyEditor({ answerKey }: { answerKey: AnswerKeyDocument }) {
  const router = useRouter();
  const { getQuestionPaper, upsertResource, duplicateResource, deleteResource } =
    useSessionWorkspace();

  const sourcePaper = getQuestionPaper(answerKey.sourcePaperId);
  const validation = useMemo(
    () => validateAnswerKey(answerKey, sourcePaper),
    [answerKey, sourcePaper],
  );

  const [regenBusyKey, setRegenBusyKey] = useState<string | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [guidanceByItem, setGuidanceByItem] = useState<Record<string, string>>({});

  const groupedSections = useMemo(() => {
    const order: string[] = [];
    const map = new Map<string, AnswerKeyItem[]>();
    for (const item of answerKey.items) {
      if (!map.has(item.sectionLabel)) {
        order.push(item.sectionLabel);
        map.set(item.sectionLabel, []);
      }
      map.get(item.sectionLabel)!.push(item);
    }
    return order.map((label) => ({ label, items: map.get(label)! }));
  }, [answerKey.items]);

  const updateKey = (next: AnswerKeyDocument) => {
    upsertResource({ ...next, updatedAt: new Date().toISOString() });
  };

  const updateItem = (itemId: string, patch: Partial<AnswerKeyItem>) => {
    updateKey({
      ...answerKey,
      items: answerKey.items.map((item) => (item.id === itemId ? { ...item, ...patch } : item)),
    });
  };

  const addMarkingPoint = (item: AnswerKeyItem) => {
    updateItem(item.id, {
      markingPoints: [...item.markingPoints, { id: createId("mp"), point: "", marks: 0 }],
    });
  };

  const removeMarkingPoint = (item: AnswerKeyItem, mpId: string) => {
    updateItem(item.id, {
      markingPoints: item.markingPoints.filter((m) => m.id !== mpId),
    });
  };

  const handleRegenerateItem = async (itemId: string, scope: RegenerateScope) => {
    setRegenError(null);
    setRegenBusyKey(`${itemId}:${scope}`);
    try {
      const res = await fetch("/api/answer-keys/regenerate-item", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerKey,
          itemId,
          scope,
          teacherGuidance: guidanceByItem[itemId] || undefined,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setRegenError(
          `${body?.error?.message || `Regeneration failed (HTTP ${res.status}).`}${
            body?.error?.hint ? ` ${body.error.hint}` : ""
          }`,
        );
        return;
      }
      upsertResource(body.resource);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Network error while regenerating answer.");
    } finally {
      setRegenBusyKey(null);
    }
  };

  const handleRegenerateSection = async (sectionLabel: string) => {
    setRegenError(null);
    setRegenBusyKey(`sec:${sectionLabel}`);
    try {
      const res = await fetch("/api/answer-keys/regenerate-section", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          answerKey,
          sectionLabel,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setRegenError(
          `${body?.error?.message || `Section regeneration failed (HTTP ${res.status}).`}${
            body?.error?.hint ? ` ${body.error.hint}` : ""
          }`,
        );
        return;
      }
      upsertResource(body.resource);
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Network error while regenerating section.");
    } finally {
      setRegenBusyKey(null);
    }
  };

  const exportBlockReason = !validation.isValid
    ? "Resolve blocking alignment, negative-mark, or rubric-sum errors before exporting."
    : undefined;

  return (
    <div className="d-flex flex-column gap-3">
      <div className="tai-card p-3">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
          <div className="min-w-0 flex-grow-1">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Link href="/answer-keys" className="small text-decoration-none text-muted">
                <i className="bi bi-arrow-left me-1" />
                Answer Keys
              </Link>
              <StatusBadge status={answerKey.status} />
              <OriginBadge origin={answerKey.origin} />
              <ProviderBadge meta={answerKey.generationMeta} />
            </div>
            <input
              type="text"
              className="form-control form-control-lg fw-bold border-0 px-0 py-0 bg-transparent text-tai-primary"
              value={answerKey.title}
              aria-label="Answer key title"
              onChange={(e) => updateKey({ ...answerKey, title: e.target.value })}
            />
            <div className="small text-muted mt-1">
              Source Paper:{" "}
              {sourcePaper ? (
                <Link href={`/question-papers/${sourcePaper.id}`} className="text-decoration-none">
                  {answerKey.sourcePaperTitle}
                </Link>
              ) : (
                <span>{answerKey.sourcePaperTitle} (not in current session)</span>
              )}{" "}
              · {answerKey.board} · {answerKey.classLevel} · {answerKey.subject} ·{" "}
              {formatNumber(answerKey.totalMarks)} Marks
              {answerKey.teacherName ? ` · Prepared by ${answerKey.teacherName}` : ""}
            </div>
          </div>

          <div className="d-flex flex-column align-items-lg-end gap-2 no-print">
            <ExportActions resource={answerKey} disabledReason={exportBlockReason} />
            <div className="d-flex flex-wrap gap-2">
              <button
                type="button"
                className={`btn btn-sm ${
                  answerKey.status === "reviewed" ? "btn-outline-warning" : "btn-outline-success"
                }`}
                disabled={answerKey.status !== "reviewed" && !validation.isValid}
                onClick={() =>
                  updateKey({
                    ...answerKey,
                    status: answerKey.status === "reviewed" ? "draft" : "reviewed",
                  })
                }
              >
                <i className={`bi ${answerKey.status === "reviewed" ? "bi-arrow-counterclockwise" : "bi-check2-circle"} me-1`} />
                {answerKey.status === "reviewed" ? "Back to Draft" : "Mark Reviewed"}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                title="Duplicate answer key"
                onClick={() => {
                  const copy = duplicateResource(answerKey.id);
                  if (copy) router.push(`/answer-keys/${copy.id}`);
                }}
              >
                <i className="bi bi-copy" />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                title="Delete from session"
                onClick={() => {
                  deleteResource(answerKey.id);
                  router.push("/answer-keys");
                }}
              >
                <i className="bi bi-trash" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {regenError && (
        <div className="alert alert-danger small py-2 px-3 mb-0" role="alert">
          <i className="bi bi-exclamation-circle me-2" aria-hidden="true" />
          {regenError}
        </div>
      )}

      <div className="row g-3 align-items-start">
        <div className="col-lg-4 order-lg-2">
          <div className="tai-sticky-panel d-flex flex-column gap-3">
            {/* Separated quality summary */}
            <div className="tai-card p-3 small d-flex flex-column gap-1">
              <div className="fw-bold text-tai-primary mb-1">Marking Key Status</div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Source Alignment</span>
                <span className={`badge ${validation.summary.alignmentValid ? "text-bg-success" : "text-bg-danger"}`}>
                  {validation.summary.alignmentValid ? "Valid" : "Mismatch"}
                </span>
              </div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Rubric Totals</span>
                <span className={`badge ${validation.summary.rubricValid ? "text-bg-success" : "text-bg-danger"}`}>
                  {validation.summary.rubricValid ? "Exact" : "Fix Required"}
                </span>
              </div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Modified Source Qs</span>
                <span className="fw-semibold">{String(validation.summary.modifiedQuestionsCount ?? 0)}</span>
              </div>
              <div className="d-flex justify-content-between">
                <span className="text-muted">Academic Review</span>
                <span className="badge text-bg-light border text-warning-emphasis">
                  Teacher Review Needed
                </span>
              </div>
            </div>

            <ValidationPanel
              title="Rubric & Alignment Checks"
              result={validation}
              extraContent={
                <div className="small border-bottom pb-2 mb-2 d-flex flex-column gap-1">
                  <div className="d-flex justify-content-between">
                    <span>Linked Answer Items</span>
                    <strong>{String(validation.summary.itemCount)}</strong>
                  </div>
                  <div className="d-flex justify-content-between text-muted">
                    <span>Flagged for Review</span>
                    <span>{String(validation.summary.flaggedCount)}</span>
                  </div>
                </div>
              }
            />

            <div className="tai-card p-3">
              <label className="form-label small fw-bold mb-1">
                General Marking Notes (one per line)
              </label>
              <textarea
                className="form-control form-control-sm"
                rows={4}
                value={answerKey.generalMarkingNotes.join("\n")}
                onChange={(e) =>
                  updateKey({
                    ...answerKey,
                    generalMarkingNotes: e.target.value.split("\n"),
                  })
                }
              />
            </div>
          </div>
        </div>

        <div className="col-lg-8 order-lg-1 d-flex flex-column gap-4">
          {groupedSections.map((group) => (
            <div key={group.label} className="d-flex flex-column gap-3">
              <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 px-1">
                <h2 className="h6 fw-bold text-tai-primary mb-0">
                  {group.label} ({group.items.length} question{group.items.length === 1 ? "" : "s"})
                </h2>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary no-print"
                  disabled={regenBusyKey === `sec:${group.label}`}
                  onClick={() => void handleRegenerateSection(group.label)}
                >
                  {regenBusyKey === `sec:${group.label}` ? (
                    <span className="spinner-border spinner-border-sm me-1" />
                  ) : (
                    <i className="bi bi-arrow-repeat me-1" />
                  )}
                  Regen Section
                </button>
              </div>

              {group.items.map((item) => {
                const pointSum = item.markingPoints.reduce((s, p) => s + (Number.isFinite(p.marks) ? p.marks : 0), 0);
                const hasNeg = item.markingPoints.some((p) => p.marks < 0);
                const sumOk = !hasNeg && Math.abs(pointSum - item.maxMarks) < 0.001;

                return (
                  <section key={item.id} className="tai-card p-3 p-md-4 d-flex flex-column gap-3">
                    <div className="tai-section-header d-flex flex-wrap align-items-center justify-content-between gap-2">
                      <div className="d-flex flex-wrap align-items-center gap-1">
                        <span className="fw-bold text-tai-primary me-1">Q{item.questionNumber}</span>
                        <span className="badge bg-tai-primary text-white">
                          Max {formatNumber(item.maxMarks)} Marks
                        </span>
                        <span className="badge text-bg-light border text-secondary">
                          {QUESTION_TYPE_LABELS[item.questionType]}
                        </span>
                        {item.difficulty && (
                          <span className="badge text-bg-light border text-capitalize text-secondary">
                            {item.difficulty}
                          </span>
                        )}
                        {item.competency && (
                          <span className="badge text-bg-light border text-secondary">
                            {COMPETENCY_LABELS[item.competency]}
                          </span>
                        )}
                        {item.choiceGroup && (
                          <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">
                            {item.choiceGroup}
                          </span>
                        )}
                        {item.reviewFlag && (
                          <span className="badge text-bg-warning">
                            <i className="bi bi-flag-fill me-1" />
                            Review Flag
                          </span>
                        )}
                      </div>
                      <div className="d-flex flex-wrap gap-1 no-print">
                        <button
                          type="button"
                          className={`btn btn-sm ${item.reviewFlag ? "btn-warning" : "btn-outline-secondary"}`}
                          onClick={() => updateItem(item.id, { reviewFlag: !item.reviewFlag })}
                        >
                          <i className="bi bi-flag" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          disabled={Boolean(regenBusyKey)}
                          onClick={() => void handleRegenerateItem(item.id, "answer")}
                        >
                          {regenBusyKey === `${item.id}:answer` ? (
                            <span className="spinner-border spinner-border-sm me-1" />
                          ) : null}
                          Regen Answer
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          disabled={Boolean(regenBusyKey)}
                          onClick={() => void handleRegenerateItem(item.id, "rubric")}
                        >
                          {regenBusyKey === `${item.id}:rubric` ? (
                            <span className="spinner-border spinner-border-sm me-1" />
                          ) : null}
                          Regen Rubric
                        </button>
                      </div>
                    </div>

                    <div className="p-2 px-3 bg-light rounded border small text-muted">
                      <strong className="text-dark">Source Question:</strong>{" "}
                      {item.questionTextSnapshot || "(Blank question in source paper)"}
                    </div>

                    {item.reviewFlag && (
                      <input
                        type="text"
                        className="form-control form-control-sm border-warning"
                        placeholder="Reason for review / ambiguity note…"
                        value={item.reviewReason}
                        onChange={(e) => updateItem(item.id, { reviewReason: e.target.value })}
                      />
                    )}

                    <div>
                      <label className="form-label small fw-semibold mb-1">Model Answer</label>
                      <textarea
                        className="form-control form-control-sm"
                        rows={3}
                        placeholder="Write the grade-appropriate model answer…"
                        value={item.modelAnswer}
                        onChange={(e) => updateItem(item.id, { modelAnswer: e.target.value })}
                      />
                    </div>

                    {/* MCQ Explanation */}
                    {item.questionType === "mcq" && (
                      <div className="border rounded p-3 bg-light d-flex flex-column gap-2">
                        <div className="small fw-semibold text-tai-primary">MCQ Explanation</div>
                        <div className="row g-2">
                          <div className="col-md-2">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Opt (A)"
                              value={item.mcqExplanation?.correctOption ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  mcqExplanation: {
                                    correctOption: e.target.value,
                                    explanation: item.mcqExplanation?.explanation ?? "",
                                    distractorsNote: item.mcqExplanation?.distractorsNote ?? "",
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-10">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Brief explanation of why this option is correct…"
                              value={item.mcqExplanation?.explanation ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  mcqExplanation: {
                                    correctOption: item.mcqExplanation?.correctOption ?? "",
                                    explanation: e.target.value,
                                    distractorsNote: item.mcqExplanation?.distractorsNote ?? "",
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-12">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Why other options are incorrect (optional)…"
                              value={item.mcqExplanation?.distractorsNote ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  mcqExplanation: {
                                    correctOption: item.mcqExplanation?.correctOption ?? "",
                                    explanation: item.mcqExplanation?.explanation ?? "",
                                    distractorsNote: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Case-based sub-questions */}
                    {item.questionType === "case_based" && (
                      <div className="border rounded p-3 bg-light d-flex flex-column gap-2">
                        <div className="d-flex justify-content-between align-items-center">
                          <span className="small fw-semibold text-tai-primary">
                            Case-Based Sub-Questions
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-link p-0 text-decoration-none no-print"
                            onClick={() =>
                              updateItem(item.id, {
                                subQuestionAnswers: [
                                  ...(item.subQuestionAnswers ?? []),
                                  { id: createId("sq"), label: `(${String.fromCharCode(97 + (item.subQuestionAnswers?.length ?? 0))})`, answer: "", marks: 1 },
                                ],
                              })
                            }
                          >
                            + Add sub-question
                          </button>
                        </div>
                        {(item.subQuestionAnswers ?? []).map((sq, sIdx) => (
                          <div key={sq.id} className="row g-2 align-items-center">
                            <div className="col-md-2">
                              <input
                                type="text"
                                className="form-control form-control-sm"
                                value={sq.label}
                                onChange={(e) => {
                                  const next = [...(item.subQuestionAnswers ?? [])];
                                  next[sIdx] = { ...sq, label: e.target.value };
                                  updateItem(item.id, { subQuestionAnswers: next });
                                }}
                              />
                            </div>
                            <div className="col-md-7">
                              <input
                                type="text"
                                className="form-control form-control-sm"
                                placeholder="Sub-question answer…"
                                value={sq.answer}
                                onChange={(e) => {
                                  const next = [...(item.subQuestionAnswers ?? [])];
                                  next[sIdx] = { ...sq, answer: e.target.value };
                                  updateItem(item.id, { subQuestionAnswers: next });
                                }}
                              />
                            </div>
                            <div className="col-8 col-md-2">
                              <input
                                type="number"
                                step={0.5}
                                className="form-control form-control-sm"
                                value={sq.marks}
                                onChange={(e) => {
                                  const next = [...(item.subQuestionAnswers ?? [])];
                                  next[sIdx] = { ...sq, marks: Number(e.target.value) || 0 };
                                  updateItem(item.id, { subQuestionAnswers: next });
                                }}
                              />
                            </div>
                            <div className="col-4 col-md-1 text-end no-print">
                              <button
                                type="button"
                                className="btn btn-sm btn-outline-danger"
                                onClick={() =>
                                  updateItem(item.id, {
                                    subQuestionAnswers: (item.subQuestionAnswers ?? []).filter((x) => x.id !== sq.id),
                                  })
                                }
                              >
                                <i className="bi bi-x" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Numerical Working */}
                    {item.questionType === "numerical" && (
                      <div className="border rounded p-3 bg-light d-flex flex-column gap-2">
                        <div className="small fw-semibold text-tai-primary">Numerical Working</div>
                        <div className="row g-2">
                          <div className="col-md-6">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Given values (semicolon separated)"
                              value={(item.numericalWorking?.givenValues ?? []).join("; ")}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    givenValues: e.target.value.split(";").map((s) => s.trim()).filter(Boolean),
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-6">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Required quantity (to find)"
                              value={item.numericalWorking?.requiredQuantity ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    requiredQuantity: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-4">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Formula (e.g., V = IR)"
                              value={item.numericalWorking?.formula ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    formula: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-4">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Substitution"
                              value={item.numericalWorking?.substitution ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    substitution: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-2">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Final value"
                              value={item.numericalWorking?.finalAnswer ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    finalAnswer: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-2">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Units"
                              value={item.numericalWorking?.units ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    units: e.target.value,
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-12">
                            <textarea
                              className="form-control form-control-sm"
                              rows={2}
                              placeholder="Calculation steps (one per line)…"
                              value={(item.numericalWorking?.steps ?? []).join("\n")}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  numericalWorking: {
                                    ...(item.numericalWorking ?? { formula: "", steps: [], units: "", finalAnswer: "" }),
                                    steps: e.target.value.split("\n"),
                                  },
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Diagram Evaluation */}
                    {item.questionType === "diagram" && (
                      <div className="border rounded p-3 bg-light d-flex flex-column gap-2">
                        <div className="small fw-semibold text-tai-primary">
                          Diagram Evaluation Criteria (no image fabricated)
                        </div>
                        <textarea
                          className="form-control form-control-sm"
                          rows={2}
                          placeholder="Diagram description…"
                          value={item.diagramEvaluation?.description ?? item.diagramRequirements ?? ""}
                          onChange={(e) =>
                            updateItem(item.id, {
                              diagramRequirements: e.target.value,
                              diagramEvaluation: {
                                description: e.target.value,
                                requiredLabels: item.diagramEvaluation?.requiredLabels ?? [],
                                essentialComponents: item.diagramEvaluation?.essentialComponents ?? [],
                                labelMarksNote: item.diagramEvaluation?.labelMarksNote ?? "",
                                commonMistakes: item.diagramEvaluation?.commonMistakes ?? [],
                              },
                            })
                          }
                        />
                        <div className="row g-2">
                          <div className="col-md-6">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Required labels (comma separated)"
                              value={(item.diagramEvaluation?.requiredLabels ?? []).join(", ")}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  diagramEvaluation: {
                                    description: item.diagramEvaluation?.description ?? item.diagramRequirements ?? "",
                                    requiredLabels: e.target.value.split(",").map((s) => s.trim()).filter(Boolean),
                                    essentialComponents: item.diagramEvaluation?.essentialComponents ?? [],
                                    labelMarksNote: item.diagramEvaluation?.labelMarksNote ?? "",
                                    commonMistakes: item.diagramEvaluation?.commonMistakes ?? [],
                                  },
                                })
                              }
                            />
                          </div>
                          <div className="col-md-6">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Label & structure marks note"
                              value={item.diagramEvaluation?.labelMarksNote ?? ""}
                              onChange={(e) =>
                                updateItem(item.id, {
                                  diagramEvaluation: {
                                    description: item.diagramEvaluation?.description ?? item.diagramRequirements ?? "",
                                    requiredLabels: item.diagramEvaluation?.requiredLabels ?? [],
                                    essentialComponents: item.diagramEvaluation?.essentialComponents ?? [],
                                    labelMarksNote: e.target.value,
                                    commonMistakes: item.diagramEvaluation?.commonMistakes ?? [],
                                  },
                                })
                              }
                            />
                          </div>
                        </div>
                      </div>
                    )}

                    {/* Marking Points */}
                    <div>
                      <div className="d-flex align-items-center justify-content-between mb-1">
                        <span className="small fw-semibold">
                          Point-Wise Marking Scheme{" "}
                          <span className={sumOk ? "text-success" : "text-danger"}>
                            ({formatNumber(pointSum)} / {formatNumber(item.maxMarks)})
                          </span>
                        </span>
                        <button
                          type="button"
                          className="btn btn-sm btn-link text-decoration-none p-0 no-print"
                          onClick={() => addMarkingPoint(item)}
                        >
                          + Add criterion
                        </button>
                      </div>
                      <div className="d-flex flex-column gap-2">
                        {item.markingPoints.map((mp, mpIdx) => (
                          <div key={mp.id} className="input-group input-group-sm">
                            <input
                              type="text"
                              className="form-control"
                              placeholder="Marking criterion / key expected point…"
                              value={mp.point}
                              onChange={(e) => {
                                const next = [...item.markingPoints];
                                next[mpIdx] = { ...mp, point: e.target.value };
                                updateItem(item.id, { markingPoints: next });
                              }}
                            />
                            <input
                              type="number"
                              step={0.5}
                              className={`form-control ${mp.marks < 0 ? "is-invalid" : ""}`}
                              style={{ maxWidth: 80 }}
                              aria-label="Criterion marks"
                              value={mp.marks}
                              onChange={(e) => {
                                const next = [...item.markingPoints];
                                next[mpIdx] = { ...mp, marks: Number(e.target.value) || 0 };
                                updateItem(item.id, { markingPoints: next });
                              }}
                            />
                            <button
                              type="button"
                              className="btn btn-outline-danger no-print"
                              onClick={() => removeMarkingPoint(item, mp.id)}
                              aria-label="Remove marking point"
                            >
                              <i className="bi bi-x" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="row g-2">
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Partial-mark guidance…"
                          value={item.partialMarkGuidance}
                          onChange={(e) =>
                            updateItem(item.id, { partialMarkGuidance: e.target.value })
                          }
                        />
                      </div>
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Acceptable alternatives (semicolon separated)…"
                          value={item.acceptableAlternatives.join("; ")}
                          onChange={(e) =>
                            updateItem(item.id, {
                              acceptableAlternatives: e.target.value
                                .split(";")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </div>
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Essential keywords (comma separated)…"
                          value={(item.keywords ?? []).join(", ")}
                          onChange={(e) =>
                            updateItem(item.id, {
                              keywords: e.target.value
                                .split(",")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </div>
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Common student mistakes (semicolon separated)…"
                          value={(item.commonMistakes ?? []).join("; ")}
                          onChange={(e) =>
                            updateItem(item.id, {
                              commonMistakes: e.target.value
                                .split(";")
                                .map((s) => s.trim())
                                .filter(Boolean),
                            })
                          }
                        />
                      </div>
                      <div className="col-12 no-print">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Optional teacher guidance for AI regeneration of this item…"
                          value={guidanceByItem[item.id] ?? ""}
                          onChange={(e) =>
                            setGuidanceByItem((prev) => ({
                              ...prev,
                              [item.id]: e.target.value,
                            }))
                          }
                        />
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

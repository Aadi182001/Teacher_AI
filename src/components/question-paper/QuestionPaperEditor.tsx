"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ALL_COMPETENCY_CATEGORIES,
  CHOICE_RULE_LABELS,
  COMPETENCY_LABELS,
  CompetencyCategory,
  QUESTION_TYPE_LABELS,
  QuestionItem,
  QuestionPaperDocument,
  QuestionSection,
  QuestionType,
} from "@/lib/contracts/question-paper";
import { DifficultyLevel } from "@/lib/contracts/common";
import {
  computePaperBlueprintReport,
  computeSectionEffectiveMarks,
  renumberPaperQuestions,
  validateQuestionPaper,
} from "@/lib/validators/question-paper-validator";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { ExportActions } from "@/components/common/ExportActions";
import { OriginBadge, StatusBadge } from "@/components/common/StatusBadges";
import { ValidationPanel } from "@/components/common/ValidationPanel";
import { BlueprintCompliancePanel } from "./BlueprintCompliancePanel";
import { createId } from "@/lib/utils/id";
import { formatMinutes, formatNumber } from "@/lib/utils/format";

export function QuestionPaperEditor({ paper }: { paper: QuestionPaperDocument }) {
  const router = useRouter();
  const { settings, upsertResource, duplicateResource, deleteResource } = useSessionWorkspace();

  const [regenBusyKey, setRegenBusyKey] = useState<string | null>(null);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [guidanceById, setGuidanceById] = useState<Record<string, string>>({});
  const [activeSectionId, setActiveSectionId] = useState<string>(paper.sections[0]?.id ?? "");

  const validation = useMemo(() => validateQuestionPaper(paper), [paper]);
  const blueprintReport = useMemo(() => computePaperBlueprintReport(paper), [paper]);

  const updatePaper = (next: QuestionPaperDocument) => {
    upsertResource({ ...next, updatedAt: new Date().toISOString() });
  };

  const updateSection = (sectionId: string, updater: (sec: QuestionSection) => QuestionSection) => {
    updatePaper({
      ...paper,
      sections: paper.sections.map((s) => (s.id === sectionId ? updater(s) : s)),
    });
  };

  const updateQuestion = (
    sectionId: string,
    questionId: string,
    patch: Partial<QuestionItem>,
  ) => {
    updateSection(sectionId, (sec) => ({
      ...sec,
      questions: sec.questions.map((q) => (q.id === questionId ? { ...q, ...patch } : q)),
    }));
  };

  const addQuestion = (sectionId: string) => {
    const nextNum =
      paper.sections.reduce((max, s) => Math.max(max, ...s.questions.map((q) => q.number), 0), 0) +
      1;
    updateSection(sectionId, (sec) => ({
      ...sec,
      questions: [
        ...sec.questions,
        {
          id: createId("q"),
          number: nextNum,
          text: "",
          type: sec.questionType,
          marks: sec.marksPerQuestion,
          difficulty: "medium",
          chapter: paper.chapters[0] ?? "",
          ...(sec.questionType === "mcq"
            ? {
                options: [
                  { label: "A", text: "" },
                  { label: "B", text: "" },
                  { label: "C", text: "" },
                  { label: "D", text: "" },
                ],
              }
            : {}),
        },
      ],
    }));
  };

  const deleteQuestion = (sectionId: string, questionId: string) => {
    updateSection(sectionId, (sec) => ({
      ...sec,
      questions: sec.questions.filter((q) => q.id !== questionId),
    }));
  };

  const moveQuestion = (sectionId: string, index: number, direction: -1 | 1) => {
    updateSection(sectionId, (sec) => {
      const target = index + direction;
      if (target < 0 || target >= sec.questions.length) return sec;
      const next = [...sec.questions];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return { ...sec, questions: next };
    });
  };

  const handleRenumber = () => {
    upsertResource(renumberPaperQuestions(paper));
  };

  const handleRegenerate = async (sectionId: string, questionId?: string) => {
    const key = questionId ?? sectionId;
    setRegenError(null);
    setRegenBusyKey(key);
    try {
      const res = await fetch("/api/question-papers/regenerate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          paper,
          sectionId,
          questionId,
          teacherGuidance: guidanceById[key] || undefined,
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
      setRegenError(err instanceof Error ? err.message : "Network error while regenerating.");
    } finally {
      setRegenBusyKey(null);
    }
  };

  const handleCreateAnswerKey = () => {
    const ak = createBlankAnswerKeyFromPaper(
      paper,
      undefined,
      paper.schoolName || settings.schoolName,
      paper.teacherName || settings.teacherName,
    );
    upsertResource(ak);
    router.push(`/answer-keys/${ak.id}`);
  };

  const exportBlockReason = !validation.isValid
    ? "Resolve blocking validation errors before exporting DOCX/PDF."
    : undefined;

  return (
    <div className="d-flex flex-column gap-3">
      {/* Top action bar */}
      <div className="tai-card p-3">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
          <div className="min-w-0 flex-grow-1">
            <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
              <Link href="/question-papers" className="small text-decoration-none text-muted">
                <i className="bi bi-arrow-left me-1" />
                Question Papers
              </Link>
              <StatusBadge status={paper.status} />
              <OriginBadge origin={paper.origin} />
            </div>
            <input
              type="text"
              className="form-control form-control-lg fw-bold border-0 px-0 py-0 bg-transparent text-tai-primary"
              value={paper.title}
              aria-label="Paper title"
              onChange={(e) => updatePaper({ ...paper, title: e.target.value })}
            />
            <div className="small text-muted mt-1">
              {paper.board} · {paper.classLevel} · {paper.subject} · {paper.examName} ·{" "}
              {formatNumber(paper.totalMarks)} Marks · {formatMinutes(paper.durationMinutes)}
              {paper.teacherName ? ` · Prepared by ${paper.teacherName}` : ""}
            </div>
            {paper.referenceSummary && (
              <div className="small text-muted mt-1">
                <i className="bi bi-paperclip me-1" aria-hidden="true" />
                {paper.referenceSummary}
              </div>
            )}
          </div>

          <div className="d-flex flex-column align-items-lg-end gap-2 no-print">
            <ExportActions resource={paper} disabledReason={exportBlockReason} />
            <div className="d-flex flex-wrap gap-2">
              <Link
                href={`/answer-keys/new?paperId=${paper.id}`}
                className="btn btn-sm btn-success"
                title="Generate an AI-powered or blank Answer Key linked 1-to-1 to this paper"
              >
                <i className="bi bi-stars me-1" aria-hidden="true" />
                Generate Answer Key
              </Link>
              <button
                type="button"
                className="btn btn-sm btn-outline-success"
                title="Create a blank 1-to-1 aligned Answer Key immediately"
                onClick={handleCreateAnswerKey}
              >
                <i className="bi bi-key me-1" aria-hidden="true" />
                Blank Key
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                onClick={handleRenumber}
              >
                Renumber Q1–QN
              </button>
              <button
                type="button"
                className={`btn btn-sm ${
                  paper.status === "reviewed" ? "btn-outline-warning" : "btn-outline-success"
                }`}
                disabled={paper.status !== "reviewed" && !validation.isValid}
                title={
                  !validation.isValid
                    ? "Fix blocking validation errors before marking Reviewed"
                    : "Toggle teacher review approval"
                }
                onClick={() =>
                  updatePaper({
                    ...paper,
                    status: paper.status === "reviewed" ? "draft" : "reviewed",
                  })
                }
              >
                <i className={`bi ${paper.status === "reviewed" ? "bi-arrow-counterclockwise" : "bi-check2-circle"} me-1`} />
                {paper.status === "reviewed" ? "Back to Draft" : "Mark Reviewed"}
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-secondary"
                title="Duplicate paper"
                onClick={() => {
                  const copy = duplicateResource(paper.id);
                  if (copy) router.push(`/question-papers/${copy.id}`);
                }}
              >
                <i className="bi bi-copy" />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                title="Delete from session"
                onClick={() => {
                  deleteResource(paper.id);
                  router.push("/question-papers");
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
        {/* Left validation + blueprint compliance + section nav */}
        <div className="col-lg-4 order-lg-2">
          <div className="tai-sticky-panel d-flex flex-column gap-3">
            <BlueprintCompliancePanel
              report={blueprintReport}
              structuralPassed={validation.isValid}
              allocationDeviations={paper.allocationDeviations}
              allocationRouteGuarantee={paper.allocationRouteGuarantee}
            />

            <ValidationPanel
              title="Paper Validation"
              result={validation}
              extraContent={
                <div className="small border-bottom pb-2 mb-2 d-flex flex-column gap-1">
                  <div className="d-flex justify-content-between">
                    <span>Effective Total Marks</span>
                    <strong
                      className={
                        validation.summary.computedTotalMarks === paper.totalMarks
                          ? "text-success"
                          : "text-danger"
                      }
                    >
                      {formatNumber(Number(validation.summary.computedTotalMarks))} /{" "}
                      {formatNumber(paper.totalMarks)}
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between text-muted">
                    <span>Total Questions</span>
                    <span>{String(validation.summary.totalQuestions)}</span>
                  </div>
                </div>
              }
            />

            <div className="tai-card p-3">
              <div className="small fw-bold text-uppercase text-muted mb-2">Sections</div>
              <div className="list-group list-group-flush">
                {paper.sections.map((sec) => {
                  const eff = computeSectionEffectiveMarks(sec);
                  const ok = Math.abs(eff - sec.targetMarks) < 0.001;
                  return (
                    <a
                      key={sec.id}
                      href={`#section-${sec.id}`}
                      onClick={() => setActiveSectionId(sec.id)}
                      className={`list-group-item list-group-item-action px-2 py-2 d-flex justify-content-between align-items-center small border-0 rounded ${
                        activeSectionId === sec.id ? "bg-light fw-semibold" : ""
                      }`}
                    >
                      <span className="text-truncate">
                        {sec.label}: {sec.title}
                      </span>
                      <span className={`badge ${ok ? "text-bg-success" : "text-bg-danger"} ms-2`}>
                        {formatNumber(eff)}/{formatNumber(sec.targetMarks)}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>

            {paper.generationMeta && (
              <div className="tai-card p-3 small text-muted">
                <div className="fw-semibold text-dark mb-1">Generation Trace</div>
                <div>Provider: {paper.generationMeta.provider}</div>
                <div>Model: {paper.generationMeta.model}</div>
                <div>Prompt: {paper.generationMeta.promptVersion}</div>
                <div>Duration: {(paper.generationMeta.durationMs / 1000).toFixed(1)}s</div>
              </div>
            )}
          </div>
        </div>

        {/* Main document editor */}
        <div className="col-lg-8 order-lg-1 d-flex flex-column gap-3">
          {/* General instructions */}
          <div className="tai-card p-3">
            <label className="form-label small fw-bold text-tai-primary mb-1">
              General Instructions (one per line)
            </label>
            <textarea
              className="form-control form-control-sm"
              rows={3}
              value={paper.generalInstructions.join("\n")}
              onChange={(e) =>
                updatePaper({
                  ...paper,
                  generalInstructions: e.target.value.split("\n"),
                })
              }
            />
          </div>

          {paper.sections.map((sec) => {
            const effMarks = computeSectionEffectiveMarks(sec);
            return (
              <section
                key={sec.id}
                id={`section-${sec.id}`}
                className="tai-card p-3 p-md-4 d-flex flex-column gap-3"
              >
                <div className="tai-section-header d-flex flex-wrap align-items-center justify-content-between gap-2">
                  <div className="flex-grow-1">
                    <div className="d-flex flex-wrap align-items-center gap-2">
                      <span className="fw-bold text-tai-primary">
                        {sec.label}: {sec.title}
                      </span>
                      <span className="badge text-bg-light border text-secondary">
                        {CHOICE_RULE_LABELS[sec.choiceRule]}
                      </span>
                    </div>
                    <div className="small text-muted">
                      Effective: <strong>{formatNumber(effMarks)}</strong> / Target:{" "}
                      <strong>{formatNumber(sec.targetMarks)}</strong> marks
                    </div>
                  </div>
                  <div className="d-flex flex-wrap gap-2 no-print">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-primary"
                      disabled={regenBusyKey === sec.id}
                      title="Regenerate all questions in this section using server AI"
                      onClick={() => void handleRegenerate(sec.id)}
                    >
                      {regenBusyKey === sec.id ? (
                        <span className="spinner-border spinner-border-sm me-1" />
                      ) : (
                        <i className="bi bi-arrow-repeat me-1" />
                      )}
                      Regen Section
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-secondary"
                      onClick={() => addQuestion(sec.id)}
                    >
                      <i className="bi bi-plus-lg me-1" />
                      Add Question
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="Section instructions…"
                  value={sec.instructions}
                  onChange={(e) =>
                    updateSection(sec.id, (s) => ({ ...s, instructions: e.target.value }))
                  }
                />

                {sec.questions.map((q, idx) => (
                  <div key={q.id} className="tai-question-block d-flex flex-column gap-2">
                    <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
                      <div className="d-flex flex-wrap align-items-center gap-2">
                        <span className="badge bg-tai-primary text-white">Q{q.number}</span>
                        <select
                          className="form-select form-select-sm w-auto"
                          value={q.type}
                          aria-label={`Question ${q.number} type`}
                          onChange={(e) =>
                            updateQuestion(sec.id, q.id, {
                              type: e.target.value as QuestionType,
                            })
                          }
                        >
                          {Object.entries(QUESTION_TYPE_LABELS).map(([val, label]) => (
                            <option key={val} value={val}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <select
                          className="form-select form-select-sm w-auto"
                          value={q.difficulty}
                          aria-label={`Question ${q.number} difficulty`}
                          onChange={(e) =>
                            updateQuestion(sec.id, q.id, {
                              difficulty: e.target.value as DifficultyLevel,
                            })
                          }
                        >
                          <option value="easy">Easy</option>
                          <option value="medium">Medium</option>
                          <option value="hard">Hard</option>
                        </select>
                        <select
                          className="form-select form-select-sm w-auto"
                          value={q.competency ?? ""}
                          aria-label={`Question ${q.number} competency`}
                          onChange={(e) =>
                            updateQuestion(sec.id, q.id, {
                              competency: (e.target.value || undefined) as CompetencyCategory | undefined,
                            })
                          }
                        >
                          <option value="">Competency (auto)</option>
                          {ALL_COMPETENCY_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {COMPETENCY_LABELS[c]}
                            </option>
                          ))}
                        </select>
                        <div className="input-group input-group-sm" style={{ width: 112 }}>
                          <span className="input-group-text">M</span>
                          <input
                            type="number"
                            min={0.5}
                            step={0.5}
                            className="form-control"
                            value={q.marks}
                            aria-label={`Question ${q.number} marks`}
                            onChange={(e) =>
                              updateQuestion(sec.id, q.id, {
                                marks: Math.max(0.5, Number(e.target.value) || 0.5),
                              })
                            }
                          />
                        </div>
                        {sec.choiceRule === "either_or" && (
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            style={{ width: 110 }}
                            placeholder="OR group"
                            value={q.choiceGroup ?? ""}
                            onChange={(e) =>
                              updateQuestion(sec.id, q.id, {
                                choiceGroup: e.target.value || undefined,
                              })
                            }
                          />
                        )}
                      </div>

                      <div className="btn-group btn-group-sm no-print" role="group">
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          disabled={idx === 0}
                          title="Move up"
                          onClick={() => moveQuestion(sec.id, idx, -1)}
                        >
                          <i className="bi bi-arrow-up" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          disabled={idx === sec.questions.length - 1}
                          title="Move down"
                          onClick={() => moveQuestion(sec.id, idx, 1)}
                        >
                          <i className="bi bi-arrow-down" />
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          disabled={regenBusyKey === q.id}
                          title="Regenerate this question only"
                          onClick={() => void handleRegenerate(sec.id, q.id)}
                        >
                          {regenBusyKey === q.id ? (
                            <span className="spinner-border spinner-border-sm" />
                          ) : (
                            <i className="bi bi-stars" />
                          )}
                        </button>
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          title="Delete question"
                          onClick={() => deleteQuestion(sec.id, q.id)}
                        >
                          <i className="bi bi-trash" />
                        </button>
                      </div>
                    </div>

                    <textarea
                      className="form-control form-control-sm"
                      rows={2}
                      placeholder="Enter question text…"
                      value={q.text}
                      onChange={(e) =>
                        updateQuestion(sec.id, q.id, { text: e.target.value })
                      }
                    />

                    {q.type === "mcq" && (
                      <div className="row g-2">
                        {(q.options ?? []).map((opt, oIdx) => (
                          <div className="col-md-6" key={opt.label}>
                            <div className="input-group input-group-sm">
                              <span className="input-group-text fw-semibold">{opt.label}</span>
                              <input
                                type="text"
                                className="form-control"
                                placeholder={`Option ${opt.label}`}
                                value={opt.text}
                                onChange={(e) => {
                                  const nextOpts = [...(q.options ?? [])];
                                  nextOpts[oIdx] = { ...opt, text: e.target.value };
                                  updateQuestion(sec.id, q.id, { options: nextOpts });
                                }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="row g-2">
                      <div className="col-md-6">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Chapter tag"
                          value={q.chapter}
                          onChange={(e) =>
                            updateQuestion(sec.id, q.id, { chapter: e.target.value })
                          }
                        />
                      </div>
                      <div className="col-md-6 no-print">
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          placeholder="Optional guidance for AI regeneration…"
                          value={guidanceById[q.id] ?? ""}
                          onChange={(e) =>
                            setGuidanceById((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                        />
                      </div>
                    </div>

                    {q.type === "diagram" && (
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        placeholder="Required diagram labels / features…"
                        value={q.diagramNote ?? ""}
                        onChange={(e) =>
                          updateQuestion(sec.id, q.id, { diagramNote: e.target.value })
                        }
                      />
                    )}
                  </div>
                ))}
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}

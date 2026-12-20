"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import { createSampleDemoQuestionPaper } from "@/lib/templates/question-paper-templates";
import { AiStatusBanner } from "@/components/common/AiStatusBanner";
import { EmptyState } from "@/components/common/EmptyState";
import { formatNumber } from "@/lib/utils/format";

export function AnswerKeySetupForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const requestedPaperId = searchParams.get("paperId") ?? "";
  const { resources, settings, aiStatus, upsertResource } = useSessionWorkspace();

  const papers = useMemo(
    () =>
      resources
        .filter((r) => r.type === "question_paper")
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [resources],
  );

  const [selectedPaperId, setSelectedPaperId] = useState<string>(
    requestedPaperId && papers.some((p) => p.id === requestedPaperId)
      ? requestedPaperId
      : papers[0]?.id ?? "",
  );
  const [title, setTitle] = useState("");
  const [includePartialMarking, setIncludePartialMarking] = useState(true);
  const [includeAlternatives, setIncludeAlternatives] = useState(true);
  const [referenceNotes, setReferenceNotes] = useState("");
  const [generating, setGenerating] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    details?: string[];
    hint?: string;
  } | null>(null);

  const selectedPaper = papers.find((p) => p.id === selectedPaperId) ?? papers[0];

  const handleLoadSamplePaperFirst = () => {
    const sample = createSampleDemoQuestionPaper(settings.schoolName);
    upsertResource(sample);
    setSelectedPaperId(sample.id);
  };

  const handleGenerateAi = async () => {
    if (!selectedPaper) return;
    setErrorBanner(null);
    setGenerating(true);
    try {
      const res = await fetch("/api/answer-keys/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sourcePaper: selectedPaper,
          title: title.trim() || undefined,
          includePartialMarking,
          includeAlternatives,
          referenceNotes: referenceNotes.trim() || undefined,
        }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorBanner({
          message: body?.error?.message || `AI generation failed (HTTP ${res.status}).`,
          details: body?.error?.details,
          hint: body?.error?.hint,
        });
        return;
      }
      upsertResource(body.resource);
      router.push(`/answer-keys/${body.resource.id}`);
    } catch (err) {
      setErrorBanner({
        message: err instanceof Error ? err.message : "Network error while generating answer key.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateBlank = () => {
    if (!selectedPaper) return;
    const ak = createBlankAnswerKeyFromPaper(
      selectedPaper,
      title,
      settings.schoolName || selectedPaper.schoolName,
      settings.teacherName || selectedPaper.teacherName,
    );
    upsertResource(ak);
    router.push(`/answer-keys/${ak.id}`);
  };

  if (papers.length === 0) {
    return (
      <div className="d-flex flex-column gap-3">
        <AiStatusBanner />
        <EmptyState
          icon="bi-file-earmark-text"
          title="Select or create a question paper first"
          description="To prevent numbering and marks drift, Answer Keys are always created directly from an existing Question Paper in your current session."
          primaryAction={{ label: "Create Question Paper", href: "/question-papers/new" }}
          secondaryAction={
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={handleLoadSamplePaperFirst}
            >
              Load Sample 40-Mark Paper
            </button>
          }
        />
      </div>
    );
  }

  const questionCount = selectedPaper
    ? selectedPaper.sections.reduce((sum, s) => sum + s.questions.length, 0)
    : 0;

  return (
    <div className="d-flex flex-column gap-3" style={{ maxWidth: 920 }}>
      <AiStatusBanner />

      {errorBanner && (
        <div className="alert alert-danger small mb-0" role="alert">
          <div className="fw-semibold mb-1">
            <i className="bi bi-x-octagon-fill me-2" aria-hidden="true" />
            {errorBanner.message}
          </div>
          {errorBanner.details && errorBanner.details.length > 0 && (
            <ul className="mb-1 ps-3">
              {errorBanner.details.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
          {errorBanner.hint && <div className="text-body-secondary mt-1">{errorBanner.hint}</div>}
        </div>
      )}

      <div className="tai-card p-4 d-flex flex-column gap-3">
        <div>
          <label className="form-label small fw-semibold" htmlFor="ak-source-paper">
            Source Question Paper (1-to-1 linked)
          </label>
          <select
            id="ak-source-paper"
            className="form-select"
            value={selectedPaper?.id ?? ""}
            onChange={(e) => setSelectedPaperId(e.target.value)}
          >
            {papers.map((paper) => (
              <option key={paper.id} value={paper.id}>
                {paper.title} ({paper.board} · {paper.classLevel} · {formatNumber(paper.totalMarks)} Marks)
              </option>
            ))}
          </select>
          {selectedPaper && (
            <div className="small text-muted mt-2 d-flex flex-wrap justify-content-between gap-2">
              <span>
                {selectedPaper.subject} · {questionCount} source questions ·{" "}
                {formatNumber(selectedPaper.totalMarks)} effective marks
              </span>
              <Link href={`/question-papers/${selectedPaper.id}`} className="text-decoration-none">
                Inspect source paper <i className="bi bi-arrow-right ms-1" />
              </Link>
            </div>
          )}
        </div>

        <div>
          <label className="form-label small fw-semibold" htmlFor="ak-title">
            Answer Key Title (optional)
          </label>
          <input
            id="ak-title"
            type="text"
            className="form-control"
            placeholder={
              selectedPaper ? `${selectedPaper.title} — Answer Key` : "Answer Key Title"
            }
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="d-flex flex-column gap-2">
          <div className="form-check">
            <input
              id="ak-partial"
              type="checkbox"
              className="form-check-input"
              checked={includePartialMarking}
              onChange={(e) => setIncludePartialMarking(e.target.checked)}
            />
            <label className="form-check-label small" htmlFor="ak-partial">
              Include partial-mark guidance for descriptive and numerical answers
            </label>
          </div>
          <div className="form-check">
            <input
              id="ak-alt"
              type="checkbox"
              className="form-check-input"
              checked={includeAlternatives}
              onChange={(e) => setIncludeAlternatives(e.target.checked)}
            />
            <label className="form-check-label small" htmlFor="ak-alt">
              Include acceptable alternative wording or solution methods
            </label>
          </div>
        </div>

        <div>
          <label className="form-label small fw-semibold" htmlFor="ak-refs">
            Teacher Reference Notes (optional — treated strictly as data)
          </label>
          <textarea
            id="ak-refs"
            rows={3}
            className="form-control form-control-sm"
            placeholder="Paste textbook definitions, preferred numerical conventions, or marking emphasis…"
            value={referenceNotes}
            onChange={(e) => setReferenceNotes(e.target.value)}
          />
        </div>

        <div className="d-flex flex-wrap gap-2 pt-2 border-top">
          <button
            type="button"
            className="btn btn-primary d-inline-flex align-items-center gap-2"
            disabled={generating || !selectedPaper}
            onClick={() => void handleGenerateAi()}
          >
            {generating ? (
              <>
                <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                Generating Answer Key…
              </>
            ) : (
              <>
                <i className="bi bi-stars" aria-hidden="true" />
                Generate Answer Key with AI
              </>
            )}
          </button>
          <button
            type="button"
            className="btn btn-outline-primary"
            disabled={generating || !selectedPaper}
            onClick={handleCreateBlank}
          >
            <i className="bi bi-pencil-square me-1" aria-hidden="true" />
            Create Blank Aligned Answer Key
          </button>
        </div>

        {!aiStatus?.configured && (
          <div className="text-muted small">
            No AI API key configured — generating with AI will honestly report the missing key.
            You can create a blank 1-to-1 aligned answer key immediately to edit and export.
          </div>
        )}
      </div>
    </div>
  );
}

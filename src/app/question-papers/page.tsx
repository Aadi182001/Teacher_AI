"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { createSampleDemoQuestionPaper } from "@/lib/templates/question-paper-templates";
import { EmptyState } from "@/components/common/EmptyState";
import { OriginBadge, StatusBadge } from "@/components/common/StatusBadges";
import { formatDateTime, formatMinutes, formatNumber } from "@/lib/utils/format";

export default function QuestionPapersPage() {
  const router = useRouter();
  const { resources, settings, upsertResource, duplicateResource, deleteResource } =
    useSessionWorkspace();

  const papers = resources
    .filter((r) => r.type === "question_paper")
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const handleLoadSample = () => {
    const sample = createSampleDemoQuestionPaper(settings.schoolName);
    upsertResource(sample);
    router.push(`/question-papers/${sample.id}`);
  };

  return (
    <div className="d-flex flex-column gap-3">
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
        <div>
          <h1 className="h4 fw-bold text-tai-primary mb-1">Question Paper Maker</h1>
          <p className="text-muted small mb-0">
            Create blueprint-validated examination papers with section controls, duplicate checks,
            and DOCX/PDF export.
          </p>
        </div>
        <div className="d-flex gap-2">
          <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleLoadSample}>
            Load 40-Mark Sample
          </button>
          <Link href="/question-papers/new" className="btn btn-sm btn-primary">
            <i className="bi bi-plus-lg me-1" aria-hidden="true" />
            New Question Paper
          </Link>
        </div>
      </div>

      {papers.length === 0 ? (
        <EmptyState
          icon="bi-file-earmark-text"
          title="No question papers in this session yet"
          description="Set up a blueprint to draft with AI (when configured), author questions manually, or load a fictional 40-mark sample paper."
          primaryAction={{ label: "Create Question Paper", href: "/question-papers/new" }}
          secondaryAction={
            <button type="button" className="btn btn-sm btn-outline-secondary" onClick={handleLoadSample}>
              Load Sample Demo Paper
            </button>
          }
        />
      ) : (
        <div className="row g-3">
          {papers.map((paper) => (
            <div className="col-md-6 col-xl-4" key={paper.id}>
              <div className="tai-card tai-card-hover p-3 h-100 d-flex flex-column">
                <div className="d-flex flex-wrap gap-1 mb-2">
                  <StatusBadge status={paper.status} />
                  <OriginBadge origin={paper.origin} />
                </div>
                <Link
                  href={`/question-papers/${paper.id}`}
                  className="h6 fw-semibold text-dark text-decoration-none mb-1"
                >
                  {paper.title}
                </Link>
                <div className="small text-muted mb-2">
                  {paper.board} · {paper.classLevel} · {paper.subject}
                </div>
                <div className="small text-muted mb-3">
                  <strong>{formatNumber(paper.totalMarks)} Marks</strong> ·{" "}
                  {formatMinutes(paper.durationMinutes)} · {paper.sections.length} Sections
                  <div className="mt-1">Updated {formatDateTime(paper.updatedAt)}</div>
                </div>
                <div className="mt-auto d-flex gap-2">
                  <Link
                    href={`/question-papers/${paper.id}`}
                    className="btn btn-sm btn-primary flex-grow-1"
                  >
                    Open Editor
                  </Link>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-secondary"
                    title="Duplicate"
                    onClick={() => duplicateResource(paper.id)}
                  >
                    <i className="bi bi-copy" />
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger"
                    title="Delete"
                    onClick={() => deleteResource(paper.id)}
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

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { createSampleDemoQuestionPaper } from "@/lib/templates/question-paper-templates";
import { createSampleDemoAnswerKey } from "@/lib/templates/answer-key-templates";
import { createSampleDemoLessonPlan } from "@/lib/templates/lesson-plan-templates";
import { FUTURE_MODULES } from "@/lib/architecture/future-modules";
import { AiStatusBanner } from "@/components/common/AiStatusBanner";
import { OriginBadge, StatusBadge, TypeBadge } from "@/components/common/StatusBadges";
import { formatDateTime } from "@/lib/utils/format";
import { ResourceType } from "@/lib/contracts/common";

function resourceHref(type: ResourceType, id: string): string {
  if (type === "question_paper") return `/question-papers/${id}`;
  if (type === "answer_key") return `/answer-keys/${id}`;
  return `/lesson-plans/${id}`;
}

export default function DashboardPage() {
  const router = useRouter();
  const { resources, settings, upsertResource, duplicateResource, deleteResource } =
    useSessionWorkspace();

  const paperCount = resources.filter((r) => r.type === "question_paper").length;
  const answerKeyCount = resources.filter((r) => r.type === "answer_key").length;
  const lessonPlanCount = resources.filter((r) => r.type === "lesson_plan").length;
  const draftCount = resources.filter((r) => r.status === "draft").length;
  const reviewedCount = resources.filter((r) => r.status === "reviewed").length;

  const recentResources = [...resources]
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, 6);
  const latestResource = recentResources[0];

  const handleLoadSamplePaper = () => {
    const sample = createSampleDemoQuestionPaper(settings.schoolName);
    upsertResource({
      ...sample,
      teacherName: settings.teacherName || sample.teacherName,
      academicYear: settings.academicYear || sample.academicYear,
    });
    router.push(`/question-papers/${sample.id}`);
  };

  const handleLoadSamplePlan = () => {
    const sample = createSampleDemoLessonPlan(settings.schoolName);
    upsertResource({
      ...sample,
      teacherName: settings.teacherName || sample.teacherName,
      academicYear: settings.academicYear || sample.academicYear,
    });
    router.push(`/lesson-plans/${sample.id}`);
  };

  const handleLoadDemoSuite = () => {
    const paper = {
      ...createSampleDemoQuestionPaper(settings.schoolName),
      teacherName: settings.teacherName || undefined,
      academicYear: settings.academicYear || "2026-27",
    };
    const key = createSampleDemoAnswerKey(
      paper,
      settings.schoolName,
      settings.teacherName,
    );
    const plan = {
      ...createSampleDemoLessonPlan(settings.schoolName),
      teacherName: settings.teacherName || undefined,
      academicYear: settings.academicYear || "2026-27",
    };
    upsertResource(paper);
    upsertResource(key);
    upsertResource(plan);
    router.push(`/resources`);
  };

  return (
    <div className="d-flex flex-column gap-4">
      {/* Welcome header */}
      <section className="tai-card p-4">
        <div className="d-flex flex-wrap align-items-start justify-content-between gap-3">
          <div>
            <div className="text-muted small fw-medium mb-1">
              {settings.schoolName ? `${settings.schoolName} · ` : ""}
              {settings.defaultBoard} · {settings.defaultClass}
              {settings.academicYear ? ` · AY ${settings.academicYear}` : ""}
            </div>
            <h1 className="h3 fw-bold text-tai-primary mb-2">
              Welcome back, {settings.teacherName}
            </h1>
            <p className="text-muted mb-0" style={{ maxWidth: 680 }}>
              Draft examination papers, generate source-aligned answer keys and marking schemes,
              and plan classroom lessons with deterministic validation and ready-to-print DOCX/PDF
              exports.
            </p>
          </div>
          <div className="d-flex flex-wrap gap-2">
            {latestResource && (
              <Link
                href={resourceHref(latestResource.type, latestResource.id)}
                className="btn btn-sm btn-primary"
              >
                <i className="bi bi-arrow-right-circle me-1" aria-hidden="true" />
                Continue Editing
              </Link>
            )}
            <button
              type="button"
              className="btn btn-sm btn-outline-primary"
              onClick={handleLoadDemoSuite}
              title="Load linked fictional demo resources without requiring an AI API key"
            >
              <i className="bi bi-play-circle me-1" aria-hidden="true" />
              Load Exhibition Demo Suite
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={handleLoadSamplePaper}
            >
              <i className="bi bi-file-earmark-plus me-1" aria-hidden="true" />
              Sample 40M Paper
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={handleLoadSamplePlan}
            >
              <i className="bi bi-journal-plus me-1" aria-hidden="true" />
              Sample Lesson Plan
            </button>
          </div>
        </div>
      </section>

      {/* Honest status notices */}
      <div>
        <AiStatusBanner compact />
        <div className="alert alert-light border d-flex align-items-start gap-2 py-2 px-3 small mb-0">
          <i className="bi bi-info-circle text-tai-primary mt-1 flex-shrink-0" aria-hidden="true" />
          <div>
            <strong>Temporary Session Workspace:</strong> Database storage is intentionally
            deferred for this development phase. Items you create stay in memory for this browser
            tab only—use <strong>DOCX</strong>, <strong>PDF</strong>, or <strong>Save JSON</strong>{" "}
            inside any editor to keep your work permanently on your computer.
          </div>
        </div>
      </div>

      {/* Three core modules */}
      <section aria-label="Core modules">
        <div className="d-flex align-items-center justify-content-between mb-2">
          <h2 className="h6 text-uppercase text-muted fw-bold mb-0" style={{ letterSpacing: "0.04em" }}>
            Teaching & Assessment Modules
          </h2>
        </div>
        <div className="row g-3">
          <div className="col-md-4">
            <div className="tai-card tai-card-hover p-4 h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="tai-icon-badge bg-primary-subtle text-primary">
                  <i className="bi bi-file-earmark-text" aria-hidden="true" />
                </div>
                <span className="badge text-bg-light border text-secondary">
                  {paperCount} in session
                </span>
              </div>
              <h3 className="h5 fw-semibold mb-1">Question Paper Maker</h3>
              <p className="small text-muted flex-grow-1 mb-3">
                Configure board, chapters, blueprint sections, internal choice rules, and marks.
                Validate arithmetic automatically and export DOCX/PDF.
              </p>
              <div className="d-flex gap-2">
                <Link href="/question-papers/new" className="btn btn-primary btn-sm flex-grow-1">
                  Create Paper
                </Link>
                <Link href="/question-papers" className="btn btn-outline-secondary btn-sm">
                  View All
                </Link>
              </div>
            </div>
          </div>

          <div className="col-md-4">
            <div className="tai-card tai-card-hover p-4 h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="tai-icon-badge bg-success-subtle text-success">
                  <i className="bi bi-key" aria-hidden="true" />
                </div>
                <span className="badge text-bg-light border text-secondary">
                  {answerKeyCount} in session
                </span>
              </div>
              <h3 className="h5 fw-semibold mb-1">Answer Key Generator</h3>
              <p className="small text-muted flex-grow-1 mb-3">
                Build model answers and point-wise marking schemes linked 1-to-1 to a real
                question paper with ambiguity flags and partial-mark checks.
              </p>
              <div className="d-flex gap-2">
                <Link href="/answer-keys/new" className="btn btn-primary btn-sm flex-grow-1">
                  Create Key
                </Link>
                <Link href="/answer-keys" className="btn btn-outline-secondary btn-sm">
                  View All
                </Link>
              </div>
            </div>
          </div>

          <div className="col-md-4">
            <div className="tai-card tai-card-hover p-4 h-100 d-flex flex-column">
              <div className="d-flex align-items-center justify-content-between mb-3">
                <div className="tai-icon-badge bg-info-subtle text-info-emphasis">
                  <i className="bi bi-journal-bookmark" aria-hidden="true" />
                </div>
                <span className="badge text-bg-light border text-secondary">
                  {lessonPlanCount} in session
                </span>
              </div>
              <h3 className="h5 fw-semibold mb-1">Lesson Planner</h3>
              <p className="small text-muted flex-grow-1 mb-3">
                Design daily, weekly, monthly, or chapter-wise plans with objectives, timed
                activities, assessments, differentiation, and period-fit validation.
              </p>
              <div className="d-flex gap-2">
                <Link href="/lesson-plans/new" className="btn btn-primary btn-sm flex-grow-1">
                  Create Plan
                </Link>
                <Link href="/lesson-plans" className="btn btn-outline-secondary btn-sm">
                  View All
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Session metrics */}
      <section aria-label="Session statistics">
        <div className="row g-3">
          {[
            { label: "Total in Session", value: resources.length, icon: "bi-collection", tone: "text-tai-primary" },
            { label: "Drafts Pending Review", value: draftCount, icon: "bi-pencil-square", tone: "text-warning-emphasis" },
            { label: "Marked Reviewed", value: reviewedCount, icon: "bi-check2-circle", tone: "text-success" },
            { label: "Default Subjects", value: settings.subjects.length, icon: "bi-book", tone: "text-info-emphasis" },
          ].map((stat) => (
            <div className="col-6 col-lg-3" key={stat.label}>
              <div className="tai-card p-3 d-flex align-items-center justify-content-between">
                <div>
                  <div className="small text-muted">{stat.label}</div>
                  <div className={`h4 fw-bold mb-0 ${stat.tone}`}>{stat.value}</div>
                </div>
                <i className={`bi ${stat.icon} fs-3 text-muted opacity-50`} aria-hidden="true" />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recent resources + roadmap */}
      <div className="row g-3">
        <div className="col-lg-8">
          <div className="tai-card h-100">
            <div className="px-4 py-3 border-bottom d-flex align-items-center justify-content-between">
              <h2 className="h6 fw-bold mb-0">Recent Session Resources</h2>
              <Link href="/resources" className="small text-decoration-none text-nowrap flex-shrink-0">
                Manage workspace <i className="bi bi-arrow-right ms-1" />
              </Link>
            </div>
            {recentResources.length === 0 ? (
              <div className="p-4 text-center text-muted small">
                <i className="bi bi-inbox fs-2 d-block mb-2 opacity-50" aria-hidden="true" />
                No items created in this session yet. Use a module above or load a fictional sample
                draft to explore editing, validation, and DOCX/PDF export.
              </div>
            ) : (
              <div className="list-group list-group-flush">
                {recentResources.map((r) => (
                  <div
                    key={r.id}
                    className="list-group-item px-4 py-3 d-flex flex-wrap align-items-center justify-content-between gap-2"
                  >
                    <div className="min-w-0">
                      <Link
                        href={resourceHref(r.type, r.id)}
                        className="fw-semibold text-decoration-none text-dark d-block text-truncate"
                      >
                        {r.title}
                      </Link>
                      <div className="d-flex flex-wrap align-items-center gap-2 mt-1">
                        <TypeBadge type={r.type} />
                        <StatusBadge status={r.status} />
                        <OriginBadge origin={r.origin} />
                        <span className="small text-muted">
                          {r.board} · {r.classLevel} · {r.subject} · {formatDateTime(r.updatedAt)}
                        </span>
                      </div>
                    </div>
                    <div className="d-flex gap-1">
                      <Link
                        href={resourceHref(r.type, r.id)}
                        className="btn btn-sm btn-outline-primary"
                      >
                        Open
                      </Link>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-secondary"
                        title="Duplicate in session"
                        onClick={() => duplicateResource(r.id)}
                      >
                        <i className="bi bi-copy" />
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-danger"
                        title="Delete from session"
                        onClick={() => deleteResource(r.id)}
                      >
                        <i className="bi bi-trash" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4 d-flex flex-column gap-3">
          <div className="tai-card p-4">
            <div className="d-flex align-items-center justify-content-between mb-2">
              <h2 className="h6 fw-bold mb-0">Exhibition Walkthrough</h2>
              <span className="badge bg-info-subtle text-info-emphasis border border-info-subtle">
                Demo Ready
              </span>
            </div>
            <p className="small text-muted mb-2">
              Sample demos are clearly labelled <strong>Sample Demo Data</strong> and never pretend
              to be live AI calls.
            </p>
            <ol className="small ps-3 mb-3 d-flex flex-column gap-1 text-secondary">
              <li>Create or load a 40-mark Science Question Paper.</li>
              <li>Generate its 1-to-1 linked Answer Key & rubric.</li>
              <li>Build a chapter-wise Lesson Plan with fixed timing.</li>
              <li>Download ready-to-print DOCX and PDF files.</li>
            </ol>
            <button
              type="button"
              className="btn btn-sm btn-outline-primary w-100"
              onClick={handleLoadDemoSuite}
            >
              <i className="bi bi-collection-play me-1" aria-hidden="true" />
              Load Full Demo Suite (No API Key Needed)
            </button>
          </div>

          <div className="tai-card p-4 flex-grow-1">
            <h2 className="h6 fw-bold mb-1">Future Roadmap</h2>
            <p className="small text-muted mb-3">
              Planned modules intentionally excluded from this release; architecture seams are ready.
            </p>
            <div className="d-flex flex-column gap-3">
              {FUTURE_MODULES.map((mod) => (
                <div key={mod.id} className="border rounded-3 p-3 bg-light">
                  <div className="d-flex align-items-center justify-content-between mb-1">
                    <span className="fw-semibold small">{mod.name}</span>
                    <span className="badge text-bg-light border text-muted">Planned</span>
                  </div>
                  <p className="small text-muted mb-0">{mod.tagline}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

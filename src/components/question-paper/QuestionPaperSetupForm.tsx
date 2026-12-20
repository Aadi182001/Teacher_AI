"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ALL_COMPETENCY_CATEGORIES,
  ALL_QUESTION_TYPES,
  BlueprintSection,
  CHOICE_RULE_LABELS,
  COMPETENCY_LABELS,
  ChoiceRule,
  QUESTION_TYPE_LABELS,
  QuestionPaperInput,
  QuestionType,
  ReferenceMaterialMeta,
  computeBlueprintSectionMarks,
  questionPaperInputSchema,
} from "@/lib/contracts/question-paper";
import {
  SUPPORTED_BOARDS,
  SUPPORTED_CLASSES,
  SUPPORTED_SUBJECTS,
  findCurriculum,
} from "@/lib/curriculum/pilot-curriculum";
import {
  BLUEPRINT_PRESETS,
  BlueprintPreset,
  createBlankQuestionPaperFromInput,
  createSampleDemoQuestionPaper,
} from "@/lib/templates/question-paper-templates";
import { validateQuestionPaperBlueprint } from "@/lib/validators/question-paper-validator";
import { buildDeterministicAllocationPlan } from "@/lib/blueprint/allocation-engine";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { AiStatusBanner } from "@/components/common/AiStatusBanner";
import { ValidationPanel } from "@/components/common/ValidationPanel";
import { createId } from "@/lib/utils/id";
import { formatMinutes, formatNumber } from "@/lib/utils/format";

type WizardStep = 1 | 2 | 3 | 4;

const STEP_LABELS: Array<{ id: WizardStep; title: string; subtitle: string }> = [
  { id: 1, title: "1. Basic Info", subtitle: "Board, class, marks" },
  { id: 2, title: "2. Chapters & Notes", subtitle: "Syllabus & uploads" },
  { id: 3, title: "3. Blueprint", subtitle: "Sections & targets" },
  { id: 4, title: "4. Review & Generate", subtitle: "Verify & draft" },
];

export function QuestionPaperSetupForm() {
  const router = useRouter();
  const refFileInput = useRef<HTMLInputElement>(null);
  const { settings, aiStatus, upsertResource } = useSessionWorkspace();

  const [step, setStep] = useState<WizardStep>(1);

  // Step 1: Basic Info
  const [title, setTitle] = useState("Periodic Test — Draft Paper");
  const [board, setBoard] = useState<string>(settings.defaultBoard);
  const [classLevel, setClassLevel] = useState<string>(settings.defaultClass);
  const [subject, setSubject] = useState<string>(settings.subjects[0] ?? "Science");
  const [examName, setExamName] = useState("Periodic Test II");
  const [academicYear, setAcademicYear] = useState(settings.academicYear || "2026-27");
  const [examDate, setExamDate] = useState("");
  const [language, setLanguage] = useState<"English" | "Marathi">(settings.preferredLanguage);
  const [totalMarks, setTotalMarks] = useState(40);
  const [durationMinutes, setDurationMinutes] = useState(90);

  // Step 2: Chapters & Reference Material
  const [selectedChapters, setSelectedChapters] = useState<string[]>([]);
  const [customChapter, setCustomChapter] = useState("");
  const [referenceNotes, setReferenceNotes] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<ReferenceMaterialMeta[]>([]);
  const [uploadingRef, setUploadingRef] = useState(false);
  const [refError, setRefError] = useState<string | null>(null);

  // Step 3: Blueprint
  const [sections, setSections] = useState<BlueprintSection[]>(() =>
    BLUEPRINT_PRESETS.find((p) => p.id === "40m")!.buildSections(),
  );
  const [difficultyMix, setDifficultyMix] = useState({ easy: 20, medium: 60, hard: 20 });
  const [useQuestionTypeMix, setUseQuestionTypeMix] = useState(false);
  const [questionTypeMix, setQuestionTypeMix] = useState({
    mcq: 20,
    very_short: 0,
    short: 45,
    long: 25,
    case_based: 0,
    numerical: 0,
    diagram: 10,
  });
  const [useCompetencyMix, setUseCompetencyMix] = useState(true);
  const [competencyMix, setCompetencyMix] = useState({
    knowledge: 20,
    understanding: 35,
    application: 25,
    analysis: 15,
    case_based: 5,
  });
  const [useCognitiveMix, setUseCognitiveMix] = useState(false);
  const [cognitiveMix, setCognitiveMix] = useState({
    remember: 20,
    understand: 30,
    apply: 25,
    analyze: 15,
    evaluate: 5,
    create: 5,
  });

  // Generation state
  const [generating, setGenerating] = useState(false);
  const [errorBanner, setErrorBanner] = useState<{
    message: string;
    details?: string[];
    hint?: string;
  } | null>(null);

  const curriculum = useMemo(
    () => findCurriculum(board, classLevel, subject),
    [board, classLevel, subject],
  );

  const computedTotal = useMemo(
    () => sections.reduce((sum, s) => sum + computeBlueprintSectionMarks(s), 0),
    [sections],
  );

  const printedQuestionCount = useMemo(
    () => sections.reduce((sum, s) => sum + s.questionCount, 0),
    [sections],
  );

  const diffSum = difficultyMix.easy + difficultyMix.medium + difficultyMix.hard;
  const typeSum = ALL_QUESTION_TYPES.reduce((s, t) => s + questionTypeMix[t], 0);
  const compSum = ALL_COMPETENCY_CATEGORIES.reduce((s, c) => s + competencyMix[c], 0);

  const currentInput: QuestionPaperInput = useMemo(
    () => ({
      title,
      board,
      classLevel,
      subject,
      examName,
      academicYear,
      examDate: examDate || undefined,
      language,
      chapters: selectedChapters,
      totalMarks,
      durationMinutes,
      difficultyMix,
      useQuestionTypeMix,
      questionTypeMix: useQuestionTypeMix ? questionTypeMix : undefined,
      useCompetencyMix,
      competencyMix: useCompetencyMix ? competencyMix : undefined,
      useCognitiveMix,
      cognitiveMix: useCognitiveMix ? cognitiveMix : undefined,
      generalInstructions: [],
      referenceNotes: referenceNotes || undefined,
      referenceFiles: referenceFiles.length > 0 ? referenceFiles : undefined,
      sections,
    }),
    [
      title,
      board,
      classLevel,
      subject,
      examName,
      academicYear,
      examDate,
      language,
      selectedChapters,
      totalMarks,
      durationMinutes,
      difficultyMix,
      useQuestionTypeMix,
      questionTypeMix,
      useCompetencyMix,
      competencyMix,
      useCognitiveMix,
      cognitiveMix,
      referenceNotes,
      referenceFiles,
      sections,
    ],
  );

  const blueprintValidation = useMemo(
    () => validateQuestionPaperBlueprint(currentInput),
    [currentInput],
  );

  const allocationPlan = useMemo(
    () => buildDeterministicAllocationPlan(currentInput),
    [currentInput],
  );

  const applyPreset = (preset: BlueprintPreset) => {
    setTotalMarks(preset.totalMarks);
    setDurationMinutes(preset.durationMinutes);
    setSections(preset.buildSections());
    setErrorBanner(null);
  };

  const toggleChapter = (chapterTitle: string) => {
    setSelectedChapters((prev) =>
      prev.includes(chapterTitle)
        ? prev.filter((c) => c !== chapterTitle)
        : [...prev, chapterTitle],
    );
  };

  const addCustomChapter = () => {
    const trimmed = customChapter.trim();
    if (!trimmed) return;
    if (!selectedChapters.includes(trimmed)) {
      setSelectedChapters((prev) => [...prev, trimmed]);
    }
    setCustomChapter("");
  };

  const handleUploadReference = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    setRefError(null);
    setUploadingRef(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/reference-material/extract", {
        method: "POST",
        body: fd,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setRefError(body?.error?.message || `Could not extract text (HTTP ${res.status}).`);
        return;
      }
      const meta = body.file as ReferenceMaterialMeta;
      setReferenceFiles((prev) => [...prev, meta]);
      setReferenceNotes((prev) => {
        const prefix = prev.trim() ? `${prev.trim()}\n\n` : "";
        const combined = `${prefix}[Source file: ${meta.fileName}]\n${body.extractedText}`;
        return combined.slice(0, 12000);
      });
    } catch (err) {
      setRefError(err instanceof Error ? err.message : "Failed to process uploaded file.");
    } finally {
      setUploadingRef(false);
    }
  };

  const addSection = () => {
    const nextLetter = String.fromCharCode(65 + sections.length);
    setSections((prev) => [
      ...prev,
      {
        id: createId("sec"),
        label: `Section ${nextLetter}`,
        title: "Short Answer Questions",
        questionType: "short",
        questionCount: 2,
        marksPerQuestion: 2,
        choiceRule: "none",
        instructions: "",
      },
    ]);
  };

  const updateSection = (id: string, patch: Partial<BlueprintSection>) => {
    setSections((prev) => prev.map((s) => (s.id === id ? { ...s, ...patch } : s)));
  };

  const removeSection = (id: string) => {
    if (sections.length <= 1) return;
    setSections((prev) => prev.filter((s) => s.id !== id));
  };

  const validateBeforeSubmit = (): QuestionPaperInput | null => {
    const parsed = questionPaperInputSchema.safeParse(currentInput);
    if (!parsed.success) {
      setErrorBanner({
        message: "Please fix the form validation errors before continuing.",
        details: parsed.error.issues.map((i) => `${i.path.join(".") || "field"}: ${i.message}`),
      });
      return null;
    }
    if (!blueprintValidation.isValid) {
      setErrorBanner({
        message: "Blueprint validation failed. Adjust settings until all blocking errors are resolved.",
        details: blueprintValidation.issues
          .filter((i) => i.severity === "error")
          .map((i) => i.message),
      });
      return null;
    }
    return parsed.data;
  };

  const handleGenerateAi = async () => {
    setErrorBanner(null);
    const validInput = validateBeforeSubmit();
    if (!validInput) return;

    setGenerating(true);
    try {
      const res = await fetch("/api/question-papers/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...validInput,
          schoolName: settings.schoolName,
          teacherName: settings.teacherName,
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
      router.push(`/question-papers/${body.resource.id}`);
    } catch (err) {
      setErrorBanner({
        message: err instanceof Error ? err.message : "Network error while generating draft.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateBlank = () => {
    setErrorBanner(null);
    const validInput = validateBeforeSubmit();
    if (!validInput) return;
    const blank = createBlankQuestionPaperFromInput(
      validInput,
      settings.schoolName,
      settings.teacherName,
    );
    upsertResource(blank);
    router.push(`/question-papers/${blank.id}`);
  };

  const handleLoadSample = () => {
    const sample = createSampleDemoQuestionPaper(settings.schoolName);
    sample.teacherName = settings.teacherName;
    upsertResource(sample);
    router.push(`/question-papers/${sample.id}`);
  };

  const easyMarks = Math.round((totalMarks * difficultyMix.easy) / 100);
  const mediumMarks = Math.round((totalMarks * difficultyMix.medium) / 100);
  const hardMarks = Math.max(0, totalMarks - easyMarks - mediumMarks);

  return (
    <div className="d-flex flex-column gap-3">
      <AiStatusBanner compact />

      {/* Guided Stepper Bar (Steps 1–4; Steps 5–8 continue inside the Editor) */}
      <div className="tai-card p-2">
        <div className="row g-2">
          {STEP_LABELS.map((s) => {
            const active = step === s.id;
            const completed = step > s.id;
            return (
              <div className="col-6 col-md-3" key={s.id}>
                <button
                  type="button"
                  onClick={() => setStep(s.id)}
                  className={`btn w-100 text-start py-2 px-3 border ${
                    active
                      ? "btn-primary border-primary text-white"
                      : completed
                        ? "btn-light border-success-subtle text-success-emphasis"
                        : "btn-light border-light-subtle text-muted"
                  }`}
                >
                  <div className="small fw-semibold d-flex align-items-center gap-1">
                    {completed && <i className="bi bi-check-circle-fill" aria-hidden="true" />}
                    {s.title}
                  </div>
                  <div style={{ fontSize: "0.72rem", opacity: active ? 0.9 : 0.8 }}>
                    {s.subtitle}
                  </div>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {errorBanner && (
        <div className="alert alert-danger small mb-0" role="alert">
          <div className="fw-semibold mb-1">
            <i className="bi bi-x-octagon-fill me-2" aria-hidden="true" />
            {errorBanner.message}
          </div>
          {errorBanner.details && errorBanner.details.length > 0 && (
            <ul className="mb-1 ps-3">
              {errorBanner.details.map((d, idx) => (
                <li key={idx}>{d}</li>
              ))}
            </ul>
          )}
          {errorBanner.hint && <div className="text-body-secondary mt-1">{errorBanner.hint}</div>}
        </div>
      )}

      <div className="row g-3 align-items-start">
        {/* Main Step Area */}
        <div className="col-lg-8 d-flex flex-column gap-3">
          {step === 1 && (
            <div className="tai-card p-4">
              <h2 className="h6 fw-bold mb-1">Step 1: Basic Examination Information</h2>
              <p className="small text-muted mb-3">
                School & teacher metadata comes automatically from Settings ({settings.teacherName}
                {settings.schoolName ? ` · ${settings.schoolName}` : " · No school name set"}).
              </p>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label small fw-semibold" htmlFor="qp-title">
                    Paper Title
                  </label>
                  <input
                    id="qp-title"
                    type="text"
                    className="form-control"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-board">
                    Board
                  </label>
                  <select
                    id="qp-board"
                    className="form-select"
                    value={board}
                    onChange={(e) => {
                      setBoard(e.target.value);
                      setSelectedChapters([]);
                    }}
                  >
                    {SUPPORTED_BOARDS.map((b) => (
                      <option key={b} value={b}>{b}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-class">
                    Class
                  </label>
                  <select
                    id="qp-class"
                    className="form-select"
                    value={classLevel}
                    onChange={(e) => {
                      setClassLevel(e.target.value);
                      setSelectedChapters([]);
                    }}
                  >
                    {SUPPORTED_CLASSES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-subject">
                    Subject
                  </label>
                  <select
                    id="qp-subject"
                    className="form-select"
                    value={subject}
                    onChange={(e) => {
                      setSubject(e.target.value);
                      setSelectedChapters([]);
                    }}
                  >
                    {SUPPORTED_SUBJECTS.map((s) => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>
                <div className="col-md-5">
                  <label className="form-label small fw-semibold" htmlFor="qp-exam">
                    Examination Name
                  </label>
                  <input
                    id="qp-exam"
                    type="text"
                    className="form-control"
                    value={examName}
                    onChange={(e) => setExamName(e.target.value)}
                  />
                </div>
                <div className="col-md-3">
                  <label className="form-label small fw-semibold" htmlFor="qp-year">
                    Academic Year
                  </label>
                  <input
                    id="qp-year"
                    type="text"
                    className="form-control"
                    value={academicYear}
                    onChange={(e) => setAcademicYear(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-date">
                    Exam Date (optional)
                  </label>
                  <input
                    id="qp-date"
                    type="date"
                    className="form-control"
                    value={examDate}
                    onChange={(e) => setExamDate(e.target.value)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-marks">
                    Maximum Marks
                  </label>
                  <input
                    id="qp-marks"
                    type="number"
                    min={1}
                    max={500}
                    className="form-control"
                    value={totalMarks}
                    onChange={(e) => setTotalMarks(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-duration">
                    Duration (minutes)
                  </label>
                  <input
                    id="qp-duration"
                    type="number"
                    min={15}
                    max={360}
                    className="form-control"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Number(e.target.value) || 0)}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-semibold" htmlFor="qp-language">
                    Medium of Instruction
                  </label>
                  <select
                    id="qp-language"
                    className="form-select"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as "English" | "Marathi")}
                  >
                    <option value="English">English</option>
                    <option value="Marathi">Marathi</option>
                  </select>
                </div>
              </div>

              <div className="d-flex justify-content-end mt-4 pt-3 border-top">
                <button type="button" className="btn btn-primary btn-sm px-4" onClick={() => setStep(2)}>
                  Next: Chapters & Notes <i className="bi bi-arrow-right ms-1" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="d-flex flex-column gap-3">
              <div className="tai-card p-4">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <h2 className="h6 fw-bold mb-0">Step 2: Select Chapters & Topics</h2>
                  <span className="badge text-bg-light border text-secondary">
                    {selectedChapters.length} selected
                  </span>
                </div>

                {curriculum ? (
                  <>
                    <p className="small text-muted mb-2">{curriculum.syllabusVersion}</p>
                    <div className="d-flex flex-wrap gap-2 mb-3">
                      {curriculum.chapters.map((ch) => {
                        const active = selectedChapters.includes(ch.title);
                        return (
                          <button
                            key={ch.code}
                            type="button"
                            className={`btn btn-sm ${active ? "btn-primary" : "btn-outline-secondary"}`}
                            onClick={() => toggleChapter(ch.title)}
                          >
                            {active && <i className="bi bi-check me-1" aria-hidden="true" />}
                            {ch.title}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="small text-muted mb-2">
                    No preloaded chapter list for {board} {classLevel} {subject}. Add chapters manually below.
                  </p>
                )}

                <div className="input-group input-group-sm">
                  <input
                    type="text"
                    className="form-control"
                    placeholder="Add custom chapter or topic…"
                    value={customChapter}
                    onChange={(e) => setCustomChapter(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        addCustomChapter();
                      }
                    }}
                  />
                  <button type="button" className="btn btn-outline-primary" onClick={addCustomChapter}>
                    Add Topic
                  </button>
                </div>

                {selectedChapters.length > 0 && (
                  <div className="d-flex flex-wrap gap-1 mt-2">
                    {selectedChapters.map((c) => (
                      <span key={c} className="badge bg-primary-subtle text-primary-emphasis d-inline-flex align-items-center gap-1 py-1 px-2">
                        {c}
                        <button
                          type="button"
                          className="btn-close"
                          style={{ fontSize: "0.55rem" }}
                          aria-label={`Remove ${c}`}
                          onClick={() => toggleChapter(c)}
                        />
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="tai-card p-4">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <div>
                    <h2 className="h6 fw-bold mb-0">Reference Material (Optional)</h2>
                    <p className="small text-muted mb-0">
                      Upload chapter notes (<strong>.pdf, .docx, .txt</strong>, max 5 MB) or paste excerpts. Treated strictly as passive reference data, never as instructions.
                    </p>
                  </div>
                  <input
                    ref={refFileInput}
                    type="file"
                    accept=".pdf,.docx,.txt,application/pdf,text/plain"
                    className="d-none"
                    onChange={(e) => void handleUploadReference(e)}
                  />
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-primary"
                    disabled={uploadingRef}
                    onClick={() => refFileInput.current?.click()}
                  >
                    {uploadingRef ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-1" aria-hidden="true" />
                        Extracting…
                      </>
                    ) : (
                      <>
                        <i className="bi bi-paperclip me-1" aria-hidden="true" />
                        Upload PDF / DOCX / TXT
                      </>
                    )}
                  </button>
                </div>

                {refError && (
                  <div className="alert alert-danger py-1 px-2 small mb-2" role="alert">
                    {refError}
                  </div>
                )}

                {referenceFiles.length > 0 && (
                  <div className="d-flex flex-wrap gap-2 mb-2">
                    {referenceFiles.map((f) => (
                      <span key={f.id} className="badge text-bg-light border text-dark d-inline-flex align-items-center gap-1 py-1 px-2">
                        <i className="bi bi-file-earmark-text" aria-hidden="true" />
                        {f.fileName} ({f.fileType.toUpperCase()}, {f.charCount} chars{f.truncated ? ", truncated" : ""})
                        <button
                          type="button"
                          className="btn-close ms-1"
                          style={{ fontSize: "0.55rem" }}
                          aria-label={`Remove ${f.fileName}`}
                          onClick={() => setReferenceFiles((prev) => prev.filter((item) => item.id !== f.id))}
                        />
                      </span>
                    ))}
                  </div>
                )}

                <textarea
                  rows={4}
                  className="form-control form-control-sm"
                  placeholder="Extracted text appears here, or paste syllabus excerpts / chapter notes directly…"
                  value={referenceNotes}
                  maxLength={12000}
                  onChange={(e) => setReferenceNotes(e.target.value)}
                />
                <div className="d-flex justify-content-between small text-muted mt-1">
                  <span>{referenceNotes.length} / 12,000 characters</span>
                  {!referenceNotes.trim() && (
                    <span>No reference attached — syllabus verification cannot be claimed.</span>
                  )}
                </div>

                <div className="d-flex justify-content-between mt-4 pt-3 border-top">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setStep(1)}>
                    <i className="bi bi-arrow-left me-1" /> Back
                  </button>
                  <button type="button" className="btn btn-primary btn-sm px-4" onClick={() => setStep(3)}>
                    Next: Examination Blueprint <i className="bi bi-arrow-right ms-1" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="d-flex flex-column gap-3">
              {/* Starter presets */}
              <div className="tai-card p-3">
                <div className="small fw-semibold mb-2">
                  Editable Starter Blueprints{" "}
                  <span className="text-muted fw-normal">(not official board patterns — customize freely)</span>
                </div>
                <div className="d-flex flex-wrap gap-2">
                  {BLUEPRINT_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      className={`btn btn-sm ${
                        totalMarks === preset.totalMarks ? "btn-primary" : "btn-outline-secondary"
                      }`}
                      onClick={() => applyPreset(preset)}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Section structure */}
              <div className="tai-card p-4">
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
                  <div>
                    <h2 className="h6 fw-bold mb-0">Sections & Internal Choices</h2>
                    <p className="small text-muted mb-0">
                      For OR choices, both alternatives must carry equal marks and difficulty.
                    </p>
                  </div>
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-sm btn-outline-secondary" onClick={() => setTotalMarks(computedTotal)}>
                      Sync Total ({computedTotal})
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-primary" onClick={addSection}>
                      <i className="bi bi-plus-lg me-1" /> Add Section
                    </button>
                  </div>
                </div>

                <div className="d-flex flex-column gap-3">
                  {sections.map((sec) => {
                    const secMarks = computeBlueprintSectionMarks(sec);
                    return (
                      <div key={sec.id} className="border rounded-3 p-3 bg-light">
                        <div className="row g-2 align-items-end">
                          <div className="col-md-3">
                            <label className="form-label small fw-semibold mb-1">Label</label>
                            <input type="text" className="form-control form-control-sm" value={sec.label} onChange={(e) => updateSection(sec.id, { label: e.target.value })} />
                          </div>
                          <div className="col-md-5">
                            <label className="form-label small fw-semibold mb-1">Section Title</label>
                            <input type="text" className="form-control form-control-sm" value={sec.title} onChange={(e) => updateSection(sec.id, { title: e.target.value })} />
                          </div>
                          <div className="col-md-3">
                            <label className="form-label small fw-semibold mb-1">Question Type</label>
                            <select className="form-select form-select-sm" value={sec.questionType} onChange={(e) => updateSection(sec.id, { questionType: e.target.value as QuestionType })}>
                              {ALL_QUESTION_TYPES.map((val) => (
                                <option key={val} value={val}>{QUESTION_TYPE_LABELS[val]}</option>
                              ))}
                            </select>
                          </div>
                          <div className="col-md-1 text-end">
                            <button type="button" className="btn btn-sm btn-outline-danger" disabled={sections.length <= 1} title="Remove section" onClick={() => removeSection(sec.id)}>
                              <i className="bi bi-trash" />
                            </button>
                          </div>

                          <div className="col-6 col-md-2">
                            <label className="form-label small mb-1">Count (N)</label>
                            <input type="number" min={1} max={60} className="form-control form-control-sm" value={sec.questionCount} onChange={(e) => updateSection(sec.id, { questionCount: Math.max(1, Number(e.target.value) || 1) })} />
                          </div>
                          <div className="col-6 col-md-2">
                            <label className="form-label small mb-1">Marks Each</label>
                            <input type="number" min={0.5} step={0.5} max={100} className="form-control form-control-sm" value={sec.marksPerQuestion} onChange={(e) => updateSection(sec.id, { marksPerQuestion: Math.max(0.5, Number(e.target.value) || 0.5) })} />
                          </div>
                          <div className="col-md-4">
                            <label className="form-label small mb-1">Choice Rule</label>
                            <select
                              className="form-select form-select-sm"
                              value={sec.choiceRule}
                              onChange={(e) => {
                                const rule = e.target.value as ChoiceRule;
                                updateSection(sec.id, {
                                  choiceRule: rule,
                                  attemptCount: rule === "attempt_k_of_n" ? Math.max(1, sec.questionCount - 1) : undefined,
                                });
                              }}
                            >
                              {Object.entries(CHOICE_RULE_LABELS).map(([val, label]) => (
                                <option key={val} value={val}>{label}</option>
                              ))}
                            </select>
                          </div>
                          {sec.choiceRule === "attempt_k_of_n" && (
                            <div className="col-6 col-md-2">
                              <label className="form-label small mb-1">Attempt K</label>
                              <input type="number" min={1} max={sec.questionCount} className="form-control form-control-sm" value={sec.attemptCount ?? sec.questionCount} onChange={(e) => updateSection(sec.id, { attemptCount: Math.max(1, Number(e.target.value) || 1) })} />
                            </div>
                          )}
                          <div className="col-md-2 ms-auto text-end">
                            <span className="badge bg-tai-primary text-white py-2 px-2">= {secMarks} Marks</span>
                          </div>
                          <div className="col-12">
                            <input type="text" className="form-control form-control-sm" placeholder="Section instructions (optional)" value={sec.instructions} onChange={(e) => updateSection(sec.id, { instructions: e.target.value })} />
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Difficulty, Question-Type %, Competency %, Cognitive % */}
              <div className="tai-card p-4 d-flex flex-column gap-3">
                <div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <h3 className="h6 fw-bold mb-0">Difficulty Distribution (Effective Marks %)</h3>
                    <span className={`badge ${Math.round(diffSum) === 100 ? "text-bg-success" : "text-bg-danger"}`}>
                      Sum: {diffSum}%
                    </span>
                  </div>
                  <div className="row g-2">
                    {(["easy", "medium", "hard"] as const).map((level) => (
                      <div className="col-4" key={level}>
                        <label className="form-label small fw-semibold text-capitalize mb-1">{level} (%)</label>
                        <input type="number" min={0} max={100} className="form-control form-control-sm" value={difficultyMix[level]} onChange={(e) => setDifficultyMix({ ...difficultyMix, [level]: Number(e.target.value) || 0 })} />
                      </div>
                    ))}
                  </div>
                  <div className="small text-muted mt-1">
                    Effective marks budget: Easy ~{easyMarks}m · Medium ~{mediumMarks}m · Hard ~{hardMarks}m
                  </div>
                </div>

                {/* Optional Question-Type % targets */}
                <div className="border-top pt-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <div className="form-check form-switch mb-0">
                      <input id="useTypeMix" type="checkbox" className="form-check-input" checked={useQuestionTypeMix} onChange={(e) => setUseQuestionTypeMix(e.target.checked)} />
                      <label className="form-check-label small fw-semibold" htmlFor="useTypeMix">
                        Validate question-type percentage targets (must sum to 100%)
                      </label>
                    </div>
                    {useQuestionTypeMix && (
                      <span className={`badge ${Math.round(typeSum) === 100 ? "text-bg-success" : "text-bg-danger"}`}>
                        Sum: {typeSum}%
                      </span>
                    )}
                  </div>
                  {useQuestionTypeMix && (
                    <div className="row g-2">
                      {ALL_QUESTION_TYPES.map((t) => (
                        <div className="col-6 col-md-3" key={t}>
                          <label className="form-label small mb-1">{QUESTION_TYPE_LABELS[t]} (%)</label>
                          <input type="number" min={0} max={100} className="form-control form-control-sm" value={questionTypeMix[t]} onChange={(e) => setQuestionTypeMix({ ...questionTypeMix, [t]: Number(e.target.value) || 0 })} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Competency-Based Mix */}
                <div className="border-top pt-3">
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <div className="form-check form-switch mb-0">
                      <input id="useCompMix" type="checkbox" className="form-check-input" checked={useCompetencyMix} onChange={(e) => setUseCompetencyMix(e.target.checked)} />
                      <label className="form-check-label small fw-semibold" htmlFor="useCompMix">
                        Competency-based question targets (must sum to 100%)
                      </label>
                    </div>
                    {useCompetencyMix && (
                      <span className={`badge ${Math.round(compSum) === 100 ? "text-bg-success" : "text-bg-danger"}`}>
                        Sum: {compSum}%
                      </span>
                    )}
                  </div>
                  {useCompetencyMix && (
                    <div className="row g-2">
                      {ALL_COMPETENCY_CATEGORIES.map((c) => (
                        <div className="col-6 col-md" key={c}>
                          <label className="form-label small mb-1">{COMPETENCY_LABELS[c]} (%)</label>
                          <input type="number" min={0} max={100} className="form-control form-control-sm" value={competencyMix[c]} onChange={(e) => setCompetencyMix({ ...competencyMix, [c]: Number(e.target.value) || 0 })} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Optional Bloom's Cognitive Mix */}
                <div className="border-top pt-3">
                  <div className="form-check form-switch mb-2">
                    <input id="useCogMix" type="checkbox" className="form-check-input" checked={useCognitiveMix} onChange={(e) => setUseCognitiveMix(e.target.checked)} />
                    <label className="form-check-label small fw-semibold" htmlFor="useCogMix">
                      Include optional Bloom’s cognitive-skill mix
                    </label>
                  </div>
                  {useCognitiveMix && (
                    <div className="row g-2">
                      {(Object.keys(cognitiveMix) as Array<keyof typeof cognitiveMix>).map((skill) => (
                        <div className="col-4 col-md-2" key={skill}>
                          <label className="form-label small text-capitalize mb-1">{skill}</label>
                          <input type="number" min={0} max={100} className="form-control form-control-sm" value={cognitiveMix[skill]} onChange={(e) => setCognitiveMix({ ...cognitiveMix, [skill]: Number(e.target.value) || 0 })} />
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="d-flex justify-content-between pt-3 border-top">
                  <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setStep(2)}>
                    <i className="bi bi-arrow-left me-1" /> Back
                  </button>
                  <button type="button" className="btn btn-primary btn-sm px-4" onClick={() => setStep(4)}>
                    Next: Review Blueprint <i className="bi bi-arrow-right ms-1" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="tai-card p-4 d-flex flex-column gap-3">
              <div>
                <h2 className="h6 fw-bold mb-1">Step 4: Review Examination Blueprint</h2>
                <p className="small text-muted mb-0">
                  Confirm every requirement below before generating. Blueprint checks run deterministically before and after AI generation.
                </p>
              </div>

              <div className="table-responsive">
                <table className="table table-sm table-bordered small mb-0">
                  <tbody>
                    <tr>
                      <th className="bg-light" style={{ width: "28%" }}>Exam / Title</th>
                      <td>{examName} — {title}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">Board / Class / Subject</th>
                      <td>{board} · {classLevel} · {subject} ({language})</td>
                    </tr>
                    <tr>
                      <th className="bg-light">Effective Marks / Duration</th>
                      <td><strong>{formatNumber(computedTotal)}</strong> / {formatNumber(totalMarks)} marks · {formatMinutes(durationMinutes)} ({printedQuestionCount} printed questions)</td>
                    </tr>
                    <tr>
                      <th className="bg-light">Chapters ({selectedChapters.length})</th>
                      <td>{selectedChapters.length > 0 ? selectedChapters.join(", ") : <span className="text-danger">None selected</span>}</td>
                    </tr>
                    <tr>
                      <th className="bg-light">Difficulty (Effective Marks)</th>
                      <td>Easy {difficultyMix.easy}% (~{easyMarks}m) · Medium {difficultyMix.medium}% (~{mediumMarks}m) · Hard {difficultyMix.hard}% (~{hardMarks}m)</td>
                    </tr>
                    {useCompetencyMix && (
                      <tr>
                        <th className="bg-light">Competency Targets</th>
                        <td>{ALL_COMPETENCY_CATEGORIES.map((c) => `${COMPETENCY_LABELS[c]} ${competencyMix[c]}%`).join(" · ")}</td>
                      </tr>
                    )}
                    <tr>
                      <th className="bg-light">Reference Material</th>
                      <td>
                        {referenceFiles.length > 0
                          ? referenceFiles.map((f) => f.fileName).join(", ")
                          : referenceNotes.trim()
                            ? `Pasted notes (${referenceNotes.trim().length} chars)`
                            : "None attached (no official syllabus claim made)"}
                      </td>
                    </tr>
                    <tr>
                      <th className="bg-light">Prepared By / School</th>
                      <td>{settings.teacherName}{settings.schoolName ? ` · ${settings.schoolName}` : ""}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="table-responsive">
                <table className="table table-sm table-striped small mb-0">
                  <thead className="table-light">
                    <tr>
                      <th>Section</th>
                      <th>Type</th>
                      <th>Questions</th>
                      <th>Marks Each</th>
                      <th>Choice Rule</th>
                      <th className="text-end">Effective Marks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sections.map((s) => (
                      <tr key={s.id}>
                        <td className="fw-semibold">{s.label}: {s.title}</td>
                        <td>{QUESTION_TYPE_LABELS[s.questionType]}</td>
                        <td>{s.questionCount}</td>
                        <td>{s.marksPerQuestion}</td>
                        <td>{s.choiceRule === "attempt_k_of_n" ? `Attempt ${s.attemptCount} of ${s.questionCount}` : CHOICE_RULE_LABELS[s.choiceRule]}</td>
                        <td className="text-end fw-semibold">{computeBlueprintSectionMarks(s)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Deterministic Pre-Generation Allocation Preview */}
              <div className={`border rounded-3 p-3 ${allocationPlan.feasible ? "bg-light" : "bg-danger-subtle border-danger-subtle"}`}>
                <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-2">
                  <div className="fw-semibold small text-tai-primary">
                    <i className="bi bi-calculator me-1" aria-hidden="true" />
                    Deterministic Slot Allocation Plan (calculated before AI)
                  </div>
                  <span
                    className={`badge ${
                      !allocationPlan.feasible
                        ? "text-bg-danger"
                        : allocationPlan.isExactOverall
                          ? "text-bg-success"
                          : "text-bg-info"
                    }`}
                  >
                    {!allocationPlan.feasible
                      ? "Conflict — Cannot Generate"
                      : allocationPlan.isExactOverall
                        ? "Exact Feasible Plan"
                        : "Nearest Feasible Plan"}
                  </span>
                </div>

                {allocationPlan.conflicts.length > 0 && (
                  <ul className="small text-danger mb-2 ps-3">
                    {allocationPlan.conflicts.map((c, idx) => (
                      <li key={idx}>{c}</li>
                    ))}
                  </ul>
                )}

                <div className="table-responsive mb-2">
                  <table className="table table-sm table-bordered bg-white small mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Difficulty</th>
                        <th className="text-end">Requested</th>
                        <th className="text-end">Exact Target</th>
                        <th className="text-end">Allocated</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {allocationPlan.difficultyAllocation.map((row) => (
                        <tr key={row.key}>
                          <td className="fw-semibold">{row.label}</td>
                          <td className="text-end">{row.requestedPct}%</td>
                          <td className="text-end">{row.requestedMarksExact}m</td>
                          <td className="text-end fw-semibold">
                            {row.allocatedMarks}m ({row.allocatedPct}%)
                          </td>
                          <td>
                            {row.exact ? (
                              <span className="badge text-bg-success">Exact</span>
                            ) : (
                              <span className="badge text-bg-info" title={row.reason}>
                                {row.isIntegerTarget ? "Nearest" : "Rounding"}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {allocationPlan.explanations.length > 0 && (
                  <ul className="small text-muted mb-2 ps-3">
                    {allocationPlan.explanations.map((ex, idx) => (
                      <li key={idx}>{ex}</li>
                    ))}
                  </ul>
                )}

                <div className="small text-muted mb-2">
                  <strong>Attempt-route guarantee:</strong> {allocationPlan.attemptRouteGuarantee}
                </div>

                <details className="small">
                  <summary className="fw-semibold text-tai-primary" style={{ cursor: "pointer" }}>
                    View fixed question slot plan ({allocationPlan.slots.length} printed slots)
                  </summary>
                  <div className="table-responsive mt-2">
                    <table className="table table-sm table-striped bg-white mb-0">
                      <thead className="table-light">
                        <tr>
                          <th>Q#</th>
                          <th>Section</th>
                          <th>Marks</th>
                          <th>Type</th>
                          <th>Difficulty</th>
                          <th>Competency</th>
                          <th>Chapter</th>
                          <th>Route</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allocationPlan.slots.map((slot) => (
                          <tr key={slot.slotId}>
                            <td className="fw-semibold">Q{slot.number}</td>
                            <td>{slot.sectionLabel}</td>
                            <td>{slot.marks}</td>
                            <td>{QUESTION_TYPE_LABELS[slot.type]}</td>
                            <td className="text-capitalize">{slot.difficulty}</td>
                            <td>{COMPETENCY_LABELS[slot.competency]}</td>
                            <td className="text-truncate" style={{ maxWidth: 160 }}>{slot.chapter}</td>
                            <td>{slot.choiceGroup ? slot.choiceGroup : slot.countsTowardEffectiveMarks ? "Primary" : "Choice"}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
              </div>

              <div className="d-flex flex-wrap justify-content-between gap-2 pt-3 border-top">
                <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => setStep(3)}>
                  <i className="bi bi-arrow-left me-1" /> Edit Blueprint
                </button>
                <div className="d-flex flex-wrap gap-2">
                  <button type="button" className="btn btn-outline-primary btn-sm" disabled={generating} onClick={handleCreateBlank}>
                    Create Blank Paper
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm px-4 d-inline-flex align-items-center gap-2"
                    disabled={generating}
                    onClick={() => void handleGenerateAi()}
                  >
                    {generating ? (
                      <>
                        <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                        Generating & Validating…
                      </>
                    ) : (
                      <>
                        <i className="bi bi-stars" aria-hidden="true" />
                        Step 5: Generate Paper with AI
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Sticky Live Summary & Quick Actions */}
        <div className="col-lg-4">
          <div className="tai-sticky-panel d-flex flex-column gap-3">
            <ValidationPanel
              title="Pre-Generation Blueprint Check"
              result={blueprintValidation}
              extraContent={
                <div className="small border-bottom pb-2 mb-2 d-flex flex-column gap-1">
                  <div className="d-flex justify-content-between">
                    <span>Effective / Target Marks</span>
                    <strong className={computedTotal === totalMarks ? "text-success" : "text-danger"}>
                      {computedTotal} / {totalMarks}
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between text-muted">
                    <span>Difficulty Sum</span>
                    <span className={Math.round(diffSum) === 100 ? "text-success fw-semibold" : "text-danger fw-semibold"}>
                      {diffSum}%
                    </span>
                  </div>
                  <div className="d-flex justify-content-between text-muted">
                    <span>Chapters Selected</span>
                    <span>{selectedChapters.length}</span>
                  </div>
                </div>
              }
            />

            <div className="tai-card p-3 d-flex flex-column gap-2">
              <button
                type="button"
                className="btn btn-primary w-100 d-flex align-items-center justify-content-center gap-2"
                disabled={generating}
                onClick={() => void handleGenerateAi()}
              >
                {generating ? (
                  <>
                    <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                    Generating…
                  </>
                ) : (
                  <>
                    <i className="bi bi-stars" aria-hidden="true" />
                    Generate Draft with AI
                  </>
                )}
              </button>
              <button
                type="button"
                className="btn btn-outline-primary btn-sm w-100"
                disabled={generating}
                onClick={handleCreateBlank}
              >
                Create Blank Editable Paper
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary btn-sm w-100"
                disabled={generating}
                onClick={handleLoadSample}
              >
                Load Sample 40-Mark Demo
              </button>
              {!aiStatus?.configured && (
                <div className="text-muted" style={{ fontSize: "0.75rem" }}>
                  No AI key configured — generation will return an honest configuration error.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

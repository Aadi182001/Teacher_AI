"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LessonPlanInput,
  PLANNING_MODE_LABELS,
  PlanningMode,
  SESSION_KIND_LABELS,
  STUDENT_LEVEL_LABELS,
  StudentLevel,
  TEACHING_METHOD_LABELS,
  TeachingMethod,
  TopicDuration,
  lessonPlanInputSchema,
} from "@/lib/contracts/lesson-plan";
import { ReferenceMaterialMeta } from "@/lib/contracts/question-paper";
import {
  SUPPORTED_BOARDS,
  SUPPORTED_CLASSES,
  SUPPORTED_SUBJECTS,
  findCurriculum,
} from "@/lib/curriculum/pilot-curriculum";
import { buildDeterministicLessonSchedule } from "@/lib/scheduling/lesson-scheduler";
import {
  createBlankLessonPlanFromInput,
  createSampleDemoLessonPlan,
} from "@/lib/templates/lesson-plan-templates";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { AiStatusBanner } from "@/components/common/AiStatusBanner";

const WEEKDAY_OPTIONS: Array<{ value: number; short: string; label: string }> = [
  { value: 1, short: "Mon", label: "Monday" },
  { value: 2, short: "Tue", label: "Tuesday" },
  { value: 3, short: "Wed", label: "Wednesday" },
  { value: 4, short: "Thu", label: "Thursday" },
  { value: 5, short: "Fri", label: "Friday" },
  { value: 6, short: "Sat", label: "Saturday" },
  { value: 0, short: "Sun", label: "Sunday" },
];

const MONTH_OPTIONS = [
  { value: 1, label: "January" },
  { value: 2, label: "February" },
  { value: 3, label: "March" },
  { value: 4, label: "April" },
  { value: 5, label: "May" },
  { value: 6, label: "June" },
  { value: 7, label: "July" },
  { value: 8, label: "August" },
  { value: 9, label: "September" },
  { value: 10, label: "October" },
  { value: 11, label: "November" },
  { value: 12, label: "December" },
];

const SESSION_KIND_BADGE: Record<string, string> = {
  instruction: "bg-primary-subtle text-primary border border-primary-subtle",
  revision: "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
  assessment: "bg-danger-subtle text-danger-emphasis border border-danger-subtle",
  practical: "bg-success-subtle text-success-emphasis border border-success-subtle",
};

function parseDateList(raw: string): string[] {
  return raw
    .split(/[\n,;]+/)
    .map((d) => d.trim())
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d));
}

function parseTopicList(raw: string): string[] {
  return raw
    .split(/\n+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

export function LessonPlanSetupForm() {
  const router = useRouter();
  const { settings, aiStatus, upsertResource } = useSessionWorkspace();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState("Lesson Plan — Draft");
  const [board, setBoard] = useState<string>(settings.defaultBoard);
  const [academicYear, setAcademicYear] = useState(settings.academicYear || "2026-27");
  const [classLevel, setClassLevel] = useState<string>(settings.defaultClass);
  const [subject, setSubject] = useState<string>(settings.subjects[0] ?? "Science");
  const [chapterOrTopic, setChapterOrTopic] = useState("");
  const [selectedTopicsText, setSelectedTopicsText] = useState("");
  const [useTopicDurations, setUseTopicDurations] = useState(false);
  const [topicDurations, setTopicDurations] = useState<TopicDuration[]>([]);

  const [planningMode, setPlanningMode] = useState<PlanningMode>("daily");
  const [language, setLanguage] = useState<"English" | "Marathi">(settings.preferredLanguage);
  const [teachingMethods, setTeachingMethods] = useState<TeachingMethod[]>([
    "explanation",
    "qa",
    "activity_based",
  ]);
  const [studentLevel, setStudentLevel] = useState<StudentLevel>("mixed_ability");

  const [periodLengthMinutes, setPeriodLengthMinutes] = useState(40);
  const [availablePeriods, setAvailablePeriods] = useState(1);
  const [availableTeachingDays, setAvailableTeachingDays] = useState(1);
  const [allowUnusedTime, setAllowUnusedTime] = useState(false);

  const [startDate, setStartDate] = useState("");
  const endDate = "";
  const [month, setMonth] = useState<number>(1);
  const [year, setYear] = useState<number>(2027);
  const [useMonthCalendar, setUseMonthCalendar] = useState(true);
  const [availableWeekdays, setAvailableWeekdays] = useState<number[]>([1, 2, 3, 4, 5]);
  const [periodsPerDay, setPeriodsPerDay] = useState<Record<string, number>>({
    "1": 1,
    "2": 1,
    "3": 1,
    "4": 1,
    "5": 1,
    "6": 1,
    "0": 1,
  });
  const [periodsPerWeek, setPeriodsPerWeek] = useState(5);
  const [holidaysRaw, setHolidaysRaw] = useState("");
  const [examDatesRaw, setExamDatesRaw] = useState("");
  const [revisionPeriods, setRevisionPeriods] = useState(0);
  const [practicalPeriods, setPracticalPeriods] = useState(0);

  const [classContext, setClassContext] = useState("");
  const [referenceNotes, setReferenceNotes] = useState("");
  const [referenceFiles, setReferenceFiles] = useState<ReferenceMaterialMeta[]>([]);
  const [extractingFile, setExtractingFile] = useState(false);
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

  const parsedTopics = useMemo(() => parseTopicList(selectedTopicsText), [selectedTopicsText]);
  const holidays = useMemo(() => parseDateList(holidaysRaw), [holidaysRaw]);
  const examDates = useMemo(() => parseDateList(examDatesRaw), [examDatesRaw]);

  const handleModeChange = (mode: PlanningMode) => {
    setPlanningMode(mode);
    setErrorBanner(null);
    if (mode === "daily") {
      setAvailablePeriods(1);
      setAvailableTeachingDays(1);
      setRevisionPeriods(0);
      setPracticalPeriods(0);
    } else if (mode === "weekly") {
      setAvailablePeriods(5);
      setAvailableTeachingDays(5);
      setRevisionPeriods(0);
      setPracticalPeriods(0);
    } else if (mode === "monthly") {
      setAvailablePeriods(16);
      setAvailableTeachingDays(20);
      setRevisionPeriods(2);
      setPracticalPeriods(1);
    } else {
      setAvailablePeriods(6);
      setAvailableTeachingDays(6);
      setRevisionPeriods(1);
      setPracticalPeriods(0);
    }
  };

  const toggleWeekday = (wd: number) => {
    setAvailableWeekdays((prev) =>
      prev.includes(wd)
        ? prev.length > 1
          ? prev.filter((d) => d !== wd)
          : prev
        : [...prev, wd].sort((a, b) => a - b),
    );
  };

  const toggleMethod = (m: TeachingMethod) => {
    setTeachingMethods((prev) =>
      prev.includes(m)
        ? prev.length > 1
          ? prev.filter((x) => x !== m)
          : prev
        : [...prev, m],
    );
  };

  const syncTopicDurationsFromList = () => {
    if (parsedTopics.length === 0) {
      setTopicDurations([]);
      return;
    }
    setTopicDurations(
      parsedTopics.map((topic) => {
        const existing = topicDurations.find((td) => td.topic === topic);
        return { topic, periods: existing?.periods ?? 1 };
      }),
    );
  };

  const buildCandidateInput = (): LessonPlanInput => {
    const cleanDurations =
      planningMode === "chapter_wise" && useTopicDurations && topicDurations.length > 0
        ? topicDurations.filter((td) => td.topic.trim() && td.periods >= 1)
        : undefined;

    return {
      title: title.trim() || `${PLANNING_MODE_LABELS[planningMode]} — Draft`,
      board,
      academicYear: academicYear.trim() || undefined,
      classLevel,
      subject,
      chapterOrTopic: chapterOrTopic.trim() || "Untitled Chapter",
      selectedTopics: parsedTopics.length > 0 ? parsedTopics : undefined,
      topicDurations: cleanDurations,
      planningMode,
      language,
      teachingMethods,
      studentLevel,
      startDate: planningMode === "monthly" ? undefined : startDate || undefined,
      endDate: planningMode === "daily" || planningMode === "monthly" ? undefined : endDate || undefined,
      month: planningMode === "monthly" && useMonthCalendar ? month : undefined,
      year: planningMode === "monthly" && useMonthCalendar ? year : undefined,
      availableWeekdays: planningMode === "daily" ? undefined : availableWeekdays,
      periodsPerDay: planningMode === "weekly" ? periodsPerDay : undefined,
      periodsPerWeek: planningMode === "monthly" ? periodsPerWeek : undefined,
      holidays: planningMode === "daily" ? (holidays.length > 0 ? holidays : undefined) : holidays.length > 0 ? holidays : undefined,
      examDates: planningMode === "daily" ? undefined : examDates.length > 0 ? examDates : undefined,
      revisionPeriods: planningMode === "daily" ? 0 : revisionPeriods,
      practicalPeriods: planningMode === "daily" ? 0 : practicalPeriods,
      periodLengthMinutes,
      availablePeriods: planningMode === "daily" ? 1 : availablePeriods,
      availableTeachingDays: planningMode === "daily" ? 1 : availableTeachingDays,
      allowUnusedTime,
      classContext: classContext.trim() || undefined,
      referenceNotes: referenceNotes.trim() || undefined,
      referenceFiles: referenceFiles.length > 0 ? referenceFiles : undefined,
    };
  };

  const previewSchedule = useMemo(() => {
    const candidate = buildCandidateInput();
    return buildDeterministicLessonSchedule(candidate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    title,
    board,
    academicYear,
    classLevel,
    subject,
    chapterOrTopic,
    selectedTopicsText,
    useTopicDurations,
    topicDurations,
    planningMode,
    language,
    teachingMethods,
    studentLevel,
    startDate,
    endDate,
    month,
    year,
    useMonthCalendar,
    availableWeekdays,
    periodsPerDay,
    periodsPerWeek,
    holidaysRaw,
    examDatesRaw,
    revisionPeriods,
    practicalPeriods,
    periodLengthMinutes,
    availablePeriods,
    availableTeachingDays,
    allowUnusedTime,
  ]);

  const validateAndBuildInput = (): LessonPlanInput | null => {
    if (!chapterOrTopic.trim()) {
      setErrorBanner({ message: "Please enter a chapter or topic name before continuing." });
      return null;
    }
    const candidate = buildCandidateInput();
    candidate.chapterOrTopic = chapterOrTopic.trim();
    const parsed = lessonPlanInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrorBanner({
        message: "Please fix the form validation errors before continuing.",
        details: parsed.error.issues.map((i) => `${i.path.join(".") || "field"}: ${i.message}`),
      });
      return null;
    }

    const sched = buildDeterministicLessonSchedule(parsed.data);
    if (!sched.feasible) {
      setErrorBanner({
        message: "The requested schedule is not feasible. Adjust dates, weekdays, or holidays.",
        details: sched.conflicts,
      });
      return null;
    }

    return parsed.data;
  };

  const handleUploadReference = async (file: File) => {
    setErrorBanner(null);
    setExtractingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/reference-material/extract", {
        method: "POST",
        body: formData,
      });
      const body = await res.json().catch(() => null);
      if (!res.ok) {
        setErrorBanner({
          message: body?.error?.message || `Failed to extract file (HTTP ${res.status}).`,
        });
        return;
      }
      setReferenceFiles((prev) => [...prev, body.file as ReferenceMaterialMeta]);
      setReferenceNotes((prev) => {
        const prefix = prev.trim() ? `${prev.trim()}\n\n` : "";
        const merged = `${prefix}[Reference: ${body.file.fileName}]\n${body.extractedText}`;
        return merged.slice(0, 12000);
      });
    } catch (err) {
      setErrorBanner({
        message: err instanceof Error ? err.message : "Network error while reading reference file.",
      });
    } finally {
      setExtractingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleGenerateAi = async () => {
    setErrorBanner(null);
    const valid = validateAndBuildInput();
    if (!valid) return;

    setGenerating(true);
    try {
      const res = await fetch("/api/lesson-plans/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...valid,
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
      router.push(`/lesson-plans/${body.resource.id}`);
    } catch (err) {
      setErrorBanner({
        message: err instanceof Error ? err.message : "Network error while generating lesson plan.",
      });
    } finally {
      setGenerating(false);
    }
  };

  const handleCreateBlank = () => {
    setErrorBanner(null);
    const valid = validateAndBuildInput();
    if (!valid) return;
    const plan = createBlankLessonPlanFromInput(
      valid,
      settings.schoolName,
      settings.teacherName,
    );
    upsertResource(plan);
    router.push(`/lesson-plans/${plan.id}`);
  };

  const handleLoadSample = () => {
    const sample = createSampleDemoLessonPlan(settings.schoolName);
    upsertResource(sample);
    router.push(`/lesson-plans/${sample.id}`);
  };

  const effectivePeriodCount = planningMode === "daily" ? 1 : availablePeriods;

  return (
    <div className="d-flex flex-column gap-3" style={{ maxWidth: 1080 }}>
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

      {/* Mode Selector + Basic Inputs */}
      <div className="tai-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h6 fw-bold mb-0">1. Planning Mode & Curriculum</h2>
          <div className="btn-group btn-group-sm" role="group" aria-label="Planning mode selector">
            {(Object.entries(PLANNING_MODE_LABELS) as Array<[PlanningMode, string]>).map(
              ([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  className={`btn ${planningMode === mode ? "btn-primary" : "btn-outline-secondary"}`}
                  onClick={() => handleModeChange(mode)}
                >
                  {label.replace(" Plan", "").replace(" Lesson", "")}
                </button>
              ),
            )}
          </div>
        </div>

        <div className="row g-3">
          <div className="col-md-6">
            <label className="form-label small fw-semibold" htmlFor="lp-title">
              Lesson Plan Title
            </label>
            <input
              id="lp-title"
              type="text"
              className="form-control"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-year">
              Academic Year
            </label>
            <input
              id="lp-year"
              type="text"
              className="form-control"
              placeholder="2026-27"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-lang">
              Language
            </label>
            <select
              id="lp-lang"
              className="form-select"
              value={language}
              onChange={(e) => setLanguage(e.target.value as "English" | "Marathi")}
            >
              <option value="English">English</option>
              <option value="Marathi">Marathi</option>
            </select>
          </div>
          <div className="col-4 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-board">
              Board
            </label>
            <select
              id="lp-board"
              className="form-select"
              value={board}
              onChange={(e) => setBoard(e.target.value)}
            >
              {SUPPORTED_BOARDS.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </select>
          </div>
          <div className="col-4 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-class">
              Class
            </label>
            <select
              id="lp-class"
              className="form-select"
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
            >
              {SUPPORTED_CLASSES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="col-4 col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-subject">
              Subject
            </label>
            <select
              id="lp-subject"
              className="form-select"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
            >
              {SUPPORTED_SUBJECTS.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-semibold" htmlFor="lp-level">
              Student Level
            </label>
            <select
              id="lp-level"
              className="form-select"
              value={studentLevel}
              onChange={(e) => setStudentLevel(e.target.value as StudentLevel)}
            >
              {Object.entries(STUDENT_LEVEL_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </div>

          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="lp-topic">
              {planningMode === "monthly" ? "Chapter(s) / Unit Focus" : "Chapter or Topic"}
            </label>
            <input
              id="lp-topic"
              type="text"
              className="form-control"
              placeholder="e.g., Life Processes"
              value={chapterOrTopic}
              list="pilot-chapter-suggestions"
              onChange={(e) => setChapterOrTopic(e.target.value)}
            />
            {curriculum && (
              <datalist id="pilot-chapter-suggestions">
                {curriculum.chapters.map((ch) => (
                  <option key={ch.code} value={ch.title} />
                ))}
              </datalist>
            )}
          </div>

          {planningMode !== "daily" && (
            <div className="col-12">
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label className="form-label small fw-semibold mb-0" htmlFor="lp-subtopics">
                  Selected Topics (one per line, optional)
                </label>
                {planningMode === "chapter_wise" && parsedTopics.length > 0 && (
                  <div className="form-check form-switch small mb-0">
                    <input
                      id="lp-custom-dur"
                      type="checkbox"
                      className="form-check-input"
                      checked={useTopicDurations}
                      onChange={(e) => {
                        setUseTopicDurations(e.target.checked);
                        if (e.target.checked) syncTopicDurationsFromList();
                      }}
                    />
                    <label className="form-check-label" htmlFor="lp-custom-dur">
                      Set unequal periods per topic
                    </label>
                  </div>
                )}
              </div>
              <textarea
                id="lp-subtopics"
                rows={3}
                className="form-control form-control-sm"
                placeholder={"Nutrition (Autotrophic & Heterotrophic)\nRespiration\nTransportation\nExcretion"}
                value={selectedTopicsText}
                onChange={(e) => setSelectedTopicsText(e.target.value)}
                onBlur={() => {
                  if (useTopicDurations) syncTopicDurationsFromList();
                }}
              />
              {planningMode === "chapter_wise" && useTopicDurations && topicDurations.length > 0 && (
                <div className="border rounded p-2 mt-2 bg-light d-flex flex-column gap-2">
                  <div className="small fw-semibold text-muted">
                    Topic Period Allocation (override equal split)
                  </div>
                  {topicDurations.map((td, idx) => (
                    <div key={`${td.topic}-${idx}`} className="row g-2 align-items-center">
                      <div className="col-8 small text-truncate">{td.topic}</div>
                      <div className="col-4">
                        <div className="input-group input-group-sm">
                          <input
                            type="number"
                            min={1}
                            max={30}
                            className="form-control"
                            value={td.periods}
                            onChange={(e) => {
                              const next = [...topicDurations];
                              next[idx] = { ...td, periods: Math.max(1, Number(e.target.value) || 1) };
                              setTopicDurations(next);
                            }}
                          />
                          <span className="input-group-text">p</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="col-12">
            <span className="form-label small fw-semibold d-block mb-1">
              Preferred Teaching Methodology
            </span>
            <div className="d-flex flex-wrap gap-2">
              {(Object.entries(TEACHING_METHOD_LABELS) as Array<[TeachingMethod, string]>).map(
                ([m, label]) => {
                  const active = teachingMethods.includes(m);
                  return (
                    <button
                      key={m}
                      type="button"
                      className={`btn btn-sm ${active ? "btn-primary" : "btn-outline-secondary"}`}
                      onClick={() => toggleMethod(m)}
                    >
                      {label}
                    </button>
                  );
                },
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Mode-Aware Scheduling Parameters */}
      <div className="tai-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
          <h2 className="h6 fw-bold mb-0">2. Schedule & Timing Constraints</h2>
          <span className="badge bg-light border text-dark">
            Requested: <strong>{effectivePeriodCount * periodLengthMinutes} min</strong> (
            {effectivePeriodCount} × {periodLengthMinutes} min)
          </span>
        </div>

        <div className="row g-3">
          <div className="col-6 col-md-4">
            <label className="form-label small fw-semibold" htmlFor="lp-len">
              Period Length (min)
            </label>
            <input
              id="lp-len"
              type="number"
              min={20}
              max={180}
              className="form-control"
              value={periodLengthMinutes}
              onChange={(e) => setPeriodLengthMinutes(Math.max(20, Number(e.target.value) || 40))}
            />
            {planningMode === "daily" && (
              <div className="d-flex gap-1 mt-1">
                {[30, 40, 60].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    className={`btn btn-sm py-0 ${
                      periodLengthMinutes === preset ? "btn-dark" : "btn-outline-secondary"
                    }`}
                    onClick={() => setPeriodLengthMinutes(preset)}
                  >
                    {preset}m
                  </button>
                ))}
              </div>
            )}
          </div>

          {planningMode === "daily" && (
            <div className="col-6 col-md-4">
              <label className="form-label small fw-semibold" htmlFor="lp-daily-date">
                Lesson Date (optional)
              </label>
              <input
                id="lp-daily-date"
                type="date"
                className="form-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          )}

          {planningMode !== "daily" && (
            <div className="col-6 col-md-4">
              <label className="form-label small fw-semibold" htmlFor="lp-periods">
                Periods Available
              </label>
              <input
                id="lp-periods"
                type="number"
                min={1}
                max={60}
                className="form-control"
                value={availablePeriods}
                onChange={(e) => setAvailablePeriods(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
          )}

          {planningMode === "chapter_wise" && (
            <div className="col-6 col-md-4">
              <label className="form-label small fw-semibold" htmlFor="lp-cw-start">
                Start Date (optional)
              </label>
              <input
                id="lp-cw-start"
                type="date"
                className="form-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          )}

          {planningMode === "weekly" && (
            <div className="col-6 col-md-4">
              <label className="form-label small fw-semibold" htmlFor="lp-wk-start">
                Week Start Date (optional)
              </label>
              <input
                id="lp-wk-start"
                type="date"
                className="form-control"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>
          )}

          {planningMode === "monthly" && (
            <>
              <div className="col-12 col-md-4 d-flex align-items-end pb-1">
                <div className="form-check form-switch small">
                  <input
                    id="lp-use-month"
                    type="checkbox"
                    className="form-check-input"
                    checked={useMonthCalendar}
                    onChange={(e) => setUseMonthCalendar(e.target.checked)}
                  />
                  <label className="form-check-label fw-semibold" htmlFor="lp-use-month">
                    Use exact calendar month
                  </label>
                </div>
              </div>
              {useMonthCalendar && (
                <>
                  <div className="col-6 col-md-4">
                    <label className="form-label small fw-semibold" htmlFor="lp-month">
                      Month
                    </label>
                    <select
                      id="lp-month"
                      className="form-select"
                      value={month}
                      onChange={(e) => setMonth(Number(e.target.value))}
                    >
                      {MONTH_OPTIONS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="col-6 col-md-4">
                    <label className="form-label small fw-semibold" htmlFor="lp-cal-year">
                      Year
                    </label>
                    <input
                      id="lp-cal-year"
                      type="number"
                      min={2020}
                      max={2100}
                      className="form-control"
                      value={year}
                      onChange={(e) => setYear(Number(e.target.value) || 2027)}
                    />
                  </div>
                </>
              )}
              <div className="col-6 col-md-4">
                <label className="form-label small fw-semibold" htmlFor="lp-ppw">
                  Periods per Week
                </label>
                <input
                  id="lp-ppw"
                  type="number"
                  min={1}
                  max={30}
                  className="form-control"
                  value={periodsPerWeek}
                  onChange={(e) => setPeriodsPerWeek(Math.max(1, Number(e.target.value) || 1))}
                />
              </div>
            </>
          )}

          {planningMode !== "daily" && (
            <>
              <div className="col-12">
                <span className="form-label small fw-semibold d-block mb-1">
                  Available School Weekdays
                </span>
                <div className="d-flex flex-wrap gap-2">
                  {WEEKDAY_OPTIONS.map((wd) => {
                    const active = availableWeekdays.includes(wd.value);
                    return (
                      <button
                        key={wd.value}
                        type="button"
                        className={`btn btn-sm ${active ? "btn-outline-primary active" : "btn-outline-secondary"}`}
                        onClick={() => toggleWeekday(wd.value)}
                      >
                        {wd.short}
                      </button>
                    );
                  })}
                </div>
              </div>

              {planningMode === "weekly" && (
                <div className="col-12">
                  <span className="form-label small fw-semibold d-block mb-1">
                    Periods per Selected Weekday
                  </span>
                  <div className="row g-2">
                    {availableWeekdays.map((wd) => {
                      const opt = WEEKDAY_OPTIONS.find((x) => x.value === wd)!;
                      return (
                        <div key={wd} className="col-4 col-sm-3 col-md-2">
                          <label className="form-label small text-muted mb-0">{opt.short}</label>
                          <input
                            type="number"
                            min={0}
                            max={6}
                            className="form-control form-control-sm"
                            value={periodsPerDay[String(wd)] ?? 1}
                            onChange={(e) =>
                              setPeriodsPerDay((prev) => ({
                                ...prev,
                                [String(wd)]: Math.max(0, Math.min(6, Number(e.target.value) || 0)),
                              }))
                            }
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="col-6 col-md-3">
                <label className="form-label small fw-semibold" htmlFor="lp-rev">
                  Revision Periods
                </label>
                <input
                  id="lp-rev"
                  type="number"
                  min={0}
                  max={15}
                  className="form-control form-control-sm"
                  value={revisionPeriods}
                  onChange={(e) => setRevisionPeriods(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div className="col-6 col-md-3">
                <label className="form-label small fw-semibold" htmlFor="lp-prac">
                  Practical / Activity Periods
                </label>
                <input
                  id="lp-prac"
                  type="number"
                  min={0}
                  max={15}
                  className="form-control form-control-sm"
                  value={practicalPeriods}
                  onChange={(e) => setPracticalPeriods(Math.max(0, Number(e.target.value) || 0))}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold" htmlFor="lp-holidays">
                  Holidays (YYYY-MM-DD)
                </label>
                <textarea
                  id="lp-holidays"
                  rows={2}
                  className="form-control form-control-sm"
                  placeholder="2027-01-26"
                  value={holidaysRaw}
                  onChange={(e) => setHolidaysRaw(e.target.value)}
                />
              </div>
              <div className="col-md-3">
                <label className="form-label small fw-semibold" htmlFor="lp-exams">
                  Exam Dates (YYYY-MM-DD)
                </label>
                <textarea
                  id="lp-exams"
                  rows={2}
                  className="form-control form-control-sm"
                  placeholder="2027-01-29"
                  value={examDatesRaw}
                  onChange={(e) => setExamDatesRaw(e.target.value)}
                />
              </div>
              <div className="col-12">
                <div className="form-check small">
                  <input
                    id="lp-unused-ok"
                    type="checkbox"
                    className="form-check-input"
                    checked={allowUnusedTime}
                    onChange={(e) => setAllowUnusedTime(e.target.checked)}
                  />
                  <label className="form-check-label text-muted" htmlFor="lp-unused-ok">
                    Allow unused minutes in the time budget
                  </label>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Live Deterministic Schedule Preview */}
      <div className="tai-card p-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
          <h2 className="h6 fw-bold mb-0">
            <i className="bi bi-calendar-check me-2 text-primary" aria-hidden="true" />
            3. Pre-Generation Schedule Preview (Deterministic)
          </h2>
          <div className="d-flex flex-wrap gap-2">
            <span
              className={`badge ${
                previewSchedule.feasible
                  ? "bg-success-subtle text-success-emphasis border border-success-subtle"
                  : "bg-danger-subtle text-danger-emphasis border border-danger-subtle"
              }`}
            >
              {previewSchedule.feasible ? "Feasible Schedule" : "Schedule Conflict"}
            </span>
            <span className="badge bg-light border text-dark">
              {previewSchedule.totalScheduledPeriods} sessions · {previewSchedule.totalScheduledMinutes} min
            </span>
            <span className="badge bg-light border text-dark">
              Est. Topic Coverage: {previewSchedule.estimatedCompletionPct}%
            </span>
          </div>
        </div>
        <p className="small text-muted mb-2">
          Dates, period counts, holidays, exam slots, and minute budgets are calculated
          deterministically here — AI only generates pedagogical content inside these fixed slots.
        </p>

        {previewSchedule.conflicts.length > 0 && (
          <div className="alert alert-danger py-2 small mb-2">
            {previewSchedule.conflicts.map((c, i) => (
              <div key={i}>
                <i className="bi bi-exclamation-octagon me-1" />
                {c}
              </div>
            ))}
          </div>
        )}
        {previewSchedule.warnings.length > 0 && (
          <div className="alert alert-warning py-2 small mb-2">
            {previewSchedule.warnings.map((w, i) => (
              <div key={i}>
                <i className="bi bi-exclamation-triangle me-1" />
                {w}
              </div>
            ))}
          </div>
        )}

        {previewSchedule.sessions.length > 0 && (
          <div className="table-responsive" style={{ maxHeight: 260, overflowY: "auto" }}>
            <table className="table table-sm table-bordered align-middle mb-0 small">
              <thead className="table-light">
                <tr>
                  <th style={{ width: 44 }}>#</th>
                  <th style={{ width: 140 }}>Slot</th>
                  <th style={{ width: 110 }}>Date</th>
                  <th style={{ width: 130 }}>Type</th>
                  <th>Assigned Topic</th>
                  <th style={{ width: 80 }} className="text-end">
                    Minutes
                  </th>
                </tr>
              </thead>
              <tbody>
                {previewSchedule.sessions.map((s) => (
                  <tr key={s.sequence}>
                    <td>{s.sequence}</td>
                    <td>{s.dayLabel}</td>
                    <td className="text-muted">{s.scheduledDate || "Undated"}</td>
                    <td>
                      <span className={`badge ${SESSION_KIND_BADGE[s.sessionKind] ?? "bg-light text-dark"}`}>
                        {SESSION_KIND_LABELS[s.sessionKind]}
                      </span>
                    </td>
                    <td className="text-truncate" style={{ maxWidth: 260 }}>
                      {s.topic}
                    </td>
                    <td className="text-end">{s.durationMinutes} min</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {previewSchedule.pendingTopics.length > 0 && (
          <div className="small text-warning-emphasis mt-2">
            <strong>Pending topics (not fitting in current periods):</strong>{" "}
            {previewSchedule.pendingTopics.join(", ")}
          </div>
        )}
      </div>

      {/* Context & Reference Material */}
      <div className="tai-card p-4">
        <h2 className="h6 fw-bold mb-3">4. Classroom Context & Reference Material (Optional)</h2>
        <div className="row g-3">
          <div className="col-12">
            <label className="form-label small fw-semibold" htmlFor="lp-ctx">
              Class Context & Learning Needs
            </label>
            <textarea
              id="lp-ctx"
              rows={2}
              className="form-control form-control-sm"
              placeholder="e.g., Mixed-ability section, limited lab equipment, focus on concept clarity…"
              value={classContext}
              onChange={(e) => setClassContext(e.target.value)}
            />
          </div>
          <div className="col-12">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-1">
              <label className="form-label small fw-semibold mb-0" htmlFor="lp-refs">
                Chapter Notes / Reference Material (passive data only)
              </label>
              <div className="d-flex align-items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt"
                  className="d-none"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleUploadReference(f);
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
                      <span className="spinner-border spinner-border-sm me-1" />
                      Extracting…
                    </>
                  ) : (
                    <>
                      <i className="bi bi-paperclip me-1" />
                      Attach PDF / DOCX / TXT
                    </>
                  )}
                </button>
              </div>
            </div>
            {referenceFiles.length > 0 && (
              <div className="d-flex flex-wrap gap-1 mb-2">
                {referenceFiles.map((rf) => (
                  <span key={rf.id} className="badge bg-light border text-dark small">
                    <i className="bi bi-file-earmark-text me-1" />
                    {rf.fileName} ({rf.charCount} chars{rf.truncated ? ", truncated" : ""})
                  </span>
                ))}
              </div>
            )}
            <textarea
              id="lp-refs"
              rows={3}
              className="form-control form-control-sm"
              placeholder="Paste syllabus notes or upload a chapter file…"
              value={referenceNotes}
              onChange={(e) => setReferenceNotes(e.target.value)}
            />
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2 pt-3 mt-3 border-top">
          <button
            type="button"
            className="btn btn-primary d-inline-flex align-items-center gap-2"
            disabled={generating || !previewSchedule.feasible}
            onClick={() => void handleGenerateAi()}
          >
            {generating ? (
              <>
                <span className="spinner-border spinner-border-sm" aria-hidden="true" />
                Generating Plan…
              </>
            ) : (
              <>
                <i className="bi bi-stars" aria-hidden="true" />
                Generate Lesson Plan with AI
              </>
            )}
          </button>
          <button
            type="button"
            className="btn btn-outline-primary"
            disabled={generating || !previewSchedule.feasible}
            onClick={handleCreateBlank}
          >
            <i className="bi bi-pencil-square me-1" aria-hidden="true" />
            Create Blank Schedule Plan
          </button>
          <button
            type="button"
            className="btn btn-outline-secondary btn-sm"
            disabled={generating}
            onClick={handleLoadSample}
          >
            Load Sample 3-Period Demo Plan
          </button>
        </div>

        {!aiStatus?.configured && (
          <div className="text-muted small mt-2">
            No AI API key set yet — generating with AI will report the missing configuration
            honestly. Use blank schedule creation or the sample demo plan to test editing,
            timing validation, and DOCX/PDF export.
          </div>
        )}
      </div>
    </div>
  );
}

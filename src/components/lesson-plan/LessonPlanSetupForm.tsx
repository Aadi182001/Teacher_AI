"use client";

import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LessonPlanInput,
  PLANNING_MODE_LABELS,
  PlanningMode,
  StudentLevel,
  TeachingMethod,
  TopicDuration,
  lessonPlanInputSchema,
} from "@/lib/contracts/lesson-plan";
import { ReferenceMaterialMeta } from "@/lib/contracts/question-paper";
import { findCurriculum } from "@/lib/curriculum/pilot-curriculum";
import { buildDeterministicLessonSchedule } from "@/lib/scheduling/lesson-scheduler";
import { createBlankLessonPlanFromInput } from "@/lib/templates/lesson-plan-templates";
import { useSessionWorkspace } from "@/lib/workspace/session-store";
import { AiStatusBanner } from "@/components/common/AiStatusBanner";
import { LessonPlanStepId, LessonPlanStepper } from "./LessonPlanStepper";
import { BasicInformationStep } from "./BasicInformationStep";
import { ScheduleConfigurationStep } from "./ScheduleConfigurationStep";
import { LessonPlanReviewStep } from "./LessonPlanReviewStep";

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

  // 3-Stage guided navigation state
  const [step, setStep] = useState<LessonPlanStepId>(1);
  const [maxReachedStep, setMaxReachedStep] = useState<LessonPlanStepId>(1);
  const [step1Error, setStep1Error] = useState<string | null>(null);

  // Stage 1: Basic Information
  const [title, setTitle] = useState("");
  const [board, setBoard] = useState<string>(settings.defaultBoard);
  const [academicYear, setAcademicYear] = useState(settings.academicYear || "2026-27");
  const [classLevel, setClassLevel] = useState<string>(settings.defaultClass);
  const [subject, setSubject] = useState<string>(settings.subjects[0] ?? "Science");
  const [chapterOrTopic, setChapterOrTopic] = useState("");
  const [selectedTopicsText, setSelectedTopicsText] = useState("");
  const [planningMode, setPlanningMode] = useState<PlanningMode>("daily");
  const [language, setLanguage] = useState<"English" | "Marathi">(settings.preferredLanguage);
  const [teachingMethods, setTeachingMethods] = useState<TeachingMethod[]>([
    "explanation",
    "qa",
    "activity_based",
  ]);
  const [studentLevel, setStudentLevel] = useState<StudentLevel>("mixed_ability");

  // Stage 2: Schedule & Availability
  const [periodLengthMinutes, setPeriodLengthMinutes] = useState(40);
  const [availablePeriods, setAvailablePeriods] = useState(1);
  const [availableTeachingDays, setAvailableTeachingDays] = useState(1);
  const [allowUnusedTime, setAllowUnusedTime] = useState(false);
  const [useTopicDurations, setUseTopicDurations] = useState(false);
  const [topicDurations, setTopicDurations] = useState<TopicDuration[]>([]);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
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

  // Stage 3: Optional Classroom Context & Reference Material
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

    const autoTitle = chapterOrTopic.trim()
      ? `${PLANNING_MODE_LABELS[planningMode]} — ${chapterOrTopic.trim()}`
      : `${PLANNING_MODE_LABELS[planningMode]} — Draft`;

    return {
      title: title.trim() || autoTitle,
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
      endDate:
        planningMode === "daily" || planningMode === "monthly"
          ? undefined
          : endDate || undefined,
      month: planningMode === "monthly" && useMonthCalendar ? month : undefined,
      year: planningMode === "monthly" && useMonthCalendar ? year : undefined,
      availableWeekdays: planningMode === "daily" ? undefined : availableWeekdays,
      periodsPerDay: planningMode === "weekly" ? periodsPerDay : undefined,
      periodsPerWeek: planningMode === "monthly" ? periodsPerWeek : undefined,
      holidays: holidays.length > 0 ? holidays : undefined,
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

  const validateStage1 = (): boolean => {
    if (!chapterOrTopic.trim() || chapterOrTopic.trim().length < 2) {
      setStep1Error("Please enter or choose a chapter or topic (at least 2 characters).");
      return false;
    }
    setStep1Error(null);
    return true;
  };

  const goToStep = (next: LessonPlanStepId) => {
    setErrorBanner(null);
    if (next > 1 && !validateStage1()) {
      setStep(1);
      return;
    }
    setStep(next);
    if (next > maxReachedStep) setMaxReachedStep(next);
  };

  const validateAndBuildInput = (): LessonPlanInput | null => {
    if (!validateStage1()) {
      setStep(1);
      return null;
    }
    const candidate = buildCandidateInput();
    candidate.chapterOrTopic = chapterOrTopic.trim();
    const parsed = lessonPlanInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setErrorBanner({
        message: "Please check your lesson plan details before continuing.",
        details: parsed.error.issues.map((i) => `${i.path.join(".") || "field"}: ${i.message}`),
      });
      return null;
    }

    const sched = buildDeterministicLessonSchedule(parsed.data);
    if (!sched.feasible) {
      setErrorBanner({
        message: "The requested schedule cannot be built. Please adjust dates, weekdays, or holidays.",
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
          message: body?.error?.message || `Could not read this file (HTTP ${res.status}).`,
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
          message: body?.error?.message || `Could not generate lesson plan (HTTP ${res.status}).`,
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

  return (
    <div className="d-flex flex-column gap-3" style={{ maxWidth: 980 }}>
      <AiStatusBanner compact />

      <LessonPlanStepper
        currentStep={step}
        maxReachedStep={maxReachedStep}
        onSelectStep={goToStep}
      />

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

      {step === 1 && (
        <BasicInformationStep
          title={title}
          setTitle={setTitle}
          board={board}
          setBoard={setBoard}
          academicYear={academicYear}
          setAcademicYear={setAcademicYear}
          classLevel={classLevel}
          setClassLevel={setClassLevel}
          subject={subject}
          setSubject={setSubject}
          chapterOrTopic={chapterOrTopic}
          setChapterOrTopic={(v) => {
            setChapterOrTopic(v);
            if (step1Error && v.trim().length >= 2) setStep1Error(null);
          }}
          selectedTopicsText={selectedTopicsText}
          setSelectedTopicsText={setSelectedTopicsText}
          parsedTopics={parsedTopics}
          planningMode={planningMode}
          onModeChange={handleModeChange}
          language={language}
          setLanguage={setLanguage}
          studentLevel={studentLevel}
          setStudentLevel={setStudentLevel}
          teachingMethods={teachingMethods}
          onToggleMethod={toggleMethod}
          curriculum={curriculum}
          validationError={step1Error}
          onNext={() => goToStep(2)}
        />
      )}

      {step === 2 && (
        <ScheduleConfigurationStep
          planningMode={planningMode}
          chapterOrTopic={chapterOrTopic}
          parsedTopics={parsedTopics}
          useTopicDurations={useTopicDurations}
          setUseTopicDurations={setUseTopicDurations}
          topicDurations={topicDurations}
          setTopicDurations={setTopicDurations}
          onSyncTopicDurations={syncTopicDurationsFromList}
          periodLengthMinutes={periodLengthMinutes}
          setPeriodLengthMinutes={setPeriodLengthMinutes}
          availablePeriods={availablePeriods}
          setAvailablePeriods={setAvailablePeriods}
          availableTeachingDays={availableTeachingDays}
          setAvailableTeachingDays={setAvailableTeachingDays}
          startDate={startDate}
          setStartDate={setStartDate}
          endDate={endDate}
          setEndDate={setEndDate}
          month={month}
          setMonth={setMonth}
          year={year}
          setYear={setYear}
          useMonthCalendar={useMonthCalendar}
          setUseMonthCalendar={setUseMonthCalendar}
          periodsPerWeek={periodsPerWeek}
          setPeriodsPerWeek={setPeriodsPerWeek}
          availableWeekdays={availableWeekdays}
          onToggleWeekday={toggleWeekday}
          periodsPerDay={periodsPerDay}
          setPeriodsPerDay={setPeriodsPerDay}
          revisionPeriods={revisionPeriods}
          setRevisionPeriods={setRevisionPeriods}
          practicalPeriods={practicalPeriods}
          setPracticalPeriods={setPracticalPeriods}
          holidaysRaw={holidaysRaw}
          setHolidaysRaw={setHolidaysRaw}
          examDatesRaw={examDatesRaw}
          setExamDatesRaw={setExamDatesRaw}
          allowUnusedTime={allowUnusedTime}
          setAllowUnusedTime={setAllowUnusedTime}
          holidaysCount={holidays.length}
          examDatesCount={examDates.length}
          conflicts={previewSchedule.conflicts}
          onPrevious={() => setStep(1)}
          onNext={() => goToStep(3)}
        />
      )}

      {step === 3 && (
        <LessonPlanReviewStep
          board={board}
          academicYear={academicYear}
          classLevel={classLevel}
          subject={subject}
          chapterOrTopic={chapterOrTopic}
          planningMode={planningMode}
          language={language}
          studentLevel={studentLevel}
          periodLengthMinutes={periodLengthMinutes}
          availablePeriods={availablePeriods}
          startDate={startDate}
          endDate={endDate}
          month={month}
          year={year}
          useMonthCalendar={useMonthCalendar}
          revisionPeriods={revisionPeriods}
          practicalPeriods={practicalPeriods}
          previewSchedule={previewSchedule}
          classContext={classContext}
          setClassContext={setClassContext}
          referenceNotes={referenceNotes}
          setReferenceNotes={setReferenceNotes}
          referenceFiles={referenceFiles}
          extractingFile={extractingFile}
          fileInputRef={fileInputRef}
          onUploadReference={handleUploadReference}
          aiConfigured={Boolean(aiStatus?.configured)}
          generating={generating}
          onPrevious={() => setStep(2)}
          onEditStep={(target) => setStep(target)}
          onGenerateAi={handleGenerateAi}
          onCreateBlank={handleCreateBlank}
        />
      )}
    </div>
  );
}

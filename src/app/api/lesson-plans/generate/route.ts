import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  LESSON_PLAN_PROMPT_VERSION,
  LESSON_PLAN_SYSTEM_PROMPT,
  buildLessonPlanSlotPrompt,
  buildLessonRepairPrompt,
} from "@/lib/ai/prompts/lesson-plan-prompt";
import { AppError } from "@/lib/contracts/errors";
import { GenerationMeta } from "@/lib/contracts/common";
import {
  AiLessonPlanResponse,
  LessonPlanDocument,
  LessonPlanInput,
  LessonUnit,
  aiLessonPlanResponseSchema,
  lessonPlanInputSchema,
} from "@/lib/contracts/lesson-plan";
import {
  DeterministicSchedulePlan,
  buildDeterministicLessonSchedule,
} from "@/lib/scheduling/lesson-scheduler";
import { createId } from "@/lib/utils/id";
import { validateLessonPlan } from "@/lib/validators/lesson-plan-validator";

export const runtime = "nodejs";

function assemblePlan(
  input: LessonPlanInput,
  schedule: DeterministicSchedulePlan,
  data: AiLessonPlanResponse,
  meta: GenerationMeta,
  schoolName?: string,
  teacherName?: string,
): LessonPlanDocument {
  const aiBySeq = new Map(data.lessons.map((l) => [l.sequence, l]));
  const now = new Date().toISOString();

  // Lock sequence, dayLabel, scheduledDate, durationMinutes, sessionKind, and topic strictly
  // to the deterministic schedule so AI can never invent dates or schedule holidays!
  const lessons: LessonUnit[] = schedule.sessions.map((slot, idx) => {
    const matched = aiBySeq.get(slot.sequence) ?? data.lessons[idx];
    return {
      id: createId("les"),
      sequence: slot.sequence,
      dayLabel: slot.dayLabel,
      scheduledDate: slot.scheduledDate,
      sessionKind: slot.sessionKind,
      topic: slot.topic,
      title: matched?.title?.trim() || slot.topic,
      durationMinutes: slot.durationMinutes,
      methodology: input.teachingMethods ?? [],
      objectives: matched?.objectives ?? [],
      expectedOutcomes: matched?.expectedOutcomes ?? [],
      priorKnowledge: matched?.priorKnowledge ?? [],
      keyConcepts: matched?.keyConcepts ?? [],
      explanation: matched?.explanation,
      teachingSteps: matched?.teachingSteps ?? [],
      teacherActivities: matched?.teacherActivities,
      studentActivities: matched?.studentActivities,
      classroomInteraction: matched?.classroomInteraction,
      activities: (matched?.activities ?? []).map((act) => ({
        id: createId("act"),
        phase: act.phase,
        description: act.description,
        minutes: act.minutes,
      })),
      resources: matched?.resources ?? [],
      classroomQuestions: matched?.classroomQuestions ?? [],
      checksForUnderstanding: matched?.checksForUnderstanding ?? [],
      formativeAssessment: matched?.formativeAssessment ?? "",
      homework: matched?.homework ?? "",
      supportAdaptation: matched?.supportAdaptation ?? "",
      challengeAdaptation: matched?.challengeAdaptation ?? "",
      revisionPoints: matched?.revisionPoints,
      shortPeriodAlternative: matched?.shortPeriodAlternative,
      longPeriodAlternative: matched?.longPeriodAlternative,
    };
  });

  return {
    id: createId("lp"),
    type: "lesson_plan",
    title: input.title,
    status: "draft",
    origin: "ai_generated",
    schoolName: schoolName || undefined,
    teacherName: teacherName || undefined,
    academicYear: input.academicYear,
    board: input.board,
    classLevel: input.classLevel,
    subject: input.subject,
    chapterOrTopic: input.chapterOrTopic,
    selectedTopics: input.selectedTopics,
    planningMode: input.planningMode,
    language: input.language,
    teachingMethods: input.teachingMethods,
    studentLevel: input.studentLevel,
    startDate: input.startDate,
    endDate: input.endDate,
    month: input.month,
    year: input.year,
    availableWeekdays: input.availableWeekdays,
    holidays: input.holidays,
    examDates: input.examDates,
    periodLengthMinutes: input.periodLengthMinutes,
    availablePeriods: input.availablePeriods,
    availableTeachingDays: schedule.availableTeachingDays,
    allowUnusedTime: input.allowUnusedTime,
    estimatedCompletionPct: schedule.estimatedCompletionPct,
    pendingTopics: schedule.pendingTopics,
    classContext: input.classContext,
    referenceFiles: input.referenceFiles,
    referenceSummary:
      input.referenceFiles && input.referenceFiles.length > 0
        ? `Teacher reference files used: ${input.referenceFiles.map((f) => f.fileName).join(", ")}.`
        : input.referenceNotes?.trim()
          ? "Teacher-provided reference notes used during generation."
          : "No external reference document attached; teacher review required.",
    summary: data.summary,
    lessons,
    generationMeta: meta,
    createdAt: now,
    updatedAt: now,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const schoolName =
      typeof body?.schoolName === "string" ? body.schoolName.trim().slice(0, 150) : undefined;
    const teacherName =
      typeof body?.teacherName === "string" ? body.teacherName.trim().slice(0, 100) : undefined;
    const input = lessonPlanInputSchema.parse(body);

    // Run Deterministic Scheduling Engine BEFORE calling Gemini!
    const schedule = buildDeterministicLessonSchedule(input);
    if (!schedule.feasible) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The requested schedule is not feasible with the supplied calendar constraints.",
        details: schedule.conflicts,
        hint: "Adjust your dates, weekdays, holidays, or period count before generating.",
      });
    }

    const referencesUsed = [
      `${input.board} ${input.classLevel} ${input.subject}: ${input.chapterOrTopic}`,
      ...(input.referenceFiles?.map((f) => `Reference file: ${f.fileName}`) ?? []),
      ...(input.referenceNotes?.trim() && !(input.referenceFiles?.length)
        ? ["Teacher-provided reference notes"]
        : []),
    ];

    const started = Date.now();
    const first = await runStructuredGeneration({
      promptVersion: LESSON_PLAN_PROMPT_VERSION,
      systemPrompt: LESSON_PLAN_SYSTEM_PROMPT,
      userPrompt: buildLessonPlanSlotPrompt(input, schedule),
      schema: aiLessonPlanResponseSchema,
      referencesUsed,
      maxTokens: 16384,
    });

    let bestPlan = assemblePlan(input, schedule, first.data, first.meta, schoolName, teacherName);
    let bestValidation = validateLessonPlan(bestPlan);

    // Bounded 1-time deterministic repair if activity durations overflow/underallocate or required fields are missing.
    const needsRepair =
      !bestValidation.isValid ||
      bestValidation.issues.some((i) =>
        [
          "ACTIVITY_DURATION_OVERFLOW",
          "ACTIVITY_DURATION_UNDERALLOCATED",
          "MISSING_OBJECTIVES",
          "MISSING_OUTCOMES",
          "MISSING_ASSESSMENT",
        ].includes(i.code),
      );

    if (needsRepair) {
      const violations = bestValidation.issues
        .filter((i) => i.severity !== "info")
        .map((i) => i.message)
        .slice(0, 12);
      try {
        const second = await runStructuredGeneration({
          promptVersion: `${LESSON_PLAN_PROMPT_VERSION}-correct`,
          systemPrompt: LESSON_PLAN_SYSTEM_PROMPT,
          userPrompt: buildLessonRepairPrompt(input, schedule, violations),
          schema: aiLessonPlanResponseSchema,
          referencesUsed,
          temperature: 0.15,
          maxTokens: 16384,
        });
        const candidate = assemblePlan(
          input,
          schedule,
          second.data,
          { ...second.meta, durationMs: Date.now() - started, retried: true },
          schoolName,
          teacherName,
        );
        const candidateVal = validateLessonPlan(candidate);
        const score = (v: typeof bestValidation) =>
          v.issues.filter((i) => i.severity === "error").length * 10 +
          v.issues.filter((i) => i.severity === "warning").length;
        if (score(candidateVal) <= score(bestValidation)) {
          bestPlan = candidate;
          bestValidation = candidateVal;
        } else {
          bestPlan.generationMeta = { ...first.meta, durationMs: Date.now() - started, retried: true };
        }
      } catch {
        bestPlan.generationMeta = { ...first.meta, durationMs: Date.now() - started, retried: true };
      }
    }

    return NextResponse.json({
      resource: bestPlan,
      validation: bestValidation,
      schedule,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

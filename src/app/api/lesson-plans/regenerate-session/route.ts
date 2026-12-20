import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  LESSON_PLAN_PROMPT_VERSION,
  LESSON_PLAN_SYSTEM_PROMPT,
  buildRegenerateSessionsPrompt,
} from "@/lib/ai/prompts/lesson-plan-prompt";
import { AppError } from "@/lib/contracts/errors";
import {
  aiLessonSessionsResponseSchema,
  regenerateLessonSessionRequestSchema,
} from "@/lib/contracts/lesson-plan";
import { createId } from "@/lib/utils/id";
import { validateLessonPlan } from "@/lib/validators/lesson-plan-validator";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { plan, sessionIds, teacherGuidance, referenceNotes } =
      regenerateLessonSessionRequestSchema.parse(body);

    const targets = plan.lessons.filter((l) => sessionIds.includes(l.id));
    if (targets.length === 0) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "Target lesson session(s) were not found in this plan.",
      });
    }

    const { data, meta } = await runStructuredGeneration({
      promptVersion: `${LESSON_PLAN_PROMPT_VERSION}-regen`,
      systemPrompt: LESSON_PLAN_SYSTEM_PROMPT,
      userPrompt: buildRegenerateSessionsPrompt(
        plan.board,
        plan.classLevel,
        plan.subject,
        plan.language,
        targets,
        teacherGuidance,
        referenceNotes,
      ),
      schema: aiLessonSessionsResponseSchema,
      referencesUsed: targets.map((t) => `Session ${t.sequence}`),
      maxTokens: 8192,
    });

    const aiBySeq = new Map(data.lessons.map((l) => [l.sequence, l]));
    const updatedLessons = plan.lessons.map((existing) => {
      if (!sessionIds.includes(existing.id)) return existing;
      const matched = aiBySeq.get(existing.sequence);
      if (!matched) return existing;
      // Preserve locked schedule metadata & original session ID!
      return {
        ...existing,
        title: matched.title.trim() || existing.title,
        objectives: matched.objectives,
        expectedOutcomes: matched.expectedOutcomes,
        priorKnowledge: matched.priorKnowledge,
        keyConcepts: matched.keyConcepts,
        explanation: matched.explanation,
        teachingSteps: matched.teachingSteps,
        teacherActivities: matched.teacherActivities,
        studentActivities: matched.studentActivities,
        classroomInteraction: matched.classroomInteraction,
        activities: matched.activities.map((a) => ({
          id: createId("act"),
          phase: a.phase,
          description: a.description,
          minutes: a.minutes,
        })),
        resources: matched.resources,
        classroomQuestions: matched.classroomQuestions,
        checksForUnderstanding: matched.checksForUnderstanding,
        formativeAssessment: matched.formativeAssessment,
        homework: matched.homework,
        supportAdaptation: matched.supportAdaptation,
        challengeAdaptation: matched.challengeAdaptation,
        revisionPoints: matched.revisionPoints,
        shortPeriodAlternative: matched.shortPeriodAlternative,
        longPeriodAlternative: matched.longPeriodAlternative,
      };
    });

    const updatedPlan = {
      ...plan,
      lessons: updatedLessons,
      generationMeta: meta,
      updatedAt: new Date().toISOString(),
    };

    const validation = validateLessonPlan(updatedPlan);
    return NextResponse.json({ resource: updatedPlan, validation });
  } catch (error) {
    return handleApiError(error);
  }
}

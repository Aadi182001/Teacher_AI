import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  QUESTION_PAPER_PROMPT_VERSION,
  QUESTION_PAPER_SYSTEM_PROMPT,
  buildQuestionPaperSlotPlanPrompt,
  buildSlotCorrectionPrompt,
} from "@/lib/ai/prompts/question-paper-prompt";
import {
  AllocationPlan,
  AllocationSlotDeviation,
  FourLayerStatus,
  buildDeterministicAllocationPlan,
  comparePaperToAllocationPlan,
} from "@/lib/blueprint/allocation-engine";
import { AppError } from "@/lib/contracts/errors";
import {
  AiQuestionPaperResponse,
  QuestionItem,
  QuestionPaperDocument,
  QuestionPaperInput,
  QuestionSection,
  aiQuestionPaperResponseSchema,
  computeBlueprintSectionMarks,
  questionPaperInputSchema,
} from "@/lib/contracts/question-paper";
import { GenerationMeta } from "@/lib/contracts/common";
import { createId } from "@/lib/utils/id";
import {
  computePaperBlueprintReport,
  validateQuestionPaper,
  validateQuestionPaperBlueprint,
} from "@/lib/validators/question-paper-validator";

export const runtime = "nodejs";

/**
 * Assemble the generated draft while checking raw AI echoed metadata against
 * the fixed deterministic AllocationPlan. Deviations are recorded transparently
 * (never hidden), and locked slot metadata ensures the paper matches the plan.
 */
function assembleFromSlotPlan(
  input: QuestionPaperInput,
  plan: AllocationPlan,
  data: AiQuestionPaperResponse,
  meta: GenerationMeta,
  schoolName?: string,
  teacherName?: string,
): { paper: QuestionPaperDocument; deviations: AllocationSlotDeviation[] } {
  const aiAllQuestions = data.sections.flatMap((s) => s.questions);
  const aiBySlotId = new Map<string, (typeof aiAllQuestions)[number]>();
  const aiByNumber = new Map<number, (typeof aiAllQuestions)[number]>();
  for (const q of aiAllQuestions) {
    if (q.slotId) aiBySlotId.set(q.slotId, q);
    aiByNumber.set(q.number, q);
  }

  // Build a raw inspection copy to measure exact AI adherence vs predetermined slot plan
  const rawSections: QuestionSection[] = input.sections.map((bp, secIdx) => {
    const bpSlots = plan.slots.filter((s) => s.sectionId === bp.id);
    const aiSec =
      data.sections.find((s) => s.label.toLowerCase() === bp.label.toLowerCase()) ??
      data.sections[secIdx];
    const questions: QuestionItem[] = [];
    for (const slot of bpSlots) {
      const matched = aiBySlotId.get(slot.slotId) ?? aiByNumber.get(slot.number);
      if (!matched) continue;
      questions.push({
        id: createId("q"),
        number: slot.number,
        text: matched.text.trim(),
        type: matched.type,
        marks: matched.marks,
        difficulty: matched.difficulty,
        cognitiveSkill: matched.cognitiveSkill,
        competency: matched.competency,
        chapter: matched.chapter,
        topic: matched.topic,
        choiceGroup: matched.choiceGroup?.trim() || undefined,
        options: matched.options,
        diagramNote: matched.diagramNote,
      });
    }

    return {
      id: bp.id,
      label: bp.label,
      title: bp.title,
      instructions: aiSec?.instructions?.trim() || bp.instructions,
      questionType: bp.questionType,
      choiceRule: bp.choiceRule,
      attemptCount: bp.attemptCount,
      targetMarks: computeBlueprintSectionMarks(bp),
      marksPerQuestion: bp.marksPerQuestion,
      expectedQuestionCount: bp.questionCount,
      questions,
    };
  });

  const now = new Date().toISOString();
  const rawPaperForComparison: QuestionPaperDocument = {
    id: "cmp",
    type: "question_paper",
    title: input.title,
    status: "draft",
    origin: "ai_generated",
    board: input.board,
    classLevel: input.classLevel,
    subject: input.subject,
    examName: input.examName,
    academicYear: input.academicYear,
    language: input.language,
    chapters: input.chapters,
    totalMarks: input.totalMarks,
    durationMinutes: input.durationMinutes,
    generalInstructions: [],
    sections: rawSections,
    createdAt: now,
    updatedAt: now,
  };

  const deviations = comparePaperToAllocationPlan(rawPaperForComparison, plan);

  // Build final draft locked to the predetermined deterministic slot classifications.
  const lockedSections: QuestionSection[] = input.sections.map((bp, secIdx) => {
    const bpSlots = plan.slots.filter((s) => s.sectionId === bp.id);
    const aiSec =
      data.sections.find((s) => s.label.toLowerCase() === bp.label.toLowerCase()) ??
      data.sections[secIdx];

    const questions: QuestionItem[] = bpSlots.map((slot) => {
      const matched = aiBySlotId.get(slot.slotId) ?? aiByNumber.get(slot.number);
      return {
        id: createId("q"),
        number: slot.number,
        text: matched?.text.trim() ?? "",
        type: slot.type,
        marks: slot.marks,
        difficulty: slot.difficulty,
        cognitiveSkill: slot.cognitiveSkill,
        competency: slot.competency,
        chapter: slot.chapter,
        topic: matched?.topic,
        choiceGroup: slot.choiceGroup,
        options: matched?.options,
        diagramNote: matched?.diagramNote,
      };
    });

    return {
      id: bp.id,
      label: bp.label,
      title: bp.title,
      instructions: aiSec?.instructions?.trim() || bp.instructions,
      questionType: bp.questionType,
      choiceRule: bp.choiceRule,
      attemptCount: bp.attemptCount,
      targetMarks: computeBlueprintSectionMarks(bp),
      marksPerQuestion: bp.marksPerQuestion,
      expectedQuestionCount: bp.questionCount,
      questions,
    };
  });

  const paper: QuestionPaperDocument = {
    id: createId("qp"),
    type: "question_paper",
    title: input.title,
    status: "draft",
    origin: "ai_generated",
    schoolName: schoolName || undefined,
    teacherName: teacherName || undefined,
    board: input.board,
    classLevel: input.classLevel,
    subject: input.subject,
    examName: input.examName,
    academicYear: input.academicYear,
    examDate: input.examDate,
    language: input.language,
    chapters: input.chapters,
    totalMarks: input.totalMarks,
    durationMinutes: input.durationMinutes,
    generalInstructions:
      input.generalInstructions.length > 0
        ? input.generalInstructions
        : data.generalInstructions.length > 0
          ? data.generalInstructions
          : [
              "All questions are compulsory unless internal choice is indicated.",
              "Marks for each question are shown against it.",
            ],
    sections: lockedSections,
    difficultyMix: input.difficultyMix,
    questionTypeMix: input.useQuestionTypeMix ? input.questionTypeMix : undefined,
    competencyMix: input.useCompetencyMix ? input.competencyMix : undefined,
    cognitiveMix: input.useCognitiveMix ? input.cognitiveMix : undefined,
    allocationDeviations: deviations,
    allocationRouteGuarantee: plan.attemptRouteGuarantee,
    allocationExact: plan.isExactOverall,
    referenceFiles: input.referenceFiles,
    referenceSummary:
      input.referenceFiles && input.referenceFiles.length > 0
        ? `Teacher reference files used: ${input.referenceFiles.map((f) => f.fileName).join(", ")}.`
        : input.referenceNotes?.trim()
          ? "Teacher-provided reference notes used during generation."
          : "No external syllabus/reference document attached; teacher review required.",
    generationMeta: meta,
    createdAt: now,
    updatedAt: now,
  };

  return { paper, deviations };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const schoolName =
      typeof body?.schoolName === "string" ? body.schoolName.trim().slice(0, 150) : undefined;
    const teacherName =
      typeof body?.teacherName === "string" ? body.teacherName.trim().slice(0, 100) : undefined;
    const input = questionPaperInputSchema.parse(body);

    const bpValidation = validateQuestionPaperBlueprint(input);
    if (!bpValidation.isValid) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "Blueprint validation failed before AI generation.",
        details: bpValidation.issues.map((i) => i.message),
      });
    }

    // Step 1: Run Deterministic Allocation Engine BEFORE calling Gemini!
    const allocationPlan = buildDeterministicAllocationPlan(input);
    if (!allocationPlan.feasible) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The requested blueprint contains conflicting or unachievable constraints.",
        details: allocationPlan.conflicts,
        hint: "Adjust your section counts, question types, or percentage targets before generating.",
      });
    }

    const referencesUsed = [
      `${input.board} ${input.classLevel} ${input.subject}: ${input.chapters.join(", ")}`,
      ...(input.referenceFiles?.map((f) => `Reference file: ${f.fileName}`) ?? []),
      ...(input.referenceNotes?.trim() && !(input.referenceFiles?.length)
        ? ["Teacher-provided reference notes"]
        : []),
    ];

    const started = Date.now();
    const first = await runStructuredGeneration({
      promptVersion: QUESTION_PAPER_PROMPT_VERSION,
      systemPrompt: QUESTION_PAPER_SYSTEM_PROMPT,
      userPrompt: buildQuestionPaperSlotPlanPrompt(input, allocationPlan),
      schema: aiQuestionPaperResponseSchema,
      referencesUsed,
      maxTokens: 12288,
    });

    let best = assembleFromSlotPlan(
      input,
      allocationPlan,
      first.data,
      first.meta,
      schoolName,
      teacherName,
    );
    let bestValidation = validateQuestionPaper(best.paper);

    // Bounded 1-time retry ONLY if AI missed slots, returned blank questions, or produced duplicates.
    const needsRetry =
      !bestValidation.isValid ||
      best.deviations.some((d) => d.field === "missing") ||
      bestValidation.issues.some((i) =>
        ["DUPLICATE_QUESTION", "NEAR_DUPLICATE_QUESTION", "EMPTY_QUESTION_TEXT"].includes(i.code),
      );

    if (needsRetry) {
      const retryIssues = [
        ...bestValidation.issues.filter((i) => i.severity !== "info").map((i) => i.message),
        ...best.deviations
          .filter((d) => d.field === "missing")
          .map((d) => `Missing slot ${d.slotId} (${d.expected})`),
      ];
      try {
        const second = await runStructuredGeneration({
          promptVersion: `${QUESTION_PAPER_PROMPT_VERSION}-correct`,
          systemPrompt: QUESTION_PAPER_SYSTEM_PROMPT,
          userPrompt: buildSlotCorrectionPrompt(input, allocationPlan, [...new Set(retryIssues)].slice(0, 12)),
          schema: aiQuestionPaperResponseSchema,
          referencesUsed,
          temperature: 0.2,
          maxTokens: 12288,
        });
        const candidate = assembleFromSlotPlan(
          input,
          allocationPlan,
          second.data,
          { ...second.meta, durationMs: Date.now() - started, retried: true },
          schoolName,
          teacherName,
        );
        const candidateVal = validateQuestionPaper(candidate.paper);
        const score = (v: typeof bestValidation, dev: AllocationSlotDeviation[]) =>
          (v.isValid ? 100 : 0) -
          v.issues.filter((i) => i.severity === "error").length * 25 -
          v.issues.filter((i) => i.severity === "warning").length * 5 -
          dev.filter((d) => d.field === "missing").length * 30 -
          dev.length * 2;
        if (score(candidateVal, candidate.deviations) >= score(bestValidation, best.deviations)) {
          best = candidate;
          bestValidation = candidateVal;
        } else {
          best.paper.generationMeta = { ...first.meta, durationMs: Date.now() - started, retried: true };
        }
      } catch {
        best.paper.generationMeta = { ...first.meta, durationMs: Date.now() - started, retried: true };
      }
    }

    const blueprintReport = computePaperBlueprintReport(best.paper);

    const statusLayers: FourLayerStatus = {
      structural: {
        passed: bestValidation.isValid,
        errorCount: bestValidation.issues.filter((i) => i.severity === "error").length,
        warningCount: bestValidation.issues.filter((i) => i.severity === "warning").length,
      },
      allocation: {
        passed: best.deviations.length === 0,
        deviationCount: best.deviations.length,
        deviations: best.deviations,
      },
      blueprint: {
        passed: blueprintReport.isBlueprintCompliant,
        summary: blueprintReport.isBlueprintCompliant
          ? allocationPlan.isExactOverall
            ? "Exact blueprint compliance achieved across all configured dimensions."
            : "Nearest feasible allocation applied (see rounding/tolerance notes)."
          : "One or more blueprint targets were violated.",
      },
      academicReview: {
        status: "pending_teacher_review",
        note: "Draft must be reviewed by a subject teacher for academic/scientific accuracy before classroom use.",
      },
    };

    return NextResponse.json({
      resource: best.paper,
      validation: bestValidation,
      blueprintReport,
      allocationPlan,
      statusLayers,
    });
  } catch (error) {
    return handleApiError(error);
  }
}

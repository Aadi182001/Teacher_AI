import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  ANSWER_KEY_PROMPT_VERSION,
  ANSWER_KEY_SYSTEM_PROMPT,
  buildRegenerateAnswerItemPrompt,
} from "@/lib/ai/prompts/answer-key-prompt";
import {
  aiSingleAnswerItemSchema,
  regenerateAnswerItemRequestSchema,
} from "@/lib/contracts/answer-key";
import { AppError } from "@/lib/contracts/errors";
import { createId } from "@/lib/utils/id";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { answerKey, itemId, scope, teacherGuidance, referenceNotes } =
      regenerateAnswerItemRequestSchema.parse(body);

    const target = answerKey.items.find((i) => i.id === itemId);
    if (!target) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "Target question item was not found in this answer key.",
      });
    }

    const { data, meta } = await runStructuredGeneration({
      promptVersion: `${ANSWER_KEY_PROMPT_VERSION}-${scope}`,
      systemPrompt: ANSWER_KEY_SYSTEM_PROMPT,
      userPrompt: buildRegenerateAnswerItemPrompt(
        answerKey.subject,
        answerKey.classLevel,
        answerKey.board,
        answerKey.language,
        target,
        scope,
        teacherGuidance,
        referenceNotes,
      ),
      schema: aiSingleAnswerItemSchema,
      referencesUsed: [`Source Question Q${target.questionNumber}`],
      maxTokens: 3072,
    });

    const updatedItems = answerKey.items.map((item) => {
      if (item.id !== itemId) return item;
      const nextPoints =
        scope === "answer" && item.markingPoints.length > 0
          ? item.markingPoints
          : data.markingPoints.map((mp) => ({
              id: createId("mp"),
              point: mp.point,
              marks: mp.marks,
            }));

      return {
        ...item,
        modelAnswer: scope === "rubric" && item.modelAnswer.trim() ? item.modelAnswer : data.modelAnswer.trim(),
        markingPoints: nextPoints,
        partialMarkGuidance: scope === "answer" ? item.partialMarkGuidance : data.partialMarkGuidance,
        acceptableAlternatives:
          scope === "rubric" ? item.acceptableAlternatives : data.acceptableAlternatives,
        commonMistakes: data.commonMistakes ?? item.commonMistakes,
        keywords: data.keywords ?? item.keywords,
        assessmentCriteria: data.assessmentCriteria ?? item.assessmentCriteria,
        mcqExplanation:
          item.questionType === "mcq"
            ? data.mcqExplanation ?? item.mcqExplanation
            : undefined,
        subQuestionAnswers:
          item.questionType === "case_based" && data.subQuestionAnswers
            ? data.subQuestionAnswers.map((sq) => ({
                id: createId("sq"),
                label: sq.label,
                answer: sq.answer,
                marks: sq.marks,
                evidenceFromCase: sq.evidenceFromCase,
              }))
            : item.subQuestionAnswers,
        numericalWorking:
          item.questionType === "numerical"
            ? data.numericalWorking ?? item.numericalWorking
            : undefined,
        diagramRequirements:
          item.questionType === "diagram"
            ? data.diagramRequirements ??
              data.diagramEvaluation?.description ??
              item.diagramRequirements
            : undefined,
        diagramEvaluation:
          item.questionType === "diagram"
            ? data.diagramEvaluation ?? item.diagramEvaluation
            : undefined,
        reviewFlag: data.reviewFlag,
        reviewReason: data.reviewReason,
      };
    });

    const updatedKey = {
      ...answerKey,
      items: updatedItems,
      generationMeta: meta,
      updatedAt: new Date().toISOString(),
    };

    const validation = validateAnswerKey(updatedKey);
    return NextResponse.json({ resource: updatedKey, validation });
  } catch (error) {
    return handleApiError(error);
  }
}

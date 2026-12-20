import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  ANSWER_KEY_PROMPT_VERSION,
  ANSWER_KEY_SYSTEM_PROMPT,
  buildRegenerateAnswerSectionPrompt,
} from "@/lib/ai/prompts/answer-key-prompt";
import {
  aiAnswerSectionResponseSchema,
  regenerateAnswerSectionRequestSchema,
} from "@/lib/contracts/answer-key";
import { AppError } from "@/lib/contracts/errors";
import { createId } from "@/lib/utils/id";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { answerKey, sectionLabel, teacherGuidance, referenceNotes } =
      regenerateAnswerSectionRequestSchema.parse(body);

    const sectionItems = answerKey.items.filter((i) => i.sectionLabel === sectionLabel);
    if (sectionItems.length === 0) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: `Section "${sectionLabel}" was not found in this answer key.`,
      });
    }

    const { data, meta } = await runStructuredGeneration({
      promptVersion: `${ANSWER_KEY_PROMPT_VERSION}-section`,
      systemPrompt: ANSWER_KEY_SYSTEM_PROMPT,
      userPrompt: buildRegenerateAnswerSectionPrompt(
        answerKey.subject,
        answerKey.classLevel,
        answerKey.board,
        answerKey.language,
        sectionLabel,
        sectionItems,
        teacherGuidance,
        referenceNotes,
      ),
      schema: aiAnswerSectionResponseSchema,
      referencesUsed: [`Section: ${sectionLabel}`],
      maxTokens: 8192,
    });

    const aiById = new Map(data.items.map((i) => [i.sourceQuestionId, i]));
    const aiByNum = new Map(data.items.map((i) => [i.questionNumber, i]));

    const updatedItems = answerKey.items.map((item) => {
      if (item.sectionLabel !== sectionLabel) return item;
      const matched = aiById.get(item.sourceQuestionId) ?? aiByNum.get(item.questionNumber);
      if (!matched) return item;
      return {
        ...item,
        modelAnswer: matched.modelAnswer.trim(),
        markingPoints:
          matched.markingPoints.length > 0
            ? matched.markingPoints.map((mp) => ({
                id: createId("mp"),
                point: mp.point,
                marks: mp.marks,
              }))
            : item.markingPoints,
        partialMarkGuidance: matched.partialMarkGuidance,
        acceptableAlternatives: matched.acceptableAlternatives,
        commonMistakes: matched.commonMistakes ?? [],
        keywords: matched.keywords ?? [],
        assessmentCriteria: matched.assessmentCriteria,
        mcqExplanation: item.questionType === "mcq" ? matched.mcqExplanation : undefined,
        subQuestionAnswers:
          item.questionType === "case_based" && matched.subQuestionAnswers
            ? matched.subQuestionAnswers.map((sq) => ({
                id: createId("sq"),
                label: sq.label,
                answer: sq.answer,
                marks: sq.marks,
                evidenceFromCase: sq.evidenceFromCase,
              }))
            : item.subQuestionAnswers,
        numericalWorking:
          item.questionType === "numerical" ? matched.numericalWorking : undefined,
        diagramRequirements:
          item.questionType === "diagram"
            ? matched.diagramRequirements ??
              matched.diagramEvaluation?.description ??
              item.diagramRequirements
            : undefined,
        diagramEvaluation:
          item.questionType === "diagram" ? matched.diagramEvaluation : undefined,
        reviewFlag: matched.reviewFlag,
        reviewReason: matched.reviewReason,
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

import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  ANSWER_KEY_PROMPT_VERSION,
  ANSWER_KEY_SYSTEM_PROMPT,
  buildAnswerKeyRepairPrompt,
  buildAnswerKeyUserPrompt,
} from "@/lib/ai/prompts/answer-key-prompt";
import {
  AiAnswerKeyResponse,
  AnswerKeyDocument,
  AnswerKeyItem,
  aiAnswerKeyResponseSchema,
  answerKeyGenerateRequestSchema,
} from "@/lib/contracts/answer-key";
import { GenerationMeta } from "@/lib/contracts/common";
import { AppError } from "@/lib/contracts/errors";
import { QuestionPaperDocument } from "@/lib/contracts/question-paper";
import { createId } from "@/lib/utils/id";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";

export const runtime = "nodejs";

function assembleAnswerKey(
  sourcePaper: QuestionPaperDocument,
  data: AiAnswerKeyResponse,
  meta: GenerationMeta,
  title?: string,
): AnswerKeyDocument {
  const sourceQuestions = sourcePaper.sections.flatMap((section) =>
    section.questions.map((q) => ({ sectionLabel: section.label, question: q })),
  );
  const aiById = new Map(data.items.map((item) => [item.sourceQuestionId, item]));
  const aiByNumber = new Map(data.items.map((item) => [item.questionNumber, item]));

  // Bind 1-to-1 to the authoritative source question paper so IDs, numbering, text, and maxMarks cannot drift.
  const items: AnswerKeyItem[] = sourceQuestions.map(({ sectionLabel, question }) => {
    const matched = aiById.get(question.id) ?? aiByNumber.get(question.number);
    return {
      id: createId("aki"),
      sourceQuestionId: question.id,
      sectionLabel,
      questionNumber: question.number,
      questionType: question.type,
      questionTextSnapshot: question.text,
      maxMarks: question.marks,
      difficulty: question.difficulty,
      competency: question.competency,
      chapter: question.chapter,
      choiceGroup: question.choiceGroup,
      modelAnswer: matched?.modelAnswer.trim() ?? "",
      markingPoints:
        matched && matched.markingPoints.length > 0
          ? matched.markingPoints.map((mp) => ({
              id: createId("mp"),
              point: mp.point,
              marks: mp.marks,
            }))
          : [{ id: createId("mp"), point: "", marks: question.marks }],
      partialMarkGuidance: matched?.partialMarkGuidance ?? "",
      acceptableAlternatives: matched?.acceptableAlternatives ?? [],
      commonMistakes: matched?.commonMistakes ?? [],
      keywords: matched?.keywords ?? [],
      assessmentCriteria: matched?.assessmentCriteria,
      mcqExplanation: question.type === "mcq" ? matched?.mcqExplanation : undefined,
      subQuestionAnswers:
        question.type === "case_based" && matched?.subQuestionAnswers
          ? matched.subQuestionAnswers.map((sq) => ({
              id: createId("sq"),
              label: sq.label,
              answer: sq.answer,
              marks: sq.marks,
              evidenceFromCase: sq.evidenceFromCase,
            }))
          : undefined,
      numericalWorking:
        question.type === "numerical" ? matched?.numericalWorking : undefined,
      diagramRequirements:
        question.type === "diagram"
          ? matched?.diagramRequirements ??
            matched?.diagramEvaluation?.description ??
            question.diagramNote
          : undefined,
      diagramEvaluation:
        question.type === "diagram" ? matched?.diagramEvaluation : undefined,
      reviewFlag: matched ? matched.reviewFlag : true,
      reviewReason: matched
        ? matched.reviewReason
        : "AI output did not include an answer for this question — please review and fill in.",
    };
  });

  const now = new Date().toISOString();
  return {
    id: createId("ak"),
    type: "answer_key",
    title: title?.trim() || `${sourcePaper.title} — Answer Key`,
    status: "draft",
    origin: "ai_generated",
    sourcePaperId: sourcePaper.id,
    sourcePaperTitle: sourcePaper.title,
    sourcePaperUpdatedAt: sourcePaper.updatedAt,
    schoolName: sourcePaper.schoolName,
    teacherName: sourcePaper.teacherName,
    board: sourcePaper.board,
    classLevel: sourcePaper.classLevel,
    subject: sourcePaper.subject,
    examName: sourcePaper.examName,
    totalMarks: sourcePaper.totalMarks,
    language: sourcePaper.language,
    items,
    generalMarkingNotes:
      data.generalMarkingNotes.length > 0
        ? data.generalMarkingNotes
        : [
            "Award marks according to the point-wise marking rubric; accept scientifically equivalent wording.",
            "Do not award the same mark twice for overlapping answer points.",
          ],
    generationMeta: meta,
    createdAt: now,
    updatedAt: now,
  };
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      sourcePaper,
      title,
      includePartialMarking,
      includeAlternatives,
      referenceNotes,
    } = answerKeyGenerateRequestSchema.parse(body);

    const sourceQuestions = sourcePaper.sections.flatMap((section) =>
      section.questions.map((q) => ({ sectionLabel: section.label, question: q })),
    );

    if (sourceQuestions.length === 0) {
      throw new AppError({
        code: "VALIDATION_ERROR",
        status: 400,
        message: "The selected question paper contains no questions to generate an answer key for.",
      });
    }

    const promptOptions = { includePartialMarking, includeAlternatives, referenceNotes };
    const referencesUsed = [
      `Source Question Paper: ${sourcePaper.title}`,
      ...(referenceNotes?.trim() ? ["Teacher-provided reference notes"] : []),
    ];

    const started = Date.now();
    const first = await runStructuredGeneration({
      promptVersion: ANSWER_KEY_PROMPT_VERSION,
      systemPrompt: ANSWER_KEY_SYSTEM_PROMPT,
      userPrompt: buildAnswerKeyUserPrompt(sourcePaper, promptOptions),
      schema: aiAnswerKeyResponseSchema,
      referencesUsed,
      maxTokens: 16384,
    });

    let bestKey = assembleAnswerKey(sourcePaper, first.data, first.meta, title);
    let bestValidation = validateAnswerKey(bestKey, sourcePaper);

    // Bounded 1-time deterministic rubric repair pass if any marking-point sum, sub-question sum, or missing answer fails.
    const needsRepair =
      !bestValidation.isValid ||
      bestValidation.issues.some((i) =>
        [
          "MARKING_POINTS_SUM_MISMATCH",
          "SUBQUESTION_MARKS_MISMATCH",
          "EMPTY_MODEL_ANSWER",
          "MISSING_ANSWER_FOR_QUESTION",
        ].includes(i.code),
      );

    if (needsRepair) {
      const violations = bestValidation.issues
        .filter((i) => i.severity === "error")
        .map((i) => i.message)
        .slice(0, 12);
      try {
        const second = await runStructuredGeneration({
          promptVersion: `${ANSWER_KEY_PROMPT_VERSION}-correct`,
          systemPrompt: ANSWER_KEY_SYSTEM_PROMPT,
          userPrompt: buildAnswerKeyRepairPrompt(sourcePaper, promptOptions, violations),
          schema: aiAnswerKeyResponseSchema,
          referencesUsed,
          temperature: 0.15,
          maxTokens: 16384,
        });
        const candidateKey = assembleAnswerKey(
          sourcePaper,
          second.data,
          { ...second.meta, durationMs: Date.now() - started, retried: true },
          title,
        );
        const candidateVal = validateAnswerKey(candidateKey, sourcePaper);
        const errCount = (v: typeof bestValidation) =>
          v.issues.filter((i) => i.severity === "error").length;
        if (errCount(candidateVal) <= errCount(bestValidation)) {
          bestKey = candidateKey;
          bestValidation = candidateVal;
        } else {
          bestKey.generationMeta = {
            ...first.meta,
            durationMs: Date.now() - started,
            retried: true,
          };
        }
      } catch {
        bestKey.generationMeta = {
          ...first.meta,
          durationMs: Date.now() - started,
          retried: true,
        };
      }
    }

    return NextResponse.json({ resource: bestKey, validation: bestValidation });
  } catch (error) {
    return handleApiError(error);
  }
}

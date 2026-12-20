import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api/route-helpers";
import { runStructuredGeneration } from "@/lib/ai/orchestrator";
import {
  QUESTION_PAPER_PROMPT_VERSION,
  QUESTION_PAPER_SYSTEM_PROMPT,
  buildRegenerateQuestionPrompt,
} from "@/lib/ai/prompts/question-paper-prompt";
import { AppError } from "@/lib/contracts/errors";
import {
  QuestionItem,
  aiRegenerateResponseSchema,
  regenerateQuestionRequestSchema,
} from "@/lib/contracts/question-paper";
import { createId } from "@/lib/utils/id";
import { validateQuestionPaper } from "@/lib/validators/question-paper-validator";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { paper, sectionId, questionId, teacherGuidance, referenceNotes } =
      regenerateQuestionRequestSchema.parse(body);

    const section = paper.sections.find((s) => s.id === sectionId);
    if (!section) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "Target section was not found in the provided question paper.",
      });
    }

    const targetQuestion = questionId
      ? section.questions.find((q) => q.id === questionId)
      : undefined;

    if (questionId && !targetQuestion) {
      throw new AppError({
        code: "NOT_FOUND",
        status: 404,
        message: "Target question was not found in the specified section.",
      });
    }

    const { data, meta } = await runStructuredGeneration({
      promptVersion: `${QUESTION_PAPER_PROMPT_VERSION}-regen`,
      systemPrompt: QUESTION_PAPER_SYSTEM_PROMPT,
      userPrompt: buildRegenerateQuestionPrompt(
        paper,
        section,
        targetQuestion,
        teacherGuidance,
        referenceNotes,
      ),
      schema: aiRegenerateResponseSchema,
      referencesUsed: [
        `${paper.board} ${paper.classLevel} ${paper.subject}: ${paper.chapters.join(", ")}`,
      ],
      maxTokens: 4096,
    });

    if (data.questions.length === 0) {
      throw new AppError({
        code: "AI_OUTPUT_INVALID",
        status: 502,
        message: "AI did not return any replacement questions.",
      });
    }

    const updatedSections = paper.sections.map((sec) => {
      if (sec.id !== section.id) return sec;

      if (targetQuestion) {
        const replacement = data.questions[0];
        const nextQ: QuestionItem = {
          ...targetQuestion,
          text: replacement.text.trim(),
          type: targetQuestion.type,
          marks: targetQuestion.marks,
          difficulty: replacement.difficulty,
          cognitiveSkill: replacement.cognitiveSkill,
          competency: replacement.competency ?? targetQuestion.competency,
          chapter: replacement.chapter || targetQuestion.chapter,
          topic: replacement.topic,
          choiceGroup: targetQuestion.choiceGroup ?? replacement.choiceGroup,
          options: replacement.options ?? targetQuestion.options,
          diagramNote: replacement.diagramNote ?? targetQuestion.diagramNote,
        };
        return {
          ...sec,
          questions: sec.questions.map((q) => (q.id === targetQuestion.id ? nextQ : q)),
        };
      }

      const nextQuestions: QuestionItem[] = sec.questions.map((existing, idx) => {
        const replacement = data.questions[idx];
        if (!replacement) return existing;
        return {
          id: createId("q"),
          number: existing.number,
          text: replacement.text.trim(),
          type: existing.type,
          marks: existing.marks,
          difficulty: replacement.difficulty,
          cognitiveSkill: replacement.cognitiveSkill,
          chapter: replacement.chapter || existing.chapter,
          topic: replacement.topic,
          choiceGroup: existing.choiceGroup ?? replacement.choiceGroup,
          options: replacement.options,
          diagramNote: replacement.diagramNote,
        };
      });
      return { ...sec, questions: nextQuestions };
    });

    const updatedPaper = {
      ...paper,
      sections: updatedSections,
      generationMeta: meta,
      updatedAt: new Date().toISOString(),
    };

    const validation = validateQuestionPaper(updatedPaper);
    return NextResponse.json({ resource: updatedPaper, validation });
  } catch (error) {
    return handleApiError(error);
  }
}

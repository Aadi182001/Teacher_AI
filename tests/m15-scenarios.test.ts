import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { POST as regenQpPost } from "@/app/api/question-papers/regenerate/route";
import { POST as genAkPost } from "@/app/api/answer-keys/generate/route";
import { POST as regenAkPost } from "@/app/api/answer-keys/regenerate-item/route";
import { POST as genLpPost } from "@/app/api/lesson-plans/generate/route";
import { createBlankQuestionPaperFromInput } from "@/lib/templates/question-paper-templates";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import { createBlankLessonPlanFromInput } from "@/lib/templates/lesson-plan-templates";
import {
  validateQuestionPaper,
  validateQuestionPaperBlueprint,
} from "@/lib/validators/question-paper-validator";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";
import { validateLessonPlan } from "@/lib/validators/lesson-plan-validator";
import { PlanningMode, lessonPlanInputSchema } from "@/lib/contracts/lesson-plan";

describe("M1.5 scenario verification — 30-mark CBSE Class 10 Science (Life Processes)", () => {
  it("validates a 30-mark Life Processes blueprint with internal OR choice and 30/50/20 difficulty mix", () => {
    const input = {
      title: "Unit Test — Life Processes (30 Marks)",
      board: "CBSE",
      classLevel: "Class 10",
      subject: "Science",
      examName: "Unit Test I",
      academicYear: "2026-27",
      language: "English" as const,
      chapters: ["Life Processes"],
      totalMarks: 30,
      durationMinutes: 60,
      difficultyMix: { easy: 30, medium: 50, hard: 20 },
      useQuestionTypeMix: false,
      useCompetencyMix: false,
      useCognitiveMix: false,
      generalInstructions: [],
      sections: [
        {
          id: "s1",
          label: "Section A",
          title: "MCQs",
          questionType: "mcq" as const,
          questionCount: 6,
          marksPerQuestion: 1,
          choiceRule: "none" as const,
          instructions: "",
        },
        {
          id: "s2",
          label: "Section B",
          title: "Short Answer",
          questionType: "short" as const,
          questionCount: 4,
          marksPerQuestion: 2,
          choiceRule: "none" as const,
          instructions: "",
        },
        {
          id: "s3",
          label: "Section C",
          title: "Structured Answer",
          questionType: "short" as const,
          questionCount: 2,
          marksPerQuestion: 3,
          choiceRule: "none" as const,
          instructions: "",
        },
        {
          id: "s4",
          label: "Section D",
          title: "Long Answer (Internal OR Pair)",
          questionType: "long" as const,
          questionCount: 4, // 2 OR pairs x 5 marks = 10 marks
          marksPerQuestion: 5,
          choiceRule: "either_or" as const,
          instructions: "Attempt one question from each pair.",
        },
      ],
    };

    const bp = validateQuestionPaperBlueprint(input);
    expect(bp.isValid).toBe(true);
    expect(bp.summary.computedBlueprintMarks).toBe(30);

    const paper = createBlankQuestionPaperFromInput(input, "Sunrise Public School");
    // Fill unique realistic text
    paper.sections.forEach((sec) => {
      sec.questions.forEach((q) => {
        q.text = `Sample CBSE Class 10 Life Processes question ${q.number} covering distinct subtopic ${q.number}.`;
        if (q.type === "mcq") {
          q.options = [
            { label: "A", text: "Option A" },
            { label: "B", text: "Option B" },
            { label: "C", text: "Option C" },
            { label: "D", text: "Option D" },
          ];
        }
      });
    });

    const paperCheck = validateQuestionPaper(paper);
    expect(paperCheck.isValid).toBe(true);
    expect(paperCheck.summary.computedTotalMarks).toBe(30);

    // Linked Answer Key preserves all 16 questions 1-to-1
    const ak = createBlankAnswerKeyFromPaper(paper, "Life Processes — Answer Key");
    expect(ak.items).toHaveLength(16);
    ak.items.forEach((item) => {
      item.modelAnswer = `Model answer for Q${item.questionNumber}.`;
      item.markingPoints = [{ id: `mp-${item.questionNumber}`, point: "Core point", marks: item.maxMarks }];
    });
    const akCheck = validateAnswerKey(ak, paper);
    expect(akCheck.isValid).toBe(true);
    expect(akCheck.summary.linkedToLivePaper).toBe(true);
  });

  it("supports and validates all four Lesson Planner modes (daily, weekly, monthly, chapter_wise)", () => {
    const configs: Array<{ mode: PlanningMode; periods: number; days: number }> = [
      { mode: "daily", periods: 1, days: 1 },
      { mode: "weekly", periods: 4, days: 5 },
      { mode: "monthly", periods: 12, days: 20 },
      { mode: "chapter_wise", periods: 6, days: 8 },
    ];

    for (const cfg of configs) {
      const parsed = lessonPlanInputSchema.parse({
        title: `Life Processes (${cfg.mode})`,
        board: "CBSE",
        classLevel: "Class 10",
        subject: "Science",
        chapterOrTopic: "Life Processes",
        planningMode: cfg.mode,
        language: "English",
        periodLengthMinutes: 40,
        availablePeriods: cfg.periods,
        availableTeachingDays: cfg.days,
      });
      const plan = createBlankLessonPlanFromInput(parsed, "Sunrise Public School");
      expect(plan.planningMode).toBe(cfg.mode);
      expect(plan.lessons.length).toBeLessThanOrEqual(cfg.periods);
      plan.lessons.forEach((l) => {
        l.objectives = ["Explain core Life Processes concepts."];
        l.formativeAssessment = "Short exit quiz.";
      });
      const check = validateLessonPlan(plan);
      expect(check.isValid).toBe(true);
      expect(check.summary.totalPlannedMinutes).toBeLessThanOrEqual(cfg.periods * 40);
    }
  });

  it("returns honest 503 AI_NOT_CONFIGURED across all remaining AI endpoints when no key is set", async () => {
    const orig = { ...process.env };
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    process.env.AI_PROVIDER = "auto";

    try {
      const paper = createBlankQuestionPaperFromInput({
        title: "QP Test",
        board: "CBSE",
        classLevel: "Class 10",
        subject: "Science",
        examName: "Unit Test",
        academicYear: "2026-27",
        language: "English",
        chapters: ["Life Processes"],
        totalMarks: 2,
        durationMinutes: 30,
        difficultyMix: { easy: 50, medium: 50, hard: 0 },
        useQuestionTypeMix: false,
        useCompetencyMix: false,
        useCognitiveMix: false,
        generalInstructions: [],
        sections: [
          {
            id: "s1",
            label: "Section A",
            title: "Short",
            questionType: "short",
            questionCount: 1,
            marksPerQuestion: 2,
            choiceRule: "none",
            instructions: "",
          },
        ],
      });
      paper.sections[0].questions[0].text = "Define photosynthesis and write its equation.";
      const ak = createBlankAnswerKeyFromPaper(paper);

      const regenQpRes = await regenQpPost(
        new NextRequest("http://localhost/api/question-papers/regenerate", {
          method: "POST",
          body: JSON.stringify({
            paper,
            sectionId: "s1",
            questionId: paper.sections[0].questions[0].id,
          }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(regenQpRes.status).toBe(503);
      expect((await regenQpRes.json()).error.code).toBe("AI_NOT_CONFIGURED");

      const genAkRes = await genAkPost(
        new NextRequest("http://localhost/api/answer-keys/generate", {
          method: "POST",
          body: JSON.stringify({ sourcePaper: paper }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(genAkRes.status).toBe(503);
      expect((await genAkRes.json()).error.code).toBe("AI_NOT_CONFIGURED");

      const regenAkRes = await regenAkPost(
        new NextRequest("http://localhost/api/answer-keys/regenerate-item", {
          method: "POST",
          body: JSON.stringify({ answerKey: ak, itemId: ak.items[0].id }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(regenAkRes.status).toBe(503);
      expect((await regenAkRes.json()).error.code).toBe("AI_NOT_CONFIGURED");

      const genLpRes = await genLpPost(
        new NextRequest("http://localhost/api/lesson-plans/generate", {
          method: "POST",
          body: JSON.stringify({
            title: "Life Processes",
            board: "CBSE",
            classLevel: "Class 10",
            subject: "Science",
            chapterOrTopic: "Life Processes",
            planningMode: "daily",
            language: "English",
            periodLengthMinutes: 40,
            availablePeriods: 1,
            availableTeachingDays: 1,
          }),
          headers: { "Content-Type": "application/json" },
        }),
      );
      expect(genLpRes.status).toBe(503);
      expect((await genLpRes.json()).error.code).toBe("AI_NOT_CONFIGURED");
    } finally {
      process.env = orig;
    }
  });
});

import { describe, expect, it } from "vitest";
import {
  computeBlueprintSectionMarks,
  QuestionPaperInput,
} from "@/lib/contracts/question-paper";
import {
  createBlankQuestionPaperFromInput,
  createSampleDemoQuestionPaper,
} from "@/lib/templates/question-paper-templates";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import {
  createBlankLessonPlanFromInput,
  createSampleDemoLessonPlan,
} from "@/lib/templates/lesson-plan-templates";
import {
  renumberPaperQuestions,
  validateQuestionPaper,
  validateQuestionPaperBlueprint,
} from "@/lib/validators/question-paper-validator";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";
import { validateLessonPlan } from "@/lib/validators/lesson-plan-validator";

describe("Question Paper deterministic validation", () => {
  it("validates the sample 40-mark paper to exactly 40 marks with no blocking errors", () => {
    const sample = createSampleDemoQuestionPaper("Demo School");
    const result = validateQuestionPaper(sample);
    expect(result.isValid).toBe(true);
    expect(result.summary.computedTotalMarks).toBe(40);
    expect(result.summary.targetTotalMarks).toBe(40);
  });

  it("computes attempt_k_of_n and either_or section totals accurately", () => {
    expect(
      computeBlueprintSectionMarks({
        id: "s1",
        label: "Section B",
        title: "Short",
        questionType: "short",
        questionCount: 5,
        marksPerQuestion: 2,
        choiceRule: "attempt_k_of_n",
        attemptCount: 4,
        instructions: "",
      }),
    ).toBe(8);

    expect(
      computeBlueprintSectionMarks({
        id: "s2",
        label: "Section D",
        title: "Long",
        questionType: "long",
        questionCount: 4,
        marksPerQuestion: 5,
        choiceRule: "either_or",
        instructions: "",
      }),
    ).toBe(10);
  });

  it("flags blueprint total mismatch and difficulty mix errors", () => {
    const badInput: QuestionPaperInput = {
      title: "Bad Paper",
      board: "CBSE",
      classLevel: "Class 10",
      subject: "Science",
      examName: "Unit Test",
      academicYear: "2026-27",
      language: "English",
      chapters: ["Electricity"],
      totalMarks: 25,
      durationMinutes: 45,
      difficultyMix: { easy: 40, medium: 40, hard: 10 },
      useQuestionTypeMix: false,
      useCompetencyMix: false,
      useCognitiveMix: false,
      generalInstructions: [],
      sections: [
        {
          id: "sec1",
          label: "Section A",
          title: "MCQs",
          questionType: "mcq",
          questionCount: 10,
          marksPerQuestion: 1,
          choiceRule: "none",
          instructions: "",
        },
      ],
    };

    const result = validateQuestionPaperBlueprint(badInput);
    expect(result.isValid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("DIFFICULTY_MIX_SUM");
    expect(result.issues.map((i) => i.code)).toContain("BLUEPRINT_TOTAL_MISMATCH");
  });

  it("detects duplicate questions and unequal internal OR marks", () => {
    const sample = createSampleDemoQuestionPaper();
    sample.sections[0].questions[1].text = sample.sections[0].questions[0].text;
    sample.sections[3].questions[2].marks = 4; // OR pair has 5 vs 4 marks

    const result = validateQuestionPaper(sample);
    expect(result.isValid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("DUPLICATE_QUESTION");
    expect(result.issues.map((i) => i.code)).toContain("UNEQUAL_CHOICE_MARKS");
  });

  it("renumbers questions sequentially after reordering", () => {
    const sample = createSampleDemoQuestionPaper();
    sample.sections[0].questions[0].number = 99;
    const renumbered = renumberPaperQuestions(sample);
    const numbers = renumbered.sections.flatMap((s) => s.questions.map((q) => q.number));
    expect(numbers[0]).toBe(1);
    expect(numbers[numbers.length - 1]).toBe(numbers.length);
  });

  it("creates blank papers matching blueprint sections", () => {
    const blank = createBlankQuestionPaperFromInput({
      title: "Manual Paper",
      board: "CBSE",
      classLevel: "Class 9",
      subject: "Science",
      examName: "Unit Test 1",
      academicYear: "2026-27",
      language: "English",
      chapters: ["Motion"],
      totalMarks: 10,
      durationMinutes: 30,
      difficultyMix: { easy: 30, medium: 50, hard: 20 },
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
          questionCount: 5,
          marksPerQuestion: 2,
          choiceRule: "none",
          instructions: "",
        },
      ],
    });
    expect(blank.origin).toBe("manual");
    expect(blank.sections[0].questions).toHaveLength(5);
    expect(blank.sections[0].targetMarks).toBe(10);
  });
});

describe("Answer Key deterministic validation", () => {
  it("detects blank model answers, marking point sum mismatch, and max-marks drift", () => {
    const paper = createSampleDemoQuestionPaper();
    const ak = createBlankAnswerKeyFromPaper(paper);
    // Blank scaffold should fail because model answers are empty
    const blankResult = validateAnswerKey(ak, paper);
    expect(blankResult.isValid).toBe(false);
    expect(blankResult.issues.map((i) => i.code)).toContain("EMPTY_MODEL_ANSWER");

    // Fill answers cleanly and break one item's rubric sum + marks drift
    ak.items.forEach((item) => {
      item.modelAnswer = "Valid sample model answer text.";
      item.markingPoints = [{ id: `mp_${item.questionNumber}`, point: "Key point", marks: item.maxMarks }];
    });
    const okResult = validateAnswerKey(ak, paper);
    expect(okResult.isValid).toBe(true);

    ak.items[0].maxMarks = 9;
    ak.items[1].markingPoints = [{ id: "bad", point: "Too much", marks: 5 }];
    const brokenResult = validateAnswerKey(ak, paper);
    expect(brokenResult.isValid).toBe(false);
    expect(brokenResult.issues.map((i) => i.code)).toContain("MAX_MARKS_DRIFT");
    expect(brokenResult.issues.map((i) => i.code)).toContain("MARKING_POINTS_SUM_MISMATCH");
  });
});

describe("Lesson Plan deterministic validation", () => {
  it("validates the sample 3-period lesson plan with zero errors", () => {
    const plan = createSampleDemoLessonPlan();
    const result = validateLessonPlan(plan);
    expect(result.isValid).toBe(true);
    expect(result.summary.totalPlannedMinutes).toBe(120);
    expect(result.summary.totalAvailableMinutes).toBe(120);
  });

  it("flags duration overflow and activity timing overflow", () => {
    const plan = createBlankLessonPlanFromInput({
      title: "Overflow Plan",
      board: "CBSE",
      classLevel: "Class 10",
      subject: "Science",
      chapterOrTopic: "Electricity",
      planningMode: "weekly",
      language: "English",
      periodLengthMinutes: 40,
      availablePeriods: 2,
      availableTeachingDays: 2,
      startDate: "2026-12-25",
      endDate: "2026-12-20",
    });
    plan.lessons[0].durationMinutes = 60;
    plan.lessons[0].activities[0].minutes = 55;

    const result = validateLessonPlan(plan);
    expect(result.isValid).toBe(false);
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain("TOTAL_DURATION_EXCEEDED");
    expect(codes).toContain("ACTIVITY_DURATION_OVERFLOW");
    expect(codes).toContain("INVALID_DATE_RANGE");
  });
});

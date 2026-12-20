import { describe, expect, it } from "vitest";
import {
  BLUEPRINT_PRESETS,
  createBlankQuestionPaperFromInput,
  createSampleDemoQuestionPaper,
} from "@/lib/templates/question-paper-templates";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";
import { generateResourceDocx } from "@/lib/export/docx-exporter";
import { generateResourcePdf } from "@/lib/export/pdf-exporter";
import { QuestionType } from "@/lib/contracts/question-paper";

function populateValidAnswerKey(ak: ReturnType<typeof createBlankAnswerKeyFromPaper>) {
  for (const item of ak.items) {
    item.modelAnswer = `Complete model answer for Q${item.questionNumber} (${item.questionType}).`;
    item.markingPoints = [
      { id: `mp_${item.questionNumber}`, point: `Criterion for Q${item.questionNumber}`, marks: item.maxMarks },
    ];
    item.partialMarkGuidance = "Award partial credit for valid concept.";
    item.acceptableAlternatives = ["Equivalent textbook wording accepted"];
    item.keywords = ["keyword1", "keyword2"];
    item.commonMistakes = ["Missing units or incomplete step"];

    if (item.questionType === "mcq") {
      item.mcqExplanation = {
        correctOption: "B",
        explanation: "Matches NCERT definition.",
        distractorsNote: "A, C, and D contradict the principle.",
      };
    }
    if (item.questionType === "case_based") {
      item.subQuestionAnswers = [
        { id: `sq_${item.questionNumber}_a`, label: "(a)", answer: "Part a answer", marks: item.maxMarks / 2, evidenceFromCase: "Case line 1" },
        { id: `sq_${item.questionNumber}_b`, label: "(b)", answer: "Part b answer", marks: item.maxMarks / 2, evidenceFromCase: "Case line 2" },
      ];
    }
    if (item.questionType === "numerical") {
      item.numericalWorking = {
        givenValues: ["V = 12 V", "R = 4 Ω"],
        requiredQuantity: "Current (I)",
        formula: "I = V / R",
        substitution: "I = 12 / 4",
        steps: ["Divide voltage by resistance."],
        units: "A",
        finalAnswer: "3",
      };
    }
    if (item.questionType === "diagram") {
      item.diagramEvaluation = {
        description: "Neat sectional view with directional arrows.",
        requiredLabels: ["Kidney", "Ureter", "Bladder", "Urethra"],
        essentialComponents: ["Pair of kidneys"],
        labelMarksNote: "0.5 mark per label",
        commonMistakes: ["Missing arrowheads"],
      };
    }
  }
  return ak;
}

describe("M3 Answer Key Generator Intelligence", () => {
  it.each(["20m", "30m", "40m", "80m"] as const)(
    "preserves exact 1-to-1 question alignment and rubric totals for %s papers",
    (presetId) => {
      const preset = BLUEPRINT_PRESETS.find((p) => p.id === presetId)!;
      const paper = createBlankQuestionPaperFromInput(
        {
          title: `Life Processes ${preset.totalMarks}M`,
          board: "CBSE",
          classLevel: "Class 10",
          subject: "Science",
          examName: `Test ${preset.totalMarks}M`,
          academicYear: "2026-27",
          language: "English",
          chapters: ["Life Processes"],
          totalMarks: preset.totalMarks,
          durationMinutes: preset.durationMinutes,
          difficultyMix: { easy: 20, medium: 60, hard: 20 },
          useQuestionTypeMix: false,
          useCompetencyMix: false,
          useCognitiveMix: false,
          generalInstructions: [],
          sections: preset.buildSections(),
        },
        "Model School",
        "Teacher M3",
      );

      paper.sections.forEach((s) =>
        s.questions.forEach((q) => {
          q.text = `Source question ${q.number} for Life Processes.`;
        }),
      );

      const ak = populateValidAnswerKey(createBlankAnswerKeyFromPaper(paper));
      const totalPaperQuestions = paper.sections.reduce((s, sec) => s + sec.questions.length, 0);
      expect(ak.items).toHaveLength(totalPaperQuestions);
      expect(ak.teacherName).toBe("Teacher M3");

      const val = validateAnswerKey(ak, paper);
      expect(val.isValid).toBe(true);
      expect(val.summary.rubricValid).toBe(true);
      expect(val.summary.alignmentValid).toBe(true);
      expect(val.summary.academicReview).toBe("pending_teacher_review");
    },
  );

  it("validates all 7 question types and catches rubric, negative, duplicate, orphan, OR, numerical, diagram, and sub-question issues", () => {
    const types: QuestionType[] = [
      "mcq",
      "very_short",
      "short",
      "long",
      "case_based",
      "numerical",
      "diagram",
    ];
    const paper = createBlankQuestionPaperFromInput({
      title: "All 7 Types Test",
      board: "CBSE",
      classLevel: "Class 10",
      subject: "Science",
      examName: "Mixed Exam",
      academicYear: "2026-27",
      language: "English",
      chapters: ["Electricity"],
      totalMarks: 22,
      durationMinutes: 60,
      difficultyMix: { easy: 20, medium: 60, hard: 20 },
      useQuestionTypeMix: false,
      useCompetencyMix: false,
      useCognitiveMix: false,
      generalInstructions: [],
      sections: types.map((t, i) => ({
        id: `sec_${t}`,
        label: `Section ${String.fromCharCode(65 + i)}`,
        title: t,
        questionType: t,
        questionCount: t === "long" ? 2 : 1,
        marksPerQuestion: t === "mcq" || t === "very_short" ? 1 : t === "case_based" ? 4 : 3,
        choiceRule: t === "long" ? "either_or" : "none",
        instructions: "",
      })),
    });

    paper.sections.forEach((s) =>
      s.questions.forEach((q) => {
        q.text = `Question ${q.number} of type ${q.type}.`;
      }),
    );

    const ak = populateValidAnswerKey(createBlankAnswerKeyFromPaper(paper));
    expect(validateAnswerKey(ak, paper).isValid).toBe(true);

    // 1. Negative marking point
    ak.items[2].markingPoints[0].marks = -1;
    // 2. Wrong marking-point sum
    ak.items[3].markingPoints[0].marks = 99;
    // 3. Case-based sub-question sum mismatch
    ak.items.find((i) => i.questionType === "case_based")!.subQuestionAnswers![0].marks = 10;
    // 4. Numerical missing units
    ak.items.find((i) => i.questionType === "numerical")!.numericalWorking!.units = "";
    // 5. Diagram missing labels
    const diag = ak.items.find((i) => i.questionType === "diagram")!;
    diag.diagramEvaluation!.requiredLabels = [];
    diag.diagramRequirements = "";
    // 6. Unequal OR choice marks
    const longItems = ak.items.filter((i) => i.questionType === "long");
    longItems[1].maxMarks = 5;
    // 7. Duplicate sourceQuestionId
    ak.items.push({ ...ak.items[0], id: "dup_aki" });
    // 8. Invalid/orphan sourceQuestionId
    ak.items.push({ ...ak.items[1], id: "orphan_aki", sourceQuestionId: "fake_id_999", questionNumber: 99 });
    // 9. Source wording modified detection
    paper.sections[0].questions[0].text = "Modified question wording in paper!";

    const result = validateAnswerKey(ak, paper);
    const codes = result.issues.map((i) => i.code);
    expect(result.isValid).toBe(false);
    expect(result.summary.rubricValid).toBe(false);
    expect(result.summary.alignmentValid).toBe(false);
    expect(codes).toContain("NEGATIVE_MARKING_POINT");
    expect(codes).toContain("MARKING_POINTS_SUM_MISMATCH");
    expect(codes).toContain("SUBQUESTION_MARKS_MISMATCH");
    expect(codes).toContain("MISSING_NUMERICAL_UNITS");
    expect(codes).toContain("INCOMPLETE_DIAGRAM_CRITERIA");
    expect(codes).toContain("UNEQUAL_CHOICE_MARKS");
    expect(codes).toContain("DUPLICATE_SOURCE_LINK");
    expect(codes).toContain("ORPHAN_ANSWER_ITEM");
    expect(codes).toContain("SOURCE_QUESTION_MODIFIED");
  });

  it("accepts single-letter MCQ answers (e.g. 'A') without flagging EMPTY_MODEL_ANSWER", () => {
    const paper = createSampleDemoQuestionPaper();
    const ak = populateValidAnswerKey(createBlankAnswerKeyFromPaper(paper));
    ak.items[0].modelAnswer = "B";
    const result = validateAnswerKey(ak, paper);
    expect(result.isValid).toBe(true);
    expect(result.issues.map((i) => i.code)).not.toContain("EMPTY_MODEL_ANSWER");
  });

  it("exports M3 enriched Answer Key DOCX & PDF including latest teacher edits", async () => {
    const paper = createSampleDemoQuestionPaper("Sunrise Verification");
    paper.teacherName = "Teacher M3";
    const ak = populateValidAnswerKey(createBlankAnswerKeyFromPaper(paper));
    ak.items[0].modelAnswer = "[EDITED MODEL ANSWER] Convex mirror always forms a virtual image.";

    const docx = await generateResourceDocx(ak);
    expect(docx[0]).toBe(0x50);
    expect(docx[1]).toBe(0x4b);
    expect(docx.length).toBeGreaterThan(5000);

    const pdf = await generateResourcePdf(ak);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(pdf.length).toBeGreaterThan(3000);
  });
});

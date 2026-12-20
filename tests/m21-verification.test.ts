import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { POST as generateQpPost } from "@/app/api/question-papers/generate/route";
import {
  BLUEPRINT_PRESETS,
  createBlankQuestionPaperFromInput,
} from "@/lib/templates/question-paper-templates";
import {
  computePaperBlueprintReport,
  renumberPaperQuestions,
  validateQuestionPaper,
} from "@/lib/validators/question-paper-validator";

describe("M2.1 verification — correction loop, rounding clarity, and editor revalidation", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it("distinguishes exact match (0%), rounding/tolerance (non-integer target), close, and violated", () => {
    const preset30 = BLUEPRINT_PRESETS.find((p) => p.id === "30m")!;
    const paper = createBlankQuestionPaperFromInput({
      title: "Rounding Audit 30M",
      board: "CBSE",
      classLevel: "Class 10",
      subject: "Science",
      examName: "Unit Test",
      academicYear: "2026-27",
      language: "English",
      chapters: ["Life Processes"],
      totalMarks: 30,
      durationMinutes: 60,
      difficultyMix: { easy: 20, medium: 60, hard: 20 },
      useQuestionTypeMix: false,
      useCompetencyMix: true,
      competencyMix: { knowledge: 20, understanding: 35, application: 25, analysis: 15, case_based: 5 },
      useCognitiveMix: false,
      generalInstructions: [],
      sections: preset30.buildSections(),
    });

    // Make Easy = exactly 6m (20%), Medium = 18m (60%), Hard = 6m (20%)
    paper.sections[0].questions.forEach((q) => {
      q.difficulty = "easy";
      q.text = `Easy question ${q.number}`;
      q.competency = "knowledge";
    }); // 6m
    paper.sections[1].questions.forEach((q) => {
      q.difficulty = "medium";
      q.text = `Medium short ${q.number}`;
      q.competency = "understanding";
    }); // 8m
    paper.sections[2].questions[0].difficulty = "hard"; // 3m
    paper.sections[2].questions[0].text = "Hard app 1";
    paper.sections[2].questions[0].competency = "application";
    paper.sections[2].questions[1].difficulty = "hard"; // 3m
    paper.sections[2].questions[1].text = "Hard app 2";
    paper.sections[2].questions[1].competency = "application";
    paper.sections[3].questions.forEach((q) => {
      q.difficulty = "medium";
      q.text = `Medium long ${q.number}`;
      q.competency = "analysis";
    }); // 10m effective

    const report = computePaperBlueprintReport(paper);
    const easy = report.difficultyBreakdown.find((d) => d.key === "easy")!;
    const medium = report.difficultyBreakdown.find((d) => d.key === "medium")!;
    const hard = report.difficultyBreakdown.find((d) => d.key === "hard")!;
    expect(easy.matchKind).toBe("exact");
    expect(medium.matchKind).toBe("exact");
    expect(hard.matchKind).toBe("exact");

    // 5% of 30m = 1.5m (not an exact integer!) -> 0m actual => matchKind="rounding", isExactIntegerTarget=false
    const caseBased = report.competencyBreakdown.find((c) => c.key === "case_based")!;
    expect(caseBased.targetMarksExact).toBe(1.5);
    expect(caseBased.isExactIntegerTarget).toBe(false);
    expect(caseBased.matchKind).toBe("rounding");

    // Editor manual edit: change difficulty, marks, type, competency, and order -> revalidates live
    paper.sections[0].questions[0].difficulty = "hard";
    paper.sections[0].questions[0].type = "very_short";
    paper.sections[0].questions[0].competency = "case_based";
    paper.sections[0].questions[0].marks = 2; // breaks 30m total!
    const moved = paper.sections[0].questions.splice(0, 1)[0];
    paper.sections[0].questions.push(moved);
    const renumbered = renumberPaperQuestions(paper);
    const afterEditVal = validateQuestionPaper(renumbered);
    const afterEditReport = computePaperBlueprintReport(renumbered);
    expect(afterEditVal.isValid).toBe(false);
    expect(afterEditReport.isBlueprintCompliant).toBe(false);
    expect(afterEditReport.effectiveTotalMarks).toBe(31);
  });

  it("triggers bounded correction when AI violates blueprint, keeps better result, and preserves teacher requirements", async () => {
    process.env.OPENAI_API_KEY = "test-only-key";
    process.env.AI_PROVIDER = "openai";

    const badDraft = {
      generalInstructions: ["Attempt all."],
      sections: [
        {
          label: "Section A",
          title: "MCQs",
          instructions: "",
          questions: [1, 2, 3, 4, 5].map((n) => ({
            number: n,
            text: `Bad draft distinct question item number ${n} on photosynthesis.`,
            type: "mcq",
            marks: 1,
            difficulty: "hard", // violates 20/60/20!
            competency: "knowledge",
            chapter: "Life Processes",
            options: [{ label: "A", text: "1" }, { label: "B", text: "2" }, { label: "C", text: "3" }, { label: "D", text: "4" }],
          })),
        },
      ],
    };

    const correctedDraft = {
      generalInstructions: ["Attempt all."],
      sections: [
        {
          label: "Section A",
          title: "MCQs",
          instructions: "",
          questions: [
            { number: 1, text: "Corrected easy question one on stomata.", difficulty: "easy" },
            { number: 2, text: "Corrected medium question two on xylem.", difficulty: "medium" },
            { number: 3, text: "Corrected medium question three on phloem.", difficulty: "medium" },
            { number: 4, text: "Corrected medium question four on nephron.", difficulty: "medium" },
            { number: 5, text: "Corrected hard question five on alveoli.", difficulty: "hard" },
          ].map((item) => ({
            ...item,
            type: "mcq",
            marks: 1,
            competency: "understanding",
            chapter: "Life Processes",
            options: [{ label: "A", text: "1" }, { label: "B", text: "2" }, { label: "C", text: "3" }, { label: "D", text: "4" }],
          })),
        },
      ],
    };

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(badDraft) } }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify(correctedDraft) } }] }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );

    const res = await generateQpPost(
      new NextRequest("http://localhost/api/question-papers/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Correction Loop Test",
          board: "CBSE",
          classLevel: "Class 10",
          subject: "Science",
          examName: "Quick Check",
          academicYear: "2026-27",
          language: "English",
          chapters: ["Life Processes"],
          totalMarks: 5,
          durationMinutes: 20,
          difficultyMix: { easy: 20, medium: 60, hard: 20 },
          useQuestionTypeMix: false,
          useCompetencyMix: false,
          useCognitiveMix: false,
          generalInstructions: [],
          sections: [
            { id: "s1", label: "Section A", title: "MCQs", questionType: "mcq", questionCount: 5, marksPerQuestion: 1, choiceRule: "none", instructions: "" },
          ],
        }),
      }),
    );

    expect(res.status).toBe(200);
    expect(fetchSpy).toHaveBeenCalledTimes(2); // Initial + 1 bounded correction!
    const body = await res.json();
    expect(body.resource.generationMeta.retried).toBe(true);
    expect(body.resource.difficultyMix).toEqual({ easy: 20, medium: 60, hard: 20 }); // teacher req untouched!
    expect(body.blueprintReport.isBlueprintCompliant).toBe(true);
    expect(body.blueprintReport.difficultyBreakdown.every((d: { matchKind: string }) => d.matchKind === "exact")).toBe(true);
  });
});

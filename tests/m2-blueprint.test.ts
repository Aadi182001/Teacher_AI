import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import {
  BLUEPRINT_PRESETS,
  createBlankQuestionPaperFromInput,
} from "@/lib/templates/question-paper-templates";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import {
  computePaperBlueprintReport,
  getEffectiveAttemptableQuestions,
  validateQuestionPaper,
  validateQuestionPaperBlueprint,
} from "@/lib/validators/question-paper-validator";
import { validateAnswerKey } from "@/lib/validators/answer-key-validator";
import { generateResourceDocx } from "@/lib/export/docx-exporter";
import { generateResourcePdf } from "@/lib/export/pdf-exporter";
import { POST as extractRefPost } from "@/app/api/reference-material/extract/route";

function fillValidQuestions(
  paper: ReturnType<typeof createBlankQuestionPaperFromInput>,
  chapters: string[],
) {
  let idx = 0;
  for (const sec of paper.sections) {
    for (const q of sec.questions) {
      q.text = `Unique verified question number ${q.number} for chapter ${chapters[idx % chapters.length]}.`;
      q.chapter = chapters[idx % chapters.length];
      q.difficulty = "medium";
      q.competency = q.type === "case_based" ? "case_based" : "understanding";
      if (q.type === "mcq") {
        q.options = [
          { label: "A", text: "Alpha" },
          { label: "B", text: "Beta" },
          { label: "C", text: "Gamma" },
          { label: "D", text: "Delta" },
        ];
      }
      idx += 1;
    }
  }
  return paper;
}

describe("M2 Question Paper Maker Intelligence", () => {
  it.each([20, 30, 40, 80])("validates the %i-mark editable blueprint preset end-to-end", async (marks) => {
    const preset = BLUEPRINT_PRESETS.find((p) => p.totalMarks === marks);
    expect(preset).toBeDefined();

    const chapters = ["Life Processes", "Electricity"];
    const input = {
      title: `Preset Verification Paper (${marks} Marks)`,
      board: "CBSE",
      classLevel: "Class 10",
      subject: "Science",
      examName: `Test ${marks}M`,
      academicYear: "2026-27",
      language: "English" as const,
      chapters,
      totalMarks: preset!.totalMarks,
      durationMinutes: preset!.durationMinutes,
      difficultyMix: { easy: 0, medium: 100, hard: 0 },
      useQuestionTypeMix: false,
      useCompetencyMix: false,
      useCognitiveMix: false,
      generalInstructions: [],
      sections: preset!.buildSections(),
    };

    const bpCheck = validateQuestionPaperBlueprint(input);
    expect(bpCheck.isValid).toBe(true);
    expect(bpCheck.summary.computedBlueprintMarks).toBe(marks);

    const paper = fillValidQuestions(
      createBlankQuestionPaperFromInput(input, "Verification School", "Teacher A"),
      chapters,
    );
    const paperCheck = validateQuestionPaper(paper);
    const report = computePaperBlueprintReport(paper);

    expect(paperCheck.isValid).toBe(true);
    expect(report.effectiveTotalMarks).toBe(marks);
    expect(report.isBlueprintCompliant).toBe(true);

    // Export consistency check (DOCX + PDF valid binary buffers)
    const docx = await generateResourceDocx(paper);
    expect(docx[0]).toBe(0x50);
    expect(docx[1]).toBe(0x4b);
    const pdf = await generateResourcePdf(paper);
    expect(pdf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("calculates difficulty distribution on effective attemptable marks (NOT double-counting OR pairs)", () => {
    const preset40 = BLUEPRINT_PRESETS.find((p) => p.id === "40m")!;
    const paper = fillValidQuestions(
      createBlankQuestionPaperFromInput({
        title: "OR Effective Marks Check",
        board: "CBSE",
        classLevel: "Class 10",
        subject: "Science",
        examName: "Periodic Test",
        academicYear: "2026-27",
        language: "English",
        chapters: ["Life Processes"],
        totalMarks: 40,
        durationMinutes: 90,
        difficultyMix: { easy: 20, medium: 60, hard: 20 },
        useQuestionTypeMix: false,
        useCompetencyMix: false,
        useCognitiveMix: false,
        generalInstructions: [],
        sections: preset40.buildSections(),
      }),
      ["Life Processes"],
    );

    // Section A: 8 x 1 = 8 marks -> set ALL easy (20%)
    paper.sections[0].questions.forEach((q) => {
      q.difficulty = "easy";
    });
    // Section E: 4 questions as 2 OR pairs of 5m = 10 effective marks -> set BOTH pairs hard (25% effective, not 20/50!)
    paper.sections[4].questions.forEach((q) => {
      q.difficulty = "hard";
    });

    const attemptable = paper.sections.flatMap((s) => getEffectiveAttemptableQuestions(s));
    expect(attemptable.reduce((s, q) => s + q.marks, 0)).toBe(40);

    const report = computePaperBlueprintReport(paper);
    const easyRow = report.difficultyBreakdown.find((d) => d.key === "easy")!;
    const hardRow = report.difficultyBreakdown.find((d) => d.key === "hard")!;
    const mediumRow = report.difficultyBreakdown.find((d) => d.key === "medium")!;
    expect(easyRow.actualMarks).toBe(8);
    expect(easyRow.actualPct).toBe(20);
    expect(hardRow.actualMarks).toBe(10); // ONLY 2 of 4 OR questions counted!
    expect(mediumRow.actualMarks).toBe(22);
    expect(easyRow.actualMarks + mediumRow.actualMarks + hardRow.actualMarks).toBe(40);
  });

  it("rejects mismatched difficulty inside an internal OR pair and preserves IDs during edit", () => {
    const preset30 = BLUEPRINT_PRESETS.find((p) => p.id === "30m")!;
    const paper = fillValidQuestions(
      createBlankQuestionPaperFromInput({
        title: "Life Processes 30M",
        board: "CBSE",
        classLevel: "Class 10",
        subject: "Science",
        examName: "Unit Test",
        academicYear: "2026-27",
        language: "English",
        chapters: ["Life Processes"],
        totalMarks: 30,
        durationMinutes: 60,
        difficultyMix: { easy: 0, medium: 100, hard: 0 },
        useQuestionTypeMix: false,
        useCompetencyMix: false,
        useCognitiveMix: false,
        generalInstructions: [],
        sections: preset30.buildSections(),
      }),
      ["Life Processes"],
    );

    const originalQ1Id = paper.sections[0].questions[0].id;
    const ak = createBlankAnswerKeyFromPaper(paper);
    expect(ak.items[0].sourceQuestionId).toBe(originalQ1Id);

    // Mutate second alternative of OR pair in Section D to "hard"
    paper.sections[3].questions[1].difficulty = "hard";
    const result = validateQuestionPaper(paper);
    expect(result.isValid).toBe(false);
    expect(result.issues.map((i) => i.code)).toContain("UNEQUAL_CHOICE_DIFFICULTY");

    const report = computePaperBlueprintReport(paper);
    expect(report.isBlueprintCompliant).toBe(false);
    expect(report.requirementChecks.find((c) => c.id === "or_equality")?.status).toBe("fail");

    // Repair and confirm Answer Key link remains intact
    paper.sections[3].questions[1].difficulty = "medium";
    expect(validateQuestionPaper(paper).isValid).toBe(true);
    ak.items.forEach((item) => {
      item.modelAnswer = "Valid answer";
      item.markingPoints = [{ id: `mp_${item.questionNumber}`, point: "Point", marks: item.maxMarks }];
    });
    expect(validateAnswerKey(ak, paper).isValid).toBe(true);
  });

  it("validates question-type %, competency %, chapter coverage, and unsuitable subject types", () => {
    const preset40 = BLUEPRINT_PRESETS.find((p) => p.id === "40m")!;
    const badBp = validateQuestionPaperBlueprint({
      title: "Bad Mixes Paper",
      board: "CBSE",
      classLevel: "Class 10",
      subject: "English",
      examName: "Unit Test",
      academicYear: "2026-27",
      language: "English",
      chapters: ["Prose Ch 1"],
      totalMarks: 40,
      durationMinutes: 90,
      difficultyMix: { easy: 30, medium: 50, hard: 20 },
      useQuestionTypeMix: true,
      questionTypeMix: { mcq: 50, very_short: 0, short: 0, long: 0, case_based: 0, numerical: 0, diagram: 0 }, // sum = 50
      useCompetencyMix: true,
      competencyMix: { knowledge: 40, understanding: 40, application: 0, analysis: 0, case_based: 0 }, // sum = 80
      useCognitiveMix: false,
      generalInstructions: [],
      sections: [
        ...preset40.buildSections(),
        { id: "num", label: "Section F", title: "Num", questionType: "numerical", questionCount: 1, marksPerQuestion: 2, choiceRule: "none", instructions: "" },
      ],
    });

    const codes = badBp.issues.map((i) => i.code);
    expect(badBp.isValid).toBe(false);
    expect(codes).toContain("QUESTION_TYPE_MIX_SUM");
    expect(codes).toContain("COMPETENCY_MIX_SUM");
    expect(codes).toContain("UNSUITABLE_QUESTION_TYPE"); // numerical in English + diagram in English

    // Missing chapter + out-of-scope chapter detection
    const paper = fillValidQuestions(
      createBlankQuestionPaperFromInput({
        title: "Chapter Drift Regression",
        board: "CBSE",
        classLevel: "Class 10",
        subject: "Science",
        examName: "Test",
        academicYear: "2026-27",
        language: "English",
        chapters: ["Life Processes", "Electricity"],
        totalMarks: 40,
        durationMinutes: 90,
        difficultyMix: { easy: 0, medium: 100, hard: 0 },
        useQuestionTypeMix: false,
        useCompetencyMix: false,
        useCognitiveMix: false,
        generalInstructions: [],
        sections: preset40.buildSections(),
      }),
      ["Life Processes"], // never covers Electricity!
    );
    paper.sections[0].questions[0].chapter = "Heredity"; // out of scope!

    const report = computePaperBlueprintReport(paper);
    expect(report.chapterCoverage.missingChapters).toContain("Electricity");
    expect(report.chapterCoverage.outOfScopeChapters).toContain("Heredity");
  });

  it("extracts text from .txt reference uploads and rejects unsupported formats", async () => {
    const fd = new FormData();
    fd.append(
      "file",
      new File(["Photosynthesis converts CO2 and water into glucose."], "notes.txt", {
        type: "text/plain",
      }),
    );
    const res = await extractRefPost(
      new NextRequest("http://localhost/api/reference-material/extract", {
        method: "POST",
        body: fd,
      }),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.file.fileType).toBe("txt");
    expect(body.extractedText).toContain("Photosynthesis");

    const badFd = new FormData();
    badFd.append("file", new File(["abc"], "script.exe", { type: "application/octet-stream" }));
    const badRes = await extractRefPost(
      new NextRequest("http://localhost/api/reference-material/extract", {
        method: "POST",
        body: badFd,
      }),
    );
    expect(badRes.status).toBe(400);
    expect((await badRes.json()).error.code).toBe("VALIDATION_ERROR");
  });
});

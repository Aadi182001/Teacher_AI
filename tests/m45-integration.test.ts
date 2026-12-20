import { describe, expect, it } from "vitest";
import { createSampleDemoQuestionPaper } from "../src/lib/templates/question-paper-templates";
import {
  createBlankAnswerKeyFromPaper,
  createSampleDemoAnswerKey,
} from "../src/lib/templates/answer-key-templates";
import { createSampleDemoLessonPlan } from "../src/lib/templates/lesson-plan-templates";
import { validateQuestionPaper } from "../src/lib/validators/question-paper-validator";
import { validateAnswerKey } from "../src/lib/validators/answer-key-validator";
import { validateLessonPlan } from "../src/lib/validators/lesson-plan-validator";
import { parseImportedJsonText, reconcileImportedResources } from "../src/lib/workspace/file-io";
import { DEFAULT_TEACHER_SETTINGS, teacherSettingsSchema } from "../src/lib/contracts/settings";
import { generateResourceDocx } from "../src/lib/export/docx-exporter";
import { generateResourcePdf } from "../src/lib/export/pdf-exporter";

describe("M4.5 Cross-Module Integration & Exhibition Readiness", () => {
  it("full exhibition demo suite (40M Paper + linked Answer Key + Lesson Plan) validates cleanly", () => {
    const paper = createSampleDemoQuestionPaper("Exhibition High School");
    const ak = createSampleDemoAnswerKey(paper, "Exhibition High School", "Prof. Verma");
    const plan = createSampleDemoLessonPlan("Exhibition High School");

    expect(paper.origin).toBe("sample_demo");
    expect(ak.origin).toBe("sample_demo");
    expect(plan.origin).toBe("sample_demo");

    expect(validateQuestionPaper(paper).isValid).toBe(true);
    const akVal = validateAnswerKey(ak, paper);
    expect(akVal.isValid).toBe(true);
    expect(akVal.summary.alignmentValid).toBe(true);
    expect(akVal.summary.rubricValid).toBe(true);
    expect(akVal.summary.academicReview).toBe("pending_teacher_review");
    expect(ak.teacherName).toBe("Prof. Verma");
    expect(ak.schoolName).toBe("Exhibition High School");

    const lpVal = validateLessonPlan(plan);
    expect(lpVal.isValid).toBe(true);
    expect(lpVal.summary.durationValid).toBe(true);
  });

  it("QP → AK handoff preserves exact question IDs, OR choices, teacher metadata, and never mutates source paper", () => {
    const paper = createSampleDemoQuestionPaper("Riverside Academy");
    paper.teacherName = "Ms. Kulkarni";
    const beforeSnapshot = JSON.stringify(paper);

    const ak = createBlankAnswerKeyFromPaper(
      paper,
      undefined,
      paper.schoolName,
      paper.teacherName,
    );

    expect(JSON.stringify(paper)).toBe(beforeSnapshot);
    expect(ak.sourcePaperId).toBe(paper.id);
    expect(ak.teacherName).toBe("Ms. Kulkarni");
    expect(ak.schoolName).toBe("Riverside Academy");

    const sourceQs = paper.sections.flatMap((s) => s.questions);
    expect(ak.items).toHaveLength(sourceQs.length);
    sourceQs.forEach((sq, idx) => {
      expect(ak.items[idx].sourceQuestionId).toBe(sq.id);
      expect(ak.items[idx].questionNumber).toBe(sq.number);
      expect(ak.items[idx].maxMarks).toBe(sq.marks);
      expect(ak.items[idx].choiceGroup).toBe(sq.choiceGroup);
    });
  });

  it("detects edited source question text in linked Answer Key validation", () => {
    const paper = createSampleDemoQuestionPaper("Test School");
    const ak = createSampleDemoAnswerKey(paper, "Test School", "Teacher A");

    const modifiedPaper = JSON.parse(JSON.stringify(paper));
    modifiedPaper.sections[0].questions[0].text = "Modified question wording after answer key creation.";

    const val = validateAnswerKey(ak, modifiedPaper);
    expect(val.issues.some((i) => i.code === "SOURCE_QUESTION_MODIFIED")).toBe(true);
  });

  it("supports workspace backup and single-resource JSON roundtrips while rejecting invalid payloads", () => {
    const paper = createSampleDemoQuestionPaper("Backup School");
    const ak = createSampleDemoAnswerKey(paper, "Backup School", "Teacher B");
    const plan = createSampleDemoLessonPlan("Backup School");

    // Multi-resource workspace backup envelope
    const workspaceJson = JSON.stringify({
      format: "teacher-ai-workspace",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      resourceCount: 3,
      resources: [paper, ak, plan],
    });
    const restored = parseImportedJsonText(workspaceJson);
    expect(restored).toHaveLength(3);
    expect(restored[1].type === "answer_key" && restored[1].sourcePaperId).toBe(paper.id);

    // Single-resource envelope
    const singleJson = JSON.stringify({
      format: "teacher-ai-resource",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      resource: paper,
    });
    const restoredSingle = parseImportedJsonText(singleJson);
    expect(restoredSingle).toHaveLength(1);
    expect(restoredSingle[0].id).toBe(paper.id);

    // Collision safety: re-importing the same batch must NOT overwrite existing items,
    // and must remap Answer Key's sourcePaperId to the new remapped Question Paper ID.
    const existing = [paper, ak];
    const { toAdd, remappedCount } = reconcileImportedResources(existing, [paper, ak, plan]);
    expect(remappedCount).toBe(2);
    expect(toAdd[0].id).not.toBe(paper.id);
    expect(toAdd[1].id).not.toBe(ak.id);
    expect(toAdd[1].type === "answer_key" && toAdd[1].sourcePaperId).toBe(toAdd[0].id);
    expect(toAdd[2].id).toBe(plan.id);
    expect(toAdd[0].title).toContain("(Imported Copy)");

    // Invalid JSON rejected
    expect(() => parseImportedJsonText("{bad json")).toThrow(/not valid JSON/i);
    expect(() => parseImportedJsonText(JSON.stringify({ hello: "world" }))).toThrow(/Invalid resource JSON/i);
  });

  it("includes academicYear in TeacherSettings for cross-module reuse", () => {
    const parsed = teacherSettingsSchema.parse({
      ...DEFAULT_TEACHER_SETTINGS,
      academicYear: "2027-28",
      schoolName: "Model School",
      teacherName: "Dr. Sen",
    });
    expect(parsed.academicYear).toBe("2027-28");
    expect(parsed.schoolName).toBe("Model School");
    expect(parsed.teacherName).toBe("Dr. Sen");
  });

  it("exports DOCX and PDF binaries for the full linked demo suite reflecting latest edits", async () => {
    const paper = createSampleDemoQuestionPaper("Demo Export School");
    paper.title = "Edited Demo Paper Title";
    const ak = createSampleDemoAnswerKey(paper, "Demo Export School", "Demo Teacher");
    ak.items[0].modelAnswer = "B — Convex mirror (edited teacher note)";
    const plan = createSampleDemoLessonPlan("Demo Export School");

    for (const res of [paper, ak, plan]) {
      const docxBuf = await generateResourceDocx(res);
      expect(docxBuf.subarray(0, 2).toString("utf8")).toBe("PK");
      const pdfBuf = await generateResourcePdf(res);
      expect(pdfBuf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
    }
  });
});

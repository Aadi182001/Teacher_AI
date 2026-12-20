import { describe, expect, it } from "vitest";
import { createSampleDemoQuestionPaper } from "@/lib/templates/question-paper-templates";
import { createBlankAnswerKeyFromPaper } from "@/lib/templates/answer-key-templates";
import { createSampleDemoLessonPlan } from "@/lib/templates/lesson-plan-templates";
import { generateResourceDocx } from "@/lib/export/docx-exporter";
import { generateResourcePdf } from "@/lib/export/pdf-exporter";
import { buildExportFilename } from "@/lib/export/filename";

function buildSampleAnswerKey() {
  const paper = createSampleDemoQuestionPaper("Sunrise Public School");
  const ak = createBlankAnswerKeyFromPaper(paper, "Sample Answer Key — Physics");
  ak.items.forEach((item) => {
    item.modelAnswer = `Sample answer for Q${item.questionNumber} with symbols Ω, ×, −, ².`;
    item.markingPoints = [
      { id: `mp-${item.questionNumber}`, point: "Correct core concept & unit", marks: item.maxMarks },
    ];
  });
  return ak;
}

describe("DOCX and PDF document exporters", () => {
  it("generates real DOCX buffers (PK ZIP header) for all three modules", async () => {
    const paper = createSampleDemoQuestionPaper("Sunrise Public School");
    const ak = buildSampleAnswerKey();
    const plan = createSampleDemoLessonPlan("Sunrise Public School");

    for (const resource of [paper, ak, plan]) {
      const buf = await generateResourceDocx(resource);
      expect(buf.length).toBeGreaterThan(2000);
      expect(buf[0]).toBe(0x50); // 'P'
      expect(buf[1]).toBe(0x4b); // 'K'
    }
  });

  it("generates real PDF buffers (%PDF- header) for all three modules including Unicode math symbols", async () => {
    const paper = createSampleDemoQuestionPaper("Sunrise Public School");
    const ak = buildSampleAnswerKey();
    const plan = createSampleDemoLessonPlan("Sunrise Public School");

    for (const resource of [paper, ak, plan]) {
      const buf = await generateResourcePdf(resource);
      expect(buf.length).toBeGreaterThan(1000);
      expect(buf.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    }
  });

  it("sanitizes exported filenames cleanly", () => {
    const paper = createSampleDemoQuestionPaper();
    expect(buildExportFilename(paper, "docx")).toMatch(/\.docx$/);
    expect(buildExportFilename(paper, "pdf")).not.toMatch(/[^a-z0-9.-]/);
  });
});

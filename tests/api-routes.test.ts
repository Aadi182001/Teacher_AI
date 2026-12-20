import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import { GET as healthGet } from "@/app/api/health/route";
import { POST as generateQpPost } from "@/app/api/question-papers/generate/route";
import { POST as exportDocxPost } from "@/app/api/export/docx/route";
import { POST as exportPdfPost } from "@/app/api/export/pdf/route";
import { createSampleDemoQuestionPaper } from "@/lib/templates/question-paper-templates";

describe("API routes contract & error handling", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it("GET /api/health returns status without exposing secret values", async () => {
    process.env.GEMINI_API_KEY = "super-secret-value-never-leak";
    const res = await healthGet();
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.ok).toBe(true);
    expect(body.ai.configured).toBe(true);
    expect(JSON.stringify(body)).not.toContain("super-secret-value-never-leak");
  });

  it("POST /api/question-papers/generate returns 400 on invalid input", async () => {
    const req = new NextRequest("http://localhost/api/question-papers/generate", {
      method: "POST",
      body: JSON.stringify({ title: "x" }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await generateQpPost(req);
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error.code).toBe("VALIDATION_ERROR");
  });

  it("POST /api/question-papers/generate returns 503 AI_NOT_CONFIGURED when no key is set", async () => {
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.ANTHROPIC_API_KEY;
    process.env.AI_PROVIDER = "auto";

    const req = new NextRequest("http://localhost/api/question-papers/generate", {
      method: "POST",
      body: JSON.stringify({
        title: "Periodic Test II",
        board: "CBSE",
        classLevel: "Class 10",
        subject: "Science",
        examName: "Periodic Test II",
        academicYear: "2026-27",
        language: "English",
        chapters: ["Electricity"],
        totalMarks: 10,
        durationMinutes: 30,
        difficultyMix: { easy: 30, medium: 50, hard: 20 },
        useCognitiveMix: false,
        generalInstructions: [],
        sections: [
          {
            id: "s1",
            label: "Section A",
            title: "MCQs",
            questionType: "mcq",
            questionCount: 10,
            marksPerQuestion: 1,
            choiceRule: "none",
            instructions: "",
          },
        ],
      }),
      headers: { "Content-Type": "application/json" },
    });
    const res = await generateQpPost(req);
    expect(res.status).toBe(503);
    const body = await res.json();
    expect(body.error.code).toBe("AI_NOT_CONFIGURED");
  });

  it("POST /api/export/docx and /api/export/pdf return real downloadable binaries", async () => {
    const sample = createSampleDemoQuestionPaper();

    const docxReq = new NextRequest("http://localhost/api/export/docx", {
      method: "POST",
      body: JSON.stringify({ resource: sample }),
      headers: { "Content-Type": "application/json" },
    });
    const docxRes = await exportDocxPost(docxReq);
    expect(docxRes.status).toBe(200);
    expect(docxRes.headers.get("content-type")).toContain("wordprocessingml");
    const docxBytes = new Uint8Array(await docxRes.arrayBuffer());
    expect(docxBytes[0]).toBe(0x50);

    const pdfReq = new NextRequest("http://localhost/api/export/pdf", {
      method: "POST",
      body: JSON.stringify({ resource: sample }),
      headers: { "Content-Type": "application/json" },
    });
    const pdfRes = await exportPdfPost(pdfReq);
    expect(pdfRes.status).toBe(200);
    expect(pdfRes.headers.get("content-type")).toBe("application/pdf");
    const pdfBytes = new Uint8Array(await pdfRes.arrayBuffer());
    expect(Buffer.from(pdfBytes.subarray(0, 5)).toString("ascii")).toBe("%PDF-");
  });
});

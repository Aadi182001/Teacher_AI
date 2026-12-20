import { afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  buildDeterministicAllocationPlan,
  comparePaperToAllocationPlan,
} from "@/lib/blueprint/allocation-engine";
import { BLUEPRINT_PRESETS, createBlankQuestionPaperFromInput } from "@/lib/templates/question-paper-templates";
import { computePaperBlueprintReport, validateQuestionPaper } from "@/lib/validators/question-paper-validator";
import { POST as generateQpPost } from "@/app/api/question-papers/generate/route";
import { QuestionPaperInput } from "@/lib/contracts/question-paper";

function makeInput(presetId: "20m" | "30m" | "40m" | "80m", overrides: Partial<QuestionPaperInput> = {}): QuestionPaperInput {
  const preset = BLUEPRINT_PRESETS.find((p) => p.id === presetId)!;
  return {
    title: `Allocation Test ${preset.totalMarks}M`,
    board: "CBSE",
    classLevel: "Class 10",
    subject: "Science",
    examName: `Exam ${preset.totalMarks}M`,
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
    ...overrides,
  };
}

describe("M2.2 Deterministic Blueprint Allocation Engine", () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it.each(["20m", "30m", "40m", "80m"] as const)(
    "produces exact 20/60/20 difficulty allocation for the %s preset",
    (presetId) => {
      const plan = buildDeterministicAllocationPlan(makeInput(presetId));
      expect(plan.feasible).toBe(true);
      expect(plan.isDifficultyExact).toBe(true);
      expect(plan.difficultyAllocation.every((d) => d.exact)).toBe(true);

      const easy = plan.difficultyAllocation.find((d) => d.key === "easy")!;
      const medium = plan.difficultyAllocation.find((d) => d.key === "medium")!;
      const hard = plan.difficultyAllocation.find((d) => d.key === "hard")!;
      expect(easy.allocatedMarks).toBe((plan.effectiveTotalMarks * 20) / 100);
      expect(medium.allocatedMarks).toBe((plan.effectiveTotalMarks * 60) / 100);
      expect(hard.allocatedMarks).toBe((plan.effectiveTotalMarks * 20) / 100);
    },
  );

  it("solves the M2.1 40-mark Life Processes regression (8m Easy / 24m Medium / 8m Hard exact!)", () => {
    const plan = buildDeterministicAllocationPlan(makeInput("40m"));
    expect(plan.difficultyAllocation.find((d) => d.key === "easy")?.allocatedMarks).toBe(8);
    expect(plan.difficultyAllocation.find((d) => d.key === "medium")?.allocatedMarks).toBe(24);
    expect(plan.difficultyAllocation.find((d) => d.key === "hard")?.allocatedMarks).toBe(8);

    // Every internal OR pair mirrors identical marks, difficulty, competency, and chapter
    const byGroup = new Map<string, typeof plan.slots>();
    for (const s of plan.slots) {
      if (s.choiceGroup) {
        const list = byGroup.get(s.choiceGroup) ?? [];
        list.push(s);
        byGroup.set(s.choiceGroup, list);
      }
    }
    expect(byGroup.size).toBe(3); // Section D-OR-1, Section E-OR-1, Section E-OR-2
    for (const pair of byGroup.values()) {
      expect(pair).toHaveLength(2);
      expect(pair[0].marks).toBe(pair[1].marks);
      expect(pair[0].difficulty).toBe(pair[1].difficulty);
      expect(pair[0].competency).toBe(pair[1].competency);
      expect(pair[0].chapter).toBe(pair[1].chapter);
    }
  });

  it("handles non-divisible percentage targets honestly with rounding explanations", () => {
    const plan = buildDeterministicAllocationPlan(
      makeInput("20m", {
        difficultyMix: { easy: 33, medium: 33, hard: 34 },
      }),
    );
    expect(plan.feasible).toBe(true);
    expect(plan.isDifficultyExact).toBe(false);
    expect(plan.difficultyAllocation.every((d) => !d.isIntegerTarget)).toBe(true);
    expect(plan.explanations.length).toBeGreaterThan(0);
    // Teacher percentages are never silently altered
    expect(plan.difficultyAllocation.map((d) => d.requestedPct)).toEqual([33, 33, 34]);
    const totalAllocated = plan.difficultyAllocation.reduce((s, d) => s + d.allocatedMarks, 0);
    expect(totalAllocated).toBe(20);
  });

  it("constrains Attempt K of N sections homogeneously so every student attempt route matches", () => {
    const plan = buildDeterministicAllocationPlan(
      makeInput("20m", {
        totalMarks: 20,
        sections: [
          {
            id: "kofn",
            label: "Section A",
            title: "Attempt 4 of 6",
            questionType: "short",
            questionCount: 6,
            attemptCount: 4,
            marksPerQuestion: 5,
            choiceRule: "attempt_k_of_n",
            instructions: "Attempt any 4.",
          },
        ],
        difficultyMix: { easy: 0, medium: 100, hard: 0 },
      }),
    );
    expect(plan.feasible).toBe(true);
    expect(plan.effectiveTotalMarks).toBe(20);
    expect(plan.slots).toHaveLength(6);
    expect(new Set(plan.slots.map((s) => s.difficulty)).size).toBe(1);
    expect(new Set(plan.slots.map((s) => s.competency)).size).toBe(1);
    expect(plan.attemptRouteGuarantee).toContain("Attempt-K-of-N");
  });

  it("detects incompatible constraints and unsuitable question types BEFORE calling AI", () => {
    const conflictPlan = buildDeterministicAllocationPlan(
      makeInput("20m", {
        subject: "English",
        useQuestionTypeMix: true,
        questionTypeMix: {
          mcq: 20,
          very_short: 0,
          short: 0,
          long: 0,
          case_based: 80, // no case_based section exists!
          numerical: 0,
          diagram: 0,
        },
        sections: [
          {
            id: "s1",
            label: "Section A",
            title: "Numerical in English",
            questionType: "numerical",
            questionCount: 10,
            marksPerQuestion: 2,
            choiceRule: "none",
            instructions: "",
          },
        ],
      }),
    );
    expect(conflictPlan.feasible).toBe(false);
    expect(conflictPlan.conflicts.length).toBeGreaterThanOrEqual(2);
  });

  it("detects AI deviation from fixed slot plan, locks metadata, and separates all 4 status layers", async () => {
    process.env.OPENAI_API_KEY = "test-only-key";
    process.env.AI_PROVIDER = "openai";

    const input = makeInput("20m");
    const plan = buildDeterministicAllocationPlan(input);

    // Mock AI tries to silently alter Q1 difficulty and Q2 marks
    const aiSections = input.sections.map((sec) => ({
      label: sec.label,
      title: sec.title,
      instructions: sec.instructions,
      questions: plan.slots
        .filter((s) => s.sectionId === sec.id)
        .map((s) => ({
          number: s.number,
          slotId: s.slotId,
          text: `Distinct science question number ${s.number} about Life Processes subtopic ${s.number}.`,
          type: s.type,
          marks: s.number === 2 ? 9 : s.marks, // DRIFT!
          difficulty: s.number === 1 ? (s.difficulty === "easy" ? "hard" : "easy") : s.difficulty, // DRIFT!
          cognitiveSkill: s.cognitiveSkill,
          competency: s.competency,
          chapter: s.chapter,
          choiceGroup: s.choiceGroup,
          options:
            s.type === "mcq"
              ? [{ label: "A", text: "1" }, { label: "B", text: "2" }, { label: "C", text: "3" }, { label: "D", text: "4" }]
              : undefined,
        })),
    }));

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: JSON.stringify({ generalInstructions: ["All compulsory."], sections: aiSections }) } }],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    const res = await generateQpPost(
      new NextRequest("http://localhost/api/question-papers/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input),
      }),
    );

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.statusLayers.structural.passed).toBe(true);
    expect(body.statusLayers.allocation.passed).toBe(false); // AI drift caught transparently!
    expect(body.statusLayers.allocation.deviationCount).toBe(2);
    expect(body.statusLayers.blueprint.passed).toBe(true); // Locked metadata still meets exact 20/60/20!
    expect(body.statusLayers.academicReview.status).toBe("pending_teacher_review");

    // Verify manual edit after generation updates compliance live
    const paper = body.resource;
    paper.sections[0].questions[0].marks = 5;
    expect(validateQuestionPaper(paper).isValid).toBe(false);
    expect(computePaperBlueprintReport(paper).isBlueprintCompliant).toBe(false);
  });

  it("populates manual blank papers directly from the deterministic allocation plan", () => {
    const input = makeInput("40m");
    const plan = buildDeterministicAllocationPlan(input);
    const blank = createBlankQuestionPaperFromInput(input, "School", "Teacher");
    const deviations = comparePaperToAllocationPlan(blank, plan);
    expect(deviations).toHaveLength(0);
    expect(blank.allocationExact).toBe(true);
  });
});

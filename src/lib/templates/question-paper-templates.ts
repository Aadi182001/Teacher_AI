import {
  BlueprintSection,
  QuestionItem,
  QuestionPaperDocument,
  QuestionPaperInput,
  computeBlueprintSectionMarks,
} from "../contracts/question-paper";
import { createId } from "../utils/id";
import { buildDeterministicAllocationPlan } from "../blueprint/allocation-engine";

export function defaultBlueprintSections(): BlueprintSection[] {
  return [
    {
      id: createId("sec"),
      label: "Section A",
      title: "Objective Type Questions (MCQs)",
      questionType: "mcq",
      questionCount: 10,
      marksPerQuestion: 1,
      choiceRule: "none",
      instructions: "Choose the single most appropriate option.",
    },
    {
      id: createId("sec"),
      label: "Section B",
      title: "Short Answer Questions",
      questionType: "short",
      questionCount: 5,
      marksPerQuestion: 2,
      choiceRule: "none",
      instructions: "Answer each question concisely in 30–50 words.",
    },
    {
      id: createId("sec"),
      label: "Section C",
      title: "Long Answer Questions",
      questionType: "long",
      questionCount: 4,
      marksPerQuestion: 5,
      choiceRule: "none",
      instructions: "Explain clearly with examples, formulae, or labeled descriptions where applicable.",
    },
  ];
}

export interface BlueprintPreset {
  id: "20m" | "30m" | "40m" | "80m";
  label: string;
  totalMarks: number;
  durationMinutes: number;
  note: string;
  buildSections: () => BlueprintSection[];
}

/**
 * Editable starter blueprints — NOT claimed as official board patterns.
 * Teachers can customize every count, mark, type, and choice rule freely.
 */
export const BLUEPRINT_PRESETS: BlueprintPreset[] = [
  {
    id: "20m",
    label: "20 Marks · Quick Quiz",
    totalMarks: 20,
    durationMinutes: 45,
    note: "Editable starter layout (not an official board pattern).",
    buildSections: () => [
      { id: createId("sec"), label: "Section A", title: "MCQs", questionType: "mcq", questionCount: 5, marksPerQuestion: 1, choiceRule: "none", instructions: "Select the single most appropriate option." },
      { id: createId("sec"), label: "Section B", title: "Very Short Answer", questionType: "very_short", questionCount: 3, marksPerQuestion: 2, choiceRule: "none", instructions: "Answer briefly in 1–2 sentences." },
      { id: createId("sec"), label: "Section C", title: "Short Answer", questionType: "short", questionCount: 3, marksPerQuestion: 3, choiceRule: "none", instructions: "Answer concisely in 40–60 words." },
    ],
  },
  {
    id: "30m",
    label: "30 Marks · Unit Test",
    totalMarks: 30,
    durationMinutes: 60,
    note: "Editable starter layout with an internal OR pair.",
    buildSections: () => [
      { id: createId("sec"), label: "Section A", title: "MCQs", questionType: "mcq", questionCount: 6, marksPerQuestion: 1, choiceRule: "none", instructions: "Select the single most appropriate option." },
      { id: createId("sec"), label: "Section B", title: "Short Answer", questionType: "short", questionCount: 4, marksPerQuestion: 2, choiceRule: "none", instructions: "Answer in 30–50 words." },
      { id: createId("sec"), label: "Section C", title: "Application Questions", questionType: "short", questionCount: 2, marksPerQuestion: 3, choiceRule: "none", instructions: "Answer with scientific reasoning." },
      { id: createId("sec"), label: "Section D", title: "Long Answer (OR Pair)", questionType: "long", questionCount: 4, marksPerQuestion: 5, choiceRule: "either_or", instructions: "Attempt one question from each internal OR pair." },
    ],
  },
  {
    id: "40m",
    label: "40 Marks · Periodic Test",
    totalMarks: 40,
    durationMinutes: 90,
    note: "Editable starter layout with diagram & long-answer choices.",
    buildSections: () => [
      { id: createId("sec"), label: "Section A", title: "Multiple Choice Questions", questionType: "mcq", questionCount: 8, marksPerQuestion: 1, choiceRule: "none", instructions: "Select the single most appropriate option." },
      { id: createId("sec"), label: "Section B", title: "Short Answer Questions", questionType: "short", questionCount: 6, marksPerQuestion: 2, choiceRule: "none", instructions: "Answer concisely in 30–50 words." },
      { id: createId("sec"), label: "Section C", title: "Application & Reasoning", questionType: "short", questionCount: 2, marksPerQuestion: 3, choiceRule: "none", instructions: "Answer in 50–80 words with reasoning." },
      { id: createId("sec"), label: "Section D", title: "Diagram-Based Question", questionType: "diagram", questionCount: 2, marksPerQuestion: 4, choiceRule: "either_or", instructions: "Attempt either question from the internal OR pair." },
      { id: createId("sec"), label: "Section E", title: "Long Answer Questions", questionType: "long", questionCount: 4, marksPerQuestion: 5, choiceRule: "either_or", instructions: "Attempt one question from each internal OR pair." },
    ],
  },
  {
    id: "80m",
    label: "80 Marks · Full Term",
    totalMarks: 80,
    durationMinutes: 180,
    note: "Editable starter layout including case-based & internal choices.",
    buildSections: () => [
      { id: createId("sec"), label: "Section A", title: "MCQs", questionType: "mcq", questionCount: 16, marksPerQuestion: 1, choiceRule: "none", instructions: "Choose the single best option." },
      { id: createId("sec"), label: "Section B", title: "Very Short Answer", questionType: "very_short", questionCount: 6, marksPerQuestion: 2, choiceRule: "none", instructions: "Answer briefly in 30–50 words." },
      { id: createId("sec"), label: "Section C", title: "Short Answer", questionType: "short", questionCount: 7, marksPerQuestion: 3, choiceRule: "none", instructions: "Answer in 50–80 words." },
      { id: createId("sec"), label: "Section D", title: "Case-Based Questions", questionType: "case_based", questionCount: 3, marksPerQuestion: 4, choiceRule: "none", instructions: "Read each case carefully and answer the sub-questions." },
      { id: createId("sec"), label: "Section E", title: "Long Answer (OR Pairs)", questionType: "long", questionCount: 6, marksPerQuestion: 5, choiceRule: "either_or", instructions: "Attempt one question from each internal OR pair." },
      { id: createId("sec"), label: "Section F", title: "Diagram / Analytical Choice", questionType: "diagram", questionCount: 2, marksPerQuestion: 4, choiceRule: "either_or", instructions: "Attempt either question from the internal OR pair." },
    ],
  },
];

export function createBlankQuestionPaperFromInput(
  input: QuestionPaperInput,
  schoolName?: string,
  teacherName?: string,
): QuestionPaperDocument {
  const now = new Date().toISOString();
  const plan = buildDeterministicAllocationPlan(input);

  const sections = input.sections.map((bp) => {
    const bpSlots = plan.slots.filter((s) => s.sectionId === bp.id);
    const questions: QuestionItem[] = bpSlots.map((slot) => ({
      id: createId("q"),
      number: slot.number,
      text: "",
      type: slot.type,
      marks: slot.marks,
      difficulty: slot.difficulty,
      cognitiveSkill: slot.cognitiveSkill,
      competency: slot.competency,
      chapter: slot.chapter,
      choiceGroup: slot.choiceGroup,
      ...(slot.type === "mcq"
        ? {
            options: [
              { label: "A", text: "" },
              { label: "B", text: "" },
              { label: "C", text: "" },
              { label: "D", text: "" },
            ],
          }
        : {}),
    }));

    return {
      id: bp.id,
      label: bp.label,
      title: bp.title,
      instructions: bp.instructions,
      questionType: bp.questionType,
      choiceRule: bp.choiceRule,
      attemptCount: bp.attemptCount,
      targetMarks: computeBlueprintSectionMarks(bp),
      marksPerQuestion: bp.marksPerQuestion,
      expectedQuestionCount: bp.questionCount,
      questions,
    };
  });

  return {
    id: createId("qp"),
    type: "question_paper",
    title: input.title,
    status: "draft",
    origin: "manual",
    schoolName: schoolName?.trim() || undefined,
    teacherName: teacherName?.trim() || undefined,
    board: input.board,
    classLevel: input.classLevel,
    subject: input.subject,
    examName: input.examName,
    academicYear: input.academicYear,
    examDate: input.examDate,
    language: input.language,
    chapters: input.chapters,
    totalMarks: input.totalMarks,
    durationMinutes: input.durationMinutes,
    generalInstructions:
      input.generalInstructions.length > 0
        ? input.generalInstructions
        : [
            "All questions are compulsory unless internal choice is indicated.",
            "Marks for each question are shown against it.",
            "Draw neat descriptions or diagrams wherever required.",
          ],
    sections,
    difficultyMix: input.difficultyMix,
    questionTypeMix: input.useQuestionTypeMix ? input.questionTypeMix : undefined,
    competencyMix: input.useCompetencyMix ? input.competencyMix : undefined,
    cognitiveMix: input.useCognitiveMix ? input.cognitiveMix : undefined,
    allocationRouteGuarantee: plan.attemptRouteGuarantee,
    allocationExact: plan.isExactOverall,
    referenceFiles: input.referenceFiles,
    referenceSummary:
      input.referenceFiles && input.referenceFiles.length > 0
        ? `Teacher reference files attached: ${input.referenceFiles.map((f) => f.fileName).join(", ")}.`
        : input.referenceNotes?.trim()
          ? "Teacher-provided reference notes supplied during setup."
          : undefined,
    createdAt: now,
    updatedAt: now,
  };
}

/**
 * Fictional sample 40-mark CBSE Class 10 Science question paper for demonstration only.
 * Clearly tagged with `origin: "sample_demo"` so teachers never confuse it with AI output.
 */
export function createSampleDemoQuestionPaper(schoolName?: string): QuestionPaperDocument {
  const now = new Date().toISOString();
  return {
    id: createId("qp"),
    type: "question_paper",
    title: "Sample Periodic Test — Light & Electricity (40 Marks)",
    status: "draft",
    origin: "sample_demo",
    schoolName: schoolName?.trim() || undefined,
    board: "CBSE",
    classLevel: "Class 10",
    subject: "Science",
    examName: "Periodic Test II (Sample Demo)",
    academicYear: "2026-27",
    language: "English",
    chapters: ["Light — Reflection and Refraction", "Electricity"],
    totalMarks: 40,
    durationMinutes: 90,
    generalInstructions: [
      "This is a fictional sample draft for exploring the editor, validation, and export features.",
      "Section A contains 5 MCQs of 1 mark each.",
      "Section B contains 5 Short Answer questions of 2 marks each.",
      "Section C contains 5 Short/Numerical questions of 3 marks each.",
      "Section D contains 2 Long Answer questions (with one internal OR pair) totaling 10 marks.",
    ],
    sections: [
      {
        id: createId("sec"),
        label: "Section A",
        title: "Multiple Choice Questions",
        instructions: "Choose the single most appropriate option.",
        questionType: "mcq",
        choiceRule: "none",
        targetMarks: 5,
        marksPerQuestion: 1,
        questions: [
          {
            id: createId("q"),
            number: 1,
            text: "Which mirror always forms a virtual, erect, and diminished image regardless of the object distance?",
            type: "mcq",
            marks: 1,
            difficulty: "easy",
            cognitiveSkill: "remember",
            chapter: "Light — Reflection and Refraction",
            topic: "Spherical mirrors",
            options: [
              { label: "A", text: "Concave mirror" },
              { label: "B", text: "Convex mirror" },
              { label: "C", text: "Plane mirror" },
              { label: "D", text: "Parabolic mirror" },
            ],
          },
          {
            id: createId("q"),
            number: 2,
            text: "The SI unit of electrical resistance is:",
            type: "mcq",
            marks: 1,
            difficulty: "easy",
            cognitiveSkill: "remember",
            chapter: "Electricity",
            topic: "Ohm's law",
            options: [
              { label: "A", text: "Volt (V)" },
              { label: "B", text: "Ampere (A)" },
              { label: "C", text: "Ohm (Ω)" },
              { label: "D", text: "Watt (W)" },
            ],
          },
          {
            id: createId("q"),
            number: 3,
            text: "A lens has a power of +2.0 D. What is its focal length and nature?",
            type: "mcq",
            marks: 1,
            difficulty: "medium",
            cognitiveSkill: "apply",
            chapter: "Light — Reflection and Refraction",
            topic: "Power of a lens",
            options: [
              { label: "A", text: "+0.5 m, convex lens" },
              { label: "B", text: "−0.5 m, concave lens" },
              { label: "C", text: "+2.0 m, convex lens" },
              { label: "D", text: "−2.0 m, concave lens" },
            ],
          },
          {
            id: createId("q"),
            number: 4,
            text: "If three resistors of 6 Ω each are connected in parallel, their equivalent resistance is:",
            type: "mcq",
            marks: 1,
            difficulty: "medium",
            cognitiveSkill: "apply",
            chapter: "Electricity",
            topic: "Series and parallel resistors",
            options: [
              { label: "A", text: "18 Ω" },
              { label: "B", text: "6 Ω" },
              { label: "C", text: "3 Ω" },
              { label: "D", text: "2 Ω" },
            ],
          },
          {
            id: createId("q"),
            number: 5,
            text: "When a ray of light enters glass from air obliquely, it bends:",
            type: "mcq",
            marks: 1,
            difficulty: "easy",
            cognitiveSkill: "understand",
            chapter: "Light — Reflection and Refraction",
            topic: "Refraction",
            options: [
              { label: "A", text: "Away from the normal" },
              { label: "B", text: "Towards the normal" },
              { label: "C", text: "Along the normal" },
              { label: "D", text: "Straight without bending" },
            ],
          },
        ],
      },
      {
        id: createId("sec"),
        label: "Section B",
        title: "Short Answer Questions",
        instructions: "Answer briefly in 2–3 sentences.",
        questionType: "short",
        choiceRule: "none",
        targetMarks: 10,
        marksPerQuestion: 2,
        questions: [
          {
            id: createId("q"),
            number: 6,
            text: "State Ohm's law and write its mathematical expression, naming each symbol.",
            type: "short",
            marks: 2,
            difficulty: "easy",
            cognitiveSkill: "remember",
            chapter: "Electricity",
            topic: "Ohm's law",
          },
          {
            id: createId("q"),
            number: 7,
            text: "Why are convex mirrors preferred as rear-view mirrors in vehicles? Give two reasons.",
            type: "short",
            marks: 2,
            difficulty: "easy",
            cognitiveSkill: "understand",
            chapter: "Light — Reflection and Refraction",
            topic: "Spherical mirrors",
          },
          {
            id: createId("q"),
            number: 8,
            text: "Differentiate between absolute refractive index and relative refractive index.",
            type: "short",
            marks: 2,
            difficulty: "medium",
            cognitiveSkill: "understand",
            chapter: "Light — Reflection and Refraction",
            topic: "Refraction",
          },
          {
            id: createId("q"),
            number: 9,
            text: "State two reasons why household electrical appliances are connected in parallel rather than in series.",
            type: "short",
            marks: 2,
            difficulty: "medium",
            cognitiveSkill: "analyze",
            chapter: "Electricity",
            topic: "Series and parallel resistors",
          },
          {
            id: createId("q"),
            number: 10,
            text: "Why is tungsten widely used for making filaments of incandescent electric bulbs?",
            type: "short",
            marks: 2,
            difficulty: "easy",
            cognitiveSkill: "understand",
            chapter: "Electricity",
            topic: "Heating effect",
          },
        ],
      },
      {
        id: createId("sec"),
        label: "Section C",
        title: "Structured & Numerical Questions",
        instructions: "Show formulae, substitution, and units clearly for numerical problems.",
        questionType: "numerical",
        choiceRule: "none",
        targetMarks: 15,
        marksPerQuestion: 3,
        questions: [
          {
            id: createId("q"),
            number: 11,
            text: "An object 4 cm tall is placed at a distance of 30 cm in front of a concave mirror of focal length 15 cm. Find the position, nature, and height of the image.",
            type: "numerical",
            marks: 3,
            difficulty: "medium",
            cognitiveSkill: "apply",
            chapter: "Light — Reflection and Refraction",
            topic: "Mirror formula",
          },
          {
            id: createId("q"),
            number: 12,
            text: "Calculate the heat produced in a 10 Ω resistor when a current of 2 A flows through it for 5 minutes.",
            type: "numerical",
            marks: 3,
            difficulty: "medium",
            cognitiveSkill: "apply",
            chapter: "Electricity",
            topic: "Heating effect",
          },
          {
            id: createId("q"),
            number: 13,
            text: "Explain the factors on which the resistance of a uniform metallic conductor depends. Define resistivity and write its SI unit.",
            type: "short",
            marks: 3,
            difficulty: "medium",
            cognitiveSkill: "understand",
            chapter: "Electricity",
            topic: "Resistance and resistivity",
          },
          {
            id: createId("q"),
            number: 14,
            text: "A ray of light travels from air into water (n = 1.33). If the speed of light in vacuum is 3 × 10^8 m/s, calculate the speed of light in water.",
            type: "numerical",
            marks: 3,
            difficulty: "easy",
            cognitiveSkill: "apply",
            chapter: "Light — Reflection and Refraction",
            topic: "Refraction",
          },
          {
            id: createId("q"),
            number: 15,
            text: "Two resistors of 4 Ω and 8 Ω are connected in series to a 12 V battery. Calculate (a) total resistance, (b) current flowing in the circuit, and (c) potential difference across the 8 Ω resistor.",
            type: "numerical",
            marks: 3,
            difficulty: "medium",
            cognitiveSkill: "apply",
            chapter: "Electricity",
            topic: "Series and parallel resistors",
          },
        ],
      },
      {
        id: createId("sec"),
        label: "Section D",
        title: "Long Answer Questions",
        instructions: "Answer Question 16. Questions 17 and 18 are internal OR choices; attempt either Q17 or Q18.",
        questionType: "long",
        choiceRule: "either_or",
        targetMarks: 10,
        marksPerQuestion: 5,
        questions: [
          {
            id: createId("q"),
            number: 16,
            text: "(a) Derive the relationship between equivalent resistance and individual resistances for three resistors R1, R2, and R3 connected in parallel. (b) State two practical applications of the heating effect of electric current.",
            type: "long",
            marks: 5,
            difficulty: "hard",
            cognitiveSkill: "analyze",
            chapter: "Electricity",
            topic: "Series and parallel resistors",
          },
          {
            id: createId("q"),
            number: 17,
            text: "Describe the image formation by a convex lens when an object is placed between F1 and 2F1, and when it is placed beyond 2F1. Mention position, relative size, and nature of the image in both cases, listing the key rays required to draw the ray diagrams.",
            type: "diagram",
            marks: 5,
            difficulty: "hard",
            cognitiveSkill: "analyze",
            chapter: "Light — Reflection and Refraction",
            topic: "Refraction and lenses",
            choiceGroup: "D-OR-1",
            diagramNote: "Required labels: Optical centre O, principal foci F1 & F2, 2F1 & 2F2, object arrow AB, image arrow A'B'.",
          },
          {
            id: createId("q"),
            number: 18,
            text: "State the sign convention for spherical mirrors. Using the mirror formula, explain how the image characteristics change as an object moves from infinity towards the pole of a concave mirror.",
            type: "long",
            marks: 5,
            difficulty: "hard",
            cognitiveSkill: "evaluate",
            chapter: "Light — Reflection and Refraction",
            topic: "Spherical mirrors",
            choiceGroup: "D-OR-1",
          },
        ],
      },
    ],
    difficultyMix: { easy: 30, medium: 45, hard: 25 },
    createdAt: now,
    updatedAt: now,
  };
}

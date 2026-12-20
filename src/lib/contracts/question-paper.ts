import { z } from "zod";
import {
  cognitiveSkillSchema,
  difficultySchema,
  generationMetaSchema,
  languageSchema,
  resourceOriginSchema,
  resourceStatusSchema,
} from "./common";

export const questionTypeSchema = z.enum([
  "mcq",
  "very_short",
  "short",
  "long",
  "case_based",
  "numerical",
  "diagram",
]);
export type QuestionType = z.infer<typeof questionTypeSchema>;

export const QUESTION_TYPE_LABELS: Record<QuestionType, string> = {
  mcq: "MCQ",
  very_short: "Very Short Answer",
  short: "Short Answer",
  long: "Long Answer",
  case_based: "Case-Based",
  numerical: "Numerical",
  diagram: "Diagram-Based",
};

export const ALL_QUESTION_TYPES: QuestionType[] = [
  "mcq",
  "very_short",
  "short",
  "long",
  "case_based",
  "numerical",
  "diagram",
];

export const competencyCategorySchema = z.enum([
  "knowledge",
  "understanding",
  "application",
  "analysis",
  "case_based",
]);
export type CompetencyCategory = z.infer<typeof competencyCategorySchema>;

export const COMPETENCY_LABELS: Record<CompetencyCategory, string> = {
  knowledge: "Knowledge-Based",
  understanding: "Understanding-Based",
  application: "Application-Based",
  analysis: "Analysis-Based",
  case_based: "Case-Based",
};

export const ALL_COMPETENCY_CATEGORIES: CompetencyCategory[] = [
  "knowledge",
  "understanding",
  "application",
  "analysis",
  "case_based",
];

export const choiceRuleSchema = z.enum(["none", "either_or", "attempt_k_of_n"]);
export type ChoiceRule = z.infer<typeof choiceRuleSchema>;

export const CHOICE_RULE_LABELS: Record<ChoiceRule, string> = {
  none: "All Mandatory",
  either_or: "Internal OR Pairs",
  attempt_k_of_n: "Attempt Any K of N",
};

export const questionOptionSchema = z.object({
  label: z.string().min(1).max(4),
  text: z.string().min(1).max(600),
});
export type QuestionOption = z.infer<typeof questionOptionSchema>;

export const referenceMaterialMetaSchema = z.object({
  id: z.string().min(1),
  fileName: z.string().min(1).max(200),
  fileType: z.enum(["pdf", "docx", "txt"]),
  charCount: z.number().int().nonnegative(),
  truncated: z.boolean().default(false),
});
export type ReferenceMaterialMeta = z.infer<typeof referenceMaterialMetaSchema>;

export const questionItemSchema = z.object({
  id: z.string().min(1),
  number: z.number().int().positive(),
  text: z.string().max(4000),
  type: questionTypeSchema,
  marks: z.number().positive().max(100),
  difficulty: difficultySchema,
  cognitiveSkill: cognitiveSkillSchema.optional(),
  competency: competencyCategorySchema.optional(),
  chapter: z.string().max(200),
  topic: z.string().max(200).optional(),
  choiceGroup: z.string().max(40).optional(),
  options: z.array(questionOptionSchema).optional(),
  diagramNote: z.string().max(500).optional(),
  teacherNote: z.string().max(500).optional(),
});
export type QuestionItem = z.infer<typeof questionItemSchema>;

export const questionSectionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(40),
  title: z.string().min(1).max(120),
  instructions: z.string().max(600).default(""),
  questionType: questionTypeSchema,
  choiceRule: choiceRuleSchema.default("none"),
  attemptCount: z.number().int().positive().optional(),
  targetMarks: z.number().positive().max(500),
  marksPerQuestion: z.number().positive().max(100),
  expectedQuestionCount: z.number().int().positive().optional(),
  questions: z.array(questionItemSchema),
});
export type QuestionSection = z.infer<typeof questionSectionSchema>;

export const blueprintSectionSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(40),
  title: z.string().min(1).max(120),
  questionType: questionTypeSchema,
  questionCount: z.number().int().min(1).max(60),
  marksPerQuestion: z.number().positive().max(100),
  choiceRule: choiceRuleSchema.default("none"),
  attemptCount: z.number().int().positive().optional(),
  instructions: z.string().max(600).default(""),
});
export type BlueprintSection = z.infer<typeof blueprintSectionSchema>;

export const difficultyMixSchema = z.object({
  easy: z.number().min(0).max(100),
  medium: z.number().min(0).max(100),
  hard: z.number().min(0).max(100),
});
export type DifficultyMix = z.infer<typeof difficultyMixSchema>;

export const cognitiveMixSchema = z.object({
  remember: z.number().min(0).max(100).default(20),
  understand: z.number().min(0).max(100).default(30),
  apply: z.number().min(0).max(100).default(25),
  analyze: z.number().min(0).max(100).default(15),
  evaluate: z.number().min(0).max(100).default(5),
  create: z.number().min(0).max(100).default(5),
});
export type CognitiveMix = z.infer<typeof cognitiveMixSchema>;

export const competencyMixSchema = z.object({
  knowledge: z.number().min(0).max(100).default(20),
  understanding: z.number().min(0).max(100).default(30),
  application: z.number().min(0).max(100).default(25),
  analysis: z.number().min(0).max(100).default(15),
  case_based: z.number().min(0).max(100).default(10),
});
export type CompetencyMix = z.infer<typeof competencyMixSchema>;

export const questionTypeMixSchema = z.object({
  mcq: z.number().min(0).max(100).default(20),
  very_short: z.number().min(0).max(100).default(10),
  short: z.number().min(0).max(100).default(30),
  long: z.number().min(0).max(100).default(25),
  case_based: z.number().min(0).max(100).default(10),
  numerical: z.number().min(0).max(100).default(0),
  diagram: z.number().min(0).max(100).default(5),
});
export type QuestionTypeMix = z.infer<typeof questionTypeMixSchema>;

export const questionPaperInputSchema = z.object({
  title: z.string().min(3, "Paper title must be at least 3 characters.").max(160),
  board: z.string().min(1, "Board is required.").max(60),
  classLevel: z.string().min(1, "Class is required.").max(30),
  subject: z.string().min(1, "Subject is required.").max(80),
  examName: z.string().min(2, "Exam name is required.").max(120),
  academicYear: z.string().max(20).default("2026-27"),
  examDate: z.string().max(30).optional(),
  language: languageSchema.default("English"),
  chapters: z.array(z.string().min(1).max(200)).min(1, "Select at least one chapter or topic."),
  totalMarks: z.number().positive("Total marks must be greater than 0.").max(500),
  durationMinutes: z.number().int().min(15, "Duration must be at least 15 minutes.").max(360),
  difficultyMix: difficultyMixSchema,
  useQuestionTypeMix: z.boolean().default(false),
  questionTypeMix: questionTypeMixSchema.optional(),
  useCompetencyMix: z.boolean().default(false),
  competencyMix: competencyMixSchema.optional(),
  useCognitiveMix: z.boolean().default(false),
  cognitiveMix: cognitiveMixSchema.optional(),
  generalInstructions: z.array(z.string().max(500)).default([]),
  referenceNotes: z.string().max(12000).optional(),
  referenceFiles: z.array(referenceMaterialMetaSchema).optional(),
  sections: z.array(blueprintSectionSchema).min(1, "Add at least one section."),
});
export type QuestionPaperInput = z.infer<typeof questionPaperInputSchema>;

export const allocationDeviationSchema = z.object({
  slotId: z.string(),
  questionNumber: z.number().int().positive(),
  field: z.enum(["marks", "difficulty", "type", "competency", "chapter", "choiceGroup", "missing"]),
  expected: z.string(),
  received: z.string(),
});
export type AllocationDeviation = z.infer<typeof allocationDeviationSchema>;

export const questionPaperDocumentSchema = z.object({
  id: z.string().min(1),
  type: z.literal("question_paper"),
  title: z.string().min(1).max(160),
  status: resourceStatusSchema,
  origin: resourceOriginSchema,
  schoolName: z.string().max(150).optional(),
  teacherName: z.string().max(100).optional(),
  board: z.string().min(1).max(60),
  classLevel: z.string().min(1).max(30),
  subject: z.string().min(1).max(80),
  examName: z.string().min(1).max(120),
  academicYear: z.string().max(20),
  examDate: z.string().max(30).optional(),
  language: languageSchema,
  chapters: z.array(z.string()),
  totalMarks: z.number().positive(),
  durationMinutes: z.number().int().positive(),
  generalInstructions: z.array(z.string()),
  sections: z.array(questionSectionSchema),
  difficultyMix: difficultyMixSchema.optional(),
  questionTypeMix: questionTypeMixSchema.optional(),
  competencyMix: competencyMixSchema.optional(),
  cognitiveMix: cognitiveMixSchema.optional(),
  allocationDeviations: z.array(allocationDeviationSchema).optional(),
  allocationRouteGuarantee: z.string().max(500).optional(),
  allocationExact: z.boolean().optional(),
  referenceSummary: z.string().max(600).optional(),
  referenceFiles: z.array(referenceMaterialMetaSchema).optional(),
  generationMeta: generationMetaSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type QuestionPaperDocument = z.infer<typeof questionPaperDocumentSchema>;

/** Strict schema expected from the AI provider when generating a full paper. */
export const aiQuestionPaperResponseSchema = z.object({
  generalInstructions: z.array(z.string()).default([]),
  sections: z.array(
    z.object({
      label: z.string(),
      title: z.string(),
      instructions: z.string().default(""),
      questions: z.array(
        z.object({
          number: z.number().int().positive(),
          slotId: z.string().optional(),
          text: z.string().min(5),
          type: questionTypeSchema,
          marks: z.number().positive(),
          difficulty: difficultySchema,
          cognitiveSkill: cognitiveSkillSchema.optional(),
          competency: competencyCategorySchema.optional(),
          chapter: z.string().min(1),
          topic: z.string().optional(),
          choiceGroup: z.string().optional(),
          options: z.array(questionOptionSchema).optional(),
          diagramNote: z.string().optional(),
        }),
      ),
    }),
  ),
});
export type AiQuestionPaperResponse = z.infer<typeof aiQuestionPaperResponseSchema>;

export const regenerateQuestionRequestSchema = z.object({
  paper: questionPaperDocumentSchema,
  sectionId: z.string().min(1),
  questionId: z.string().optional(),
  teacherGuidance: z.string().max(1000).optional(),
  referenceNotes: z.string().max(8000).optional(),
});
export type RegenerateQuestionRequest = z.infer<typeof regenerateQuestionRequestSchema>;

export const aiRegenerateResponseSchema = z.object({
  questions: z.array(
    z.object({
      number: z.number().int().positive(),
      text: z.string().min(5),
      type: questionTypeSchema,
      marks: z.number().positive(),
      difficulty: difficultySchema,
      cognitiveSkill: cognitiveSkillSchema.optional(),
      competency: competencyCategorySchema.optional(),
      chapter: z.string().min(1),
      topic: z.string().optional(),
      choiceGroup: z.string().optional(),
      options: z.array(questionOptionSchema).optional(),
      diagramNote: z.string().optional(),
    }),
  ),
});
export type AiRegenerateResponse = z.infer<typeof aiRegenerateResponseSchema>;

export function computeBlueprintSectionMarks(section: BlueprintSection): number {
  if (section.choiceRule === "attempt_k_of_n") {
    const k = section.attemptCount ?? section.questionCount;
    return k * section.marksPerQuestion;
  }
  if (section.choiceRule === "either_or") {
    // Pairs of internal OR questions: each pair contributes marksPerQuestion once.
    const pairCount = Math.ceil(section.questionCount / 2);
    return pairCount * section.marksPerQuestion;
  }
  return section.questionCount * section.marksPerQuestion;
}

/** Infer default competency category when a question has no explicit competency tag. */
export function inferCompetencyFromQuestion(q: Pick<QuestionItem, "type" | "cognitiveSkill" | "competency">): CompetencyCategory {
  if (q.competency) return q.competency;
  if (q.type === "case_based") return "case_based";
  switch (q.cognitiveSkill) {
    case "remember":
      return "knowledge";
    case "understand":
      return "understanding";
    case "apply":
      return "application";
    case "analyze":
    case "evaluate":
    case "create":
      return "analysis";
    default:
      return "understanding";
  }
}

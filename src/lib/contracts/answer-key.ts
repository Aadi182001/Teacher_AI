import { z } from "zod";
import {
  difficultySchema,
  generationMetaSchema,
  languageSchema,
  resourceOriginSchema,
  resourceStatusSchema,
} from "./common";
import {
  competencyCategorySchema,
  questionPaperDocumentSchema,
  questionTypeSchema,
} from "./question-paper";

export const markingPointSchema = z.object({
  id: z.string().min(1),
  point: z.string().max(1000),
  marks: z.number().max(100), // Allow negative numbers through schema so validator flags NEGATIVE_MARKING_POINT clearly!
});
export type MarkingPoint = z.infer<typeof markingPointSchema>;

export const numericalWorkingSchema = z.object({
  givenValues: z.array(z.string().max(300)).optional(),
  requiredQuantity: z.string().max(300).optional(),
  formula: z.string().max(400).default(""),
  substitution: z.string().max(500).optional(),
  steps: z.array(z.string().max(500)).default([]),
  units: z.string().max(100).default(""),
  finalAnswer: z.string().max(400).default(""),
});
export type NumericalWorking = z.infer<typeof numericalWorkingSchema>;

export const mcqExplanationSchema = z.object({
  correctOption: z.string().max(8).default(""),
  explanation: z.string().max(1000).default(""),
  distractorsNote: z.string().max(1000).optional(),
});
export type McqExplanation = z.infer<typeof mcqExplanationSchema>;

export const subQuestionAnswerSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1).max(30),
  answer: z.string().max(1500),
  marks: z.number().max(100),
  evidenceFromCase: z.string().max(600).optional(),
});
export type SubQuestionAnswer = z.infer<typeof subQuestionAnswerSchema>;

export const diagramEvaluationSchema = z.object({
  description: z.string().max(1000).default(""),
  requiredLabels: z.array(z.string().max(120)).default([]),
  essentialComponents: z.array(z.string().max(200)).default([]),
  labelMarksNote: z.string().max(400).default(""),
  commonMistakes: z.array(z.string().max(300)).default([]),
});
export type DiagramEvaluation = z.infer<typeof diagramEvaluationSchema>;

export const answerKeyItemSchema = z.object({
  id: z.string().min(1),
  sourceQuestionId: z.string().min(1),
  sectionLabel: z.string().min(1),
  questionNumber: z.number().int().positive(),
  questionType: questionTypeSchema,
  questionTextSnapshot: z.string(),
  maxMarks: z.number().positive(),
  difficulty: difficultySchema.optional(),
  competency: competencyCategorySchema.optional(),
  chapter: z.string().max(200).optional(),
  choiceGroup: z.string().optional(),
  modelAnswer: z.string().max(6000),
  markingPoints: z.array(markingPointSchema),
  partialMarkGuidance: z.string().max(1200).default(""),
  acceptableAlternatives: z.array(z.string().max(500)).default([]),
  commonMistakes: z.array(z.string().max(500)).optional(),
  keywords: z.array(z.string().max(120)).optional(),
  assessmentCriteria: z.string().max(800).optional(),
  mcqExplanation: mcqExplanationSchema.optional(),
  subQuestionAnswers: z.array(subQuestionAnswerSchema).optional(),
  numericalWorking: numericalWorkingSchema.optional(),
  diagramRequirements: z.string().max(1200).optional(),
  diagramEvaluation: diagramEvaluationSchema.optional(),
  reviewFlag: z.boolean().default(false),
  reviewReason: z.string().max(500).default(""),
});
export type AnswerKeyItem = z.infer<typeof answerKeyItemSchema>;

export const answerKeyDocumentSchema = z.object({
  id: z.string().min(1),
  type: z.literal("answer_key"),
  title: z.string().min(1).max(160),
  status: resourceStatusSchema,
  origin: resourceOriginSchema,
  sourcePaperId: z.string().min(1),
  sourcePaperTitle: z.string().min(1),
  sourcePaperUpdatedAt: z.string(),
  schoolName: z.string().max(150).optional(),
  teacherName: z.string().max(100).optional(),
  board: z.string().min(1).max(60),
  classLevel: z.string().min(1).max(30),
  subject: z.string().min(1).max(80),
  examName: z.string().min(1).max(120),
  totalMarks: z.number().positive(),
  language: languageSchema,
  items: z.array(answerKeyItemSchema),
  generalMarkingNotes: z.array(z.string()).default([]),
  generationMeta: generationMetaSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type AnswerKeyDocument = z.infer<typeof answerKeyDocumentSchema>;

export const answerKeyGenerateRequestSchema = z.object({
  sourcePaper: questionPaperDocumentSchema,
  title: z.string().min(3).max(160).optional(),
  includePartialMarking: z.boolean().default(true),
  includeAlternatives: z.boolean().default(true),
  referenceNotes: z.string().max(8000).optional(),
});
export type AnswerKeyGenerateRequest = z.infer<typeof answerKeyGenerateRequestSchema>;

const aiMarkingPointSchema = z.object({
  point: z.string().min(1),
  marks: z.number().min(0),
});

const aiSubQuestionSchema = z.object({
  label: z.string().min(1),
  answer: z.string().min(1),
  marks: z.number().min(0),
  evidenceFromCase: z.string().optional(),
});

export const aiAnswerKeyResponseSchema = z.object({
  generalMarkingNotes: z.array(z.string()).default([]),
  items: z.array(
    z.object({
      sourceQuestionId: z.string().min(1),
      questionNumber: z.number().int().positive(),
      maxMarks: z.number().positive(),
      modelAnswer: z.string().min(1),
      markingPoints: z.array(aiMarkingPointSchema),
      partialMarkGuidance: z.string().default(""),
      acceptableAlternatives: z.array(z.string()).default([]),
      commonMistakes: z.array(z.string()).default([]),
      keywords: z.array(z.string()).default([]),
      assessmentCriteria: z.string().optional(),
      mcqExplanation: mcqExplanationSchema.optional(),
      subQuestionAnswers: z.array(aiSubQuestionSchema).optional(),
      numericalWorking: numericalWorkingSchema.optional(),
      diagramRequirements: z.string().optional(),
      diagramEvaluation: diagramEvaluationSchema.optional(),
      reviewFlag: z.boolean().default(false),
      reviewReason: z.string().default(""),
    }),
  ),
});
export type AiAnswerKeyResponse = z.infer<typeof aiAnswerKeyResponseSchema>;

export const regenerateScopeSchema = z.enum(["full", "answer", "rubric"]);
export type RegenerateScope = z.infer<typeof regenerateScopeSchema>;

export const regenerateAnswerItemRequestSchema = z.object({
  answerKey: answerKeyDocumentSchema,
  itemId: z.string().min(1),
  scope: regenerateScopeSchema.default("full"),
  teacherGuidance: z.string().max(1000).optional(),
  referenceNotes: z.string().max(4000).optional(),
});
export type RegenerateAnswerItemRequest = z.infer<typeof regenerateAnswerItemRequestSchema>;

export const regenerateAnswerSectionRequestSchema = z.object({
  answerKey: answerKeyDocumentSchema,
  sectionLabel: z.string().min(1),
  teacherGuidance: z.string().max(1000).optional(),
  referenceNotes: z.string().max(4000).optional(),
});
export type RegenerateAnswerSectionRequest = z.infer<typeof regenerateAnswerSectionRequestSchema>;

export const aiSingleAnswerItemSchema = z.object({
  modelAnswer: z.string().min(1),
  markingPoints: z.array(aiMarkingPointSchema),
  partialMarkGuidance: z.string().default(""),
  acceptableAlternatives: z.array(z.string()).default([]),
  commonMistakes: z.array(z.string()).default([]),
  keywords: z.array(z.string()).default([]),
  assessmentCriteria: z.string().optional(),
  mcqExplanation: mcqExplanationSchema.optional(),
  subQuestionAnswers: z.array(aiSubQuestionSchema).optional(),
  numericalWorking: numericalWorkingSchema.optional(),
  diagramRequirements: z.string().optional(),
  diagramEvaluation: diagramEvaluationSchema.optional(),
  reviewFlag: z.boolean().default(false),
  reviewReason: z.string().default(""),
});

export const aiAnswerSectionResponseSchema = z.object({
  items: z.array(
    z.object({
      sourceQuestionId: z.string().min(1),
      questionNumber: z.number().int().positive(),
      maxMarks: z.number().positive(),
      modelAnswer: z.string().min(1),
      markingPoints: z.array(aiMarkingPointSchema),
      partialMarkGuidance: z.string().default(""),
      acceptableAlternatives: z.array(z.string()).default([]),
      commonMistakes: z.array(z.string()).default([]),
      keywords: z.array(z.string()).default([]),
      assessmentCriteria: z.string().optional(),
      mcqExplanation: mcqExplanationSchema.optional(),
      subQuestionAnswers: z.array(aiSubQuestionSchema).optional(),
      numericalWorking: numericalWorkingSchema.optional(),
      diagramRequirements: z.string().optional(),
      diagramEvaluation: diagramEvaluationSchema.optional(),
      reviewFlag: z.boolean().default(false),
      reviewReason: z.string().default(""),
    }),
  ),
});

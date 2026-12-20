import { z } from "zod";

export const resourceTypeSchema = z.enum([
  "question_paper",
  "answer_key",
  "lesson_plan",
]);
export type ResourceType = z.infer<typeof resourceTypeSchema>;

export const resourceStatusSchema = z.enum(["draft", "reviewed", "archived"]);
export type ResourceStatus = z.infer<typeof resourceStatusSchema>;

export const resourceOriginSchema = z.enum([
  "manual",
  "ai_generated",
  "sample_demo",
]);
export type ResourceOrigin = z.infer<typeof resourceOriginSchema>;

export const languageSchema = z.enum(["English", "Marathi"]);
export type SupportedLanguage = z.infer<typeof languageSchema>;

export const difficultySchema = z.enum(["easy", "medium", "hard"]);
export type DifficultyLevel = z.infer<typeof difficultySchema>;

export const cognitiveSkillSchema = z.enum([
  "remember",
  "understand",
  "apply",
  "analyze",
  "evaluate",
  "create",
]);
export type CognitiveSkill = z.infer<typeof cognitiveSkillSchema>;

export const generationMetaSchema = z.object({
  provider: z.string(),
  model: z.string(),
  promptVersion: z.string(),
  generatedAt: z.string(),
  durationMs: z.number().nonnegative(),
  retried: z.boolean().default(false),
  referencesUsed: z.array(z.string()).default([]),
});
export type GenerationMeta = z.infer<typeof generationMetaSchema>;

export const validationIssueSchema = z.object({
  code: z.string(),
  severity: z.enum(["error", "warning", "info"]),
  message: z.string(),
  location: z.string().optional(),
});
export type ValidationIssue = z.infer<typeof validationIssueSchema>;

export interface ValidationResult {
  isValid: boolean;
  hasWarnings: boolean;
  issues: ValidationIssue[];
  summary: Record<string, number | string | boolean>;
}

export const RESOURCE_TYPE_LABELS: Record<ResourceType, string> = {
  question_paper: "Question Paper",
  answer_key: "Answer Key",
  lesson_plan: "Lesson Plan",
};

export const RESOURCE_STATUS_LABELS: Record<ResourceStatus, string> = {
  draft: "Draft",
  reviewed: "Reviewed (Ready)",
  archived: "Archived",
};

export const RESOURCE_ORIGIN_LABELS: Record<ResourceOrigin, string> = {
  manual: "Manual Authoring",
  ai_generated: "AI-Generated Draft",
  sample_demo: "Sample Demo Data",
};

export const COGNITIVE_SKILL_LABELS: Record<CognitiveSkill, string> = {
  remember: "Remember",
  understand: "Understand",
  apply: "Apply",
  analyze: "Analyze",
  evaluate: "Evaluate",
  create: "Create",
};

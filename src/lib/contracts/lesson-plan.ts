import { z } from "zod";
import {
  generationMetaSchema,
  languageSchema,
  resourceOriginSchema,
  resourceStatusSchema,
} from "./common";
import { referenceMaterialMetaSchema } from "./question-paper";

export const planningModeSchema = z.enum([
  "daily",
  "weekly",
  "monthly",
  "chapter_wise",
]);
export type PlanningMode = z.infer<typeof planningModeSchema>;

export const PLANNING_MODE_LABELS: Record<PlanningMode, string> = {
  daily: "Daily Lesson Plan",
  weekly: "Weekly Plan",
  monthly: "Monthly Plan",
  chapter_wise: "Chapter-Wise Plan",
};

export const teachingMethodSchema = z.enum([
  "explanation",
  "demonstration",
  "qa",
  "group_discussion",
  "activity_based",
  "problem_solving",
  "practical_work",
]);
export type TeachingMethod = z.infer<typeof teachingMethodSchema>;

export const TEACHING_METHOD_LABELS: Record<TeachingMethod, string> = {
  explanation: "Explanation",
  demonstration: "Demonstration",
  qa: "Question & Answer",
  group_discussion: "Group Discussion",
  activity_based: "Activity-Based Learning",
  problem_solving: "Problem-Solving",
  practical_work: "Practical Work",
};

export const studentLevelSchema = z.enum([
  "foundational",
  "mixed_ability",
  "standard",
  "advanced",
]);
export type StudentLevel = z.infer<typeof studentLevelSchema>;

export const STUDENT_LEVEL_LABELS: Record<StudentLevel, string> = {
  foundational: "Foundational Support",
  mixed_ability: "Mixed Ability",
  standard: "Standard Grade-Level",
  advanced: "Advanced / Challenge",
};

export const sessionKindSchema = z.enum([
  "instruction",
  "revision",
  "assessment",
  "practical",
]);
export type SessionKind = z.infer<typeof sessionKindSchema>;

export const SESSION_KIND_LABELS: Record<SessionKind, string> = {
  instruction: "Instruction",
  revision: "Revision",
  assessment: "Assessment",
  practical: "Practical / Activity",
};

export const topicDurationSchema = z.object({
  topic: z.string().min(1).max(200),
  periods: z.number().int().min(1).max(30),
});
export type TopicDuration = z.infer<typeof topicDurationSchema>;

export const lessonActivitySchema = z.object({
  id: z.string().min(1),
  phase: z.string().min(1).max(80),
  description: z.string().max(1200),
  minutes: z.number().min(0).max(300),
});
export type LessonActivity = z.infer<typeof lessonActivitySchema>;

export const lessonUnitSchema = z.object({
  id: z.string().min(1),
  sequence: z.number().int().positive(),
  dayLabel: z.string().min(1).max(60),
  scheduledDate: z.string().max(30).optional(),
  sessionKind: sessionKindSchema.optional(),
  topic: z.string().max(200).optional(),
  title: z.string().min(1).max(160),
  durationMinutes: z.number().positive().max(360),
  methodology: z.array(teachingMethodSchema).optional(),
  objectives: z.array(z.string().max(400)),
  expectedOutcomes: z.array(z.string().max(400)),
  priorKnowledge: z.array(z.string().max(400)),
  keyConcepts: z.array(z.string().max(300)),
  explanation: z.string().max(2000).optional(),
  teachingSteps: z.array(z.string().max(600)),
  teacherActivities: z.array(z.string().max(400)).optional(),
  studentActivities: z.array(z.string().max(400)).optional(),
  classroomInteraction: z.string().max(600).optional(),
  activities: z.array(lessonActivitySchema),
  resources: z.array(z.string().max(300)),
  classroomQuestions: z.array(z.string().max(400)),
  checksForUnderstanding: z.array(z.string().max(400)),
  formativeAssessment: z.string().max(800),
  homework: z.string().max(600),
  supportAdaptation: z.string().max(600),
  challengeAdaptation: z.string().max(600),
  revisionPoints: z.array(z.string().max(300)).optional(),
  shortPeriodAlternative: z.string().max(500).optional(),
  longPeriodAlternative: z.string().max(500).optional(),
});
export type LessonUnit = z.infer<typeof lessonUnitSchema>;

export const lessonPlanInputSchema = z.object({
  title: z.string().min(3, "Plan title must be at least 3 characters.").max(160),
  board: z.string().min(1, "Board is required.").max(60),
  academicYear: z.string().max(20).optional(),
  classLevel: z.string().min(1, "Class is required.").max(30),
  subject: z.string().min(1, "Subject is required.").max(80),
  chapterOrTopic: z.string().min(2, "Chapter or topic is required.").max(200),
  selectedTopics: z.array(z.string().min(1).max(200)).optional(),
  topicDurations: z.array(topicDurationSchema).optional(),
  planningMode: planningModeSchema,
  language: languageSchema.default("English"),
  teachingMethods: z.array(teachingMethodSchema).optional(),
  studentLevel: studentLevelSchema.optional(),
  startDate: z.string().max(30).optional(),
  endDate: z.string().max(30).optional(),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2020).max(2100).optional(),
  availableWeekdays: z.array(z.number().int().min(0).max(6)).optional(),
  periodsPerDay: z.record(z.string(), z.number().int().min(0).max(6)).optional(),
  periodsPerWeek: z.number().int().min(1).max(30).optional(),
  holidays: z.array(z.string().max(20)).optional(),
  examDates: z.array(z.string().max(20)).optional(),
  revisionPeriods: z.number().int().min(0).max(15).optional(),
  practicalPeriods: z.number().int().min(0).max(15).optional(),
  periodLengthMinutes: z.number().int().min(20).max(180),
  availablePeriods: z.number().int().min(1).max(60),
  availableTeachingDays: z.number().int().min(1).max(60),
  allowUnusedTime: z.boolean().optional(),
  classContext: z.string().max(1000).optional(),
  referenceNotes: z.string().max(12000).optional(),
  referenceFiles: z.array(referenceMaterialMetaSchema).optional(),
});
export type LessonPlanInput = z.infer<typeof lessonPlanInputSchema>;

export const lessonPlanDocumentSchema = z.object({
  id: z.string().min(1),
  type: z.literal("lesson_plan"),
  title: z.string().min(1).max(160),
  status: resourceStatusSchema,
  origin: resourceOriginSchema,
  schoolName: z.string().max(150).optional(),
  teacherName: z.string().max(100).optional(),
  academicYear: z.string().max(20).optional(),
  board: z.string().min(1).max(60),
  classLevel: z.string().min(1).max(30),
  subject: z.string().min(1).max(80),
  chapterOrTopic: z.string().min(1).max(200),
  selectedTopics: z.array(z.string()).optional(),
  planningMode: planningModeSchema,
  language: languageSchema,
  teachingMethods: z.array(teachingMethodSchema).optional(),
  studentLevel: studentLevelSchema.optional(),
  startDate: z.string().max(30).optional(),
  endDate: z.string().max(30).optional(),
  month: z.number().int().min(1).max(12).optional(),
  year: z.number().int().min(2020).max(2100).optional(),
  availableWeekdays: z.array(z.number().int().min(0).max(6)).optional(),
  holidays: z.array(z.string()).optional(),
  examDates: z.array(z.string()).optional(),
  periodLengthMinutes: z.number().int().positive(),
  availablePeriods: z.number().int().positive(),
  availableTeachingDays: z.number().int().positive(),
  allowUnusedTime: z.boolean().optional(),
  estimatedCompletionPct: z.number().min(0).max(100).optional(),
  pendingTopics: z.array(z.string()).optional(),
  classContext: z.string().max(1000).optional(),
  referenceSummary: z.string().max(600).optional(),
  referenceFiles: z.array(referenceMaterialMetaSchema).optional(),
  summary: z.string().max(1200).default(""),
  lessons: z.array(lessonUnitSchema),
  generationMeta: generationMetaSchema.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type LessonPlanDocument = z.infer<typeof lessonPlanDocumentSchema>;

export const aiLessonPlanResponseSchema = z.object({
  summary: z.string().default(""),
  lessons: z.array(
    z.object({
      sequence: z.number().int().positive(),
      dayLabel: z.string().min(1),
      scheduledDate: z.string().optional(),
      title: z.string().min(1),
      durationMinutes: z.number().positive(),
      objectives: z.array(z.string()).min(1),
      expectedOutcomes: z.array(z.string()).min(1),
      priorKnowledge: z.array(z.string()).default([]),
      keyConcepts: z.array(z.string()).min(1),
      explanation: z.string().optional(),
      teachingSteps: z.array(z.string()).min(1),
      teacherActivities: z.array(z.string()).optional(),
      studentActivities: z.array(z.string()).optional(),
      classroomInteraction: z.string().optional(),
      activities: z
        .array(
          z.object({
            phase: z.string().min(1),
            description: z.string().min(1),
            minutes: z.number().min(0),
          }),
        )
        .min(1),
      resources: z.array(z.string()).default([]),
      classroomQuestions: z.array(z.string()).default([]),
      checksForUnderstanding: z.array(z.string()).min(1),
      formativeAssessment: z.string().min(1),
      homework: z.string().default(""),
      supportAdaptation: z.string().default(""),
      challengeAdaptation: z.string().default(""),
      revisionPoints: z.array(z.string()).optional(),
      shortPeriodAlternative: z.string().optional(),
      longPeriodAlternative: z.string().optional(),
    }),
  ),
});
export type AiLessonPlanResponse = z.infer<typeof aiLessonPlanResponseSchema>;

export const regenerateLessonSessionRequestSchema = z.object({
  plan: lessonPlanDocumentSchema,
  sessionIds: z.array(z.string().min(1)).min(1),
  teacherGuidance: z.string().max(1000).optional(),
  referenceNotes: z.string().max(8000).optional(),
});
export type RegenerateLessonSessionRequest = z.infer<typeof regenerateLessonSessionRequestSchema>;

export const aiLessonSessionsResponseSchema = z.object({
  lessons: z.array(
    z.object({
      sequence: z.number().int().positive(),
      dayLabel: z.string().min(1),
      scheduledDate: z.string().optional(),
      title: z.string().min(1),
      durationMinutes: z.number().positive(),
      objectives: z.array(z.string()).min(1),
      expectedOutcomes: z.array(z.string()).min(1),
      priorKnowledge: z.array(z.string()).default([]),
      keyConcepts: z.array(z.string()).min(1),
      explanation: z.string().optional(),
      teachingSteps: z.array(z.string()).min(1),
      teacherActivities: z.array(z.string()).optional(),
      studentActivities: z.array(z.string()).optional(),
      classroomInteraction: z.string().optional(),
      activities: z
        .array(
          z.object({
            phase: z.string().min(1),
            description: z.string().min(1),
            minutes: z.number().min(0),
          }),
        )
        .min(1),
      resources: z.array(z.string()).default([]),
      classroomQuestions: z.array(z.string()).default([]),
      checksForUnderstanding: z.array(z.string()).min(1),
      formativeAssessment: z.string().min(1),
      homework: z.string().default(""),
      supportAdaptation: z.string().default(""),
      challengeAdaptation: z.string().default(""),
      revisionPoints: z.array(z.string()).optional(),
      shortPeriodAlternative: z.string().optional(),
      longPeriodAlternative: z.string().optional(),
    }),
  ),
});

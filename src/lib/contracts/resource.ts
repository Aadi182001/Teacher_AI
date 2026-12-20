import { z } from "zod";
import { answerKeyDocumentSchema } from "./answer-key";
import { lessonPlanDocumentSchema } from "./lesson-plan";
import { questionPaperDocumentSchema } from "./question-paper";

export const teacherResourceSchema = z.discriminatedUnion("type", [
  questionPaperDocumentSchema,
  answerKeyDocumentSchema,
  lessonPlanDocumentSchema,
]);
export type TeacherResource = z.infer<typeof teacherResourceSchema>;

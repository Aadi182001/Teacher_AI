import { z } from "zod";
import { languageSchema } from "./common";

export const pageSizeSchema = z.enum(["A4", "Letter"]);
export type PageSize = z.infer<typeof pageSizeSchema>;

export const exportPreferencesSchema = z.object({
  pageSize: pageSizeSchema.default("A4"),
  includeSchoolHeader: z.boolean().default(true),
  includeDraftWatermark: z.boolean().default(true),
  includeAnswerLines: z.boolean().default(false),
  includeMarkingSummary: z.boolean().default(true),
  footerNote: z.string().max(160).default("Prepared with TEACHER AI — Teacher review required before use."),
});
export type ExportPreferences = z.infer<typeof exportPreferencesSchema>;

export const teacherSettingsSchema = z.object({
  teacherName: z.string().min(1, "Teacher name is required.").max(100),
  schoolName: z.string().max(150).default(""),
  defaultBoard: z.string().min(1).max(60).default("CBSE"),
  defaultClass: z.string().min(1).max(30).default("Class 10"),
  academicYear: z.string().max(20).default("2026-27"),
  subjects: z.array(z.string().min(1).max(80)).min(1, "Select at least one subject."),
  preferredLanguage: languageSchema.default("English"),
  exportPreferences: exportPreferencesSchema,
});
export type TeacherSettings = z.infer<typeof teacherSettingsSchema>;

export const DEFAULT_TEACHER_SETTINGS: TeacherSettings = {
  teacherName: "Teacher",
  schoolName: "",
  defaultBoard: "CBSE",
  defaultClass: "Class 10",
  academicYear: "2026-27",
  subjects: ["Science", "Information Technology"],
  preferredLanguage: "English",
  exportPreferences: {
    pageSize: "A4",
    includeSchoolHeader: true,
    includeDraftWatermark: true,
    includeAnswerLines: false,
    includeMarkingSummary: true,
    footerNote: "Prepared with TEACHER AI — Teacher review required before use.",
  },
};

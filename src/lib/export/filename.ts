import { TeacherResource } from "../contracts/resource";

export function buildExportFilename(
  resource: TeacherResource,
  ext: "docx" | "pdf" | "json",
): string {
  const safeBase = resource.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  const typePrefix =
    resource.type === "question_paper"
      ? "question-paper"
      : resource.type === "answer_key"
        ? "answer-key"
        : "lesson-plan";
  return `${safeBase || typePrefix}.${ext}`;
}

/**
 * Extension seams documenting future modules and postponed infrastructure.
 *
 * Per current phase instructions:
 * - Database persistence is postponed (no Prisma, PostgreSQL, or MariaDB).
 * - Authentication is postponed until persistence is added.
 * - PaperCheck AI and ClassInsight AI are roadmap modules and are NOT implemented.
 */

export interface FutureModuleSpec {
  id: "papercheck_ai" | "classinsight_ai";
  name: string;
  tagline: string;
  status: "planned";
  prerequisites: string[];
  dataContractsReady: string[];
}

export const FUTURE_MODULES: FutureModuleSpec[] = [
  {
    id: "papercheck_ai",
    name: "PaperCheck AI",
    tagline: "AI-assisted evaluation of scanned or photographed student answer sheets with teacher approval.",
    status: "planned",
    prerequisites: [
      "Persistent database storage & teacher authentication",
      "Document/image processing and OCR pipeline",
      "Strict teacher-approval marking workflow",
    ],
    dataContractsReady: [
      "Stable question IDs on QuestionPaperDocument",
      "Question-wise marking points & maxMarks on AnswerKeyDocument",
    ],
  },
  {
    id: "classinsight_ai",
    name: "ClassInsight AI",
    tagline: "Question-wise performance analytics, topic-level learning gaps, and remedial lesson recommendations.",
    status: "planned",
    prerequisites: [
      "Teacher-entered or PaperCheck-approved assessment marks",
      "Privacy controls and anonymized student identifiers",
      "Validated analytics and reporting engine",
    ],
    dataContractsReady: [
      "Chapter, topic, difficulty, and cognitiveSkill tags on every QuestionItem",
      "Structured LessonUnit outcomes for remedial linkage",
    ],
  },
];

/**
 * Contract interface showing how a future database-backed repository can plug
 * into TEACHER AI without changing UI components, validators, AI orchestration,
 * or DOCX/PDF exporters. Intentionally has NO implementation in this phase.
 */
export interface ResourcePersistenceContract<TResource> {
  listByOwner(ownerId: string): Promise<TResource[]>;
  getById(ownerId: string, resourceId: string): Promise<TResource | null>;
  save(ownerId: string, resource: TResource): Promise<TResource>;
  remove(ownerId: string, resourceId: string): Promise<void>;
}

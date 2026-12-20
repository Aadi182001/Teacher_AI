# TEACHER AI — Technical Architecture

## Overview

TEACHER AI uses a **modular monolithic** Next.js App Router + TypeScript architecture designed so **database persistence, authentication, and future roadmap modules** can be added later without rewriting the UI, validation rules, AI orchestration, or document exporters.

```
src/
├── app/                          # Next.js App Router pages & server API routes
│   ├── api/
│   │   ├── health/route.ts       # Service health & secret-free AI provider status
│   │   ├── question-papers/
│   │   │   ├── generate/route.ts
│   │   │   └── regenerate/route.ts
│   │   ├── answer-keys/
│   │   │   ├── generate/route.ts
│   │   │   └── regenerate-item/route.ts
│   │   ├── lesson-plans/
│   │   │   └── generate/route.ts
│   │   └── export/
│   │       ├── docx/route.ts     # Binary .docx export
│   │       └── pdf/route.ts      # Binary .pdf export
│   ├── question-papers/          # List, new blueprint setup, [id] editor
│   ├── answer-keys/              # List, new linked setup, [id] editor
│   ├── lesson-plans/             # List, new schedule setup, [id] editor
│   ├── resources/page.tsx        # Session workspace (search/filter/import/export)
│   ├── settings/page.tsx         # Session defaults & export preferences
│   ├── layout.tsx                # Root layout + SessionWorkspaceProvider + AppShell
│   ├── page.tsx                  # Dashboard
│   └── globals.css               # Academic SaaS Bootstrap 5 customizations
├── components/
│   ├── layout/                   # AppShell, BootstrapClient
│   ├── common/                   # StatusBadges, AiStatusBanner, ValidationPanel, ExportActions, EmptyState
│   ├── question-paper/           # QuestionPaperSetupForm, QuestionPaperEditor
│   ├── answer-key/               # AnswerKeySetupForm, AnswerKeyEditor
│   └── lesson-plan/              # LessonPlanSetupForm, LessonPlanEditor
├── lib/
│   ├── contracts/                # Pure TypeScript + Zod DTOs (zero DB coupling)
│   ├── curriculum/               # Static pilot reference data (CBSE 9–10 Science & IT)
│   ├── validators/               # Deterministic business validation engines
│   ├── templates/                # Blank scaffolds & clearly labeled fictional demo drafts
│   ├── ai/                       # Server-only provider-independent AI orchestration
│   │   └── prompts/              # Versioned prompt builders (qp-v1, ak-v1, lp-v1)
│   ├── export/                   # Pure DOCX (`docx`) & PDF (`pdf-lib`) renderers
│   ├── workspace/                # Temporary in-memory React context + explicit JSON file I/O
│   ├── api/route-helpers.ts      # Shared typed API error handler
│   ├── architecture/
│   │   └── future-modules.ts     # Extension seams for DB, Auth, PaperCheck AI, ClassInsight AI
│   └── utils/                    # ID generation & formatting helpers
└── types/
    └── bootstrap.d.ts            # Type declaration for Bootstrap JS bundle
```

## Key Architectural Principles

### 1. Zero Database Coupling (Honest Session Mode)
- No database packages, schemas, migrations, or repositories exist in this phase.
- `SessionWorkspaceProvider` (`src/lib/workspace/session-store.tsx`) uses **pure in-memory React state** so nothing pretends to be permanently stored.
- A `beforeunload` warning protects teachers from accidentally refreshing away unsaved work.
- Teachers explicitly control file persistence via **DOCX**, **PDF**, and **Save JSON / Import JSON** (`src/lib/workspace/file-io.ts`).
- When a database is added later, only a persistence adapter implementing `ResourcePersistenceContract<TResource>` (`src/lib/architecture/future-modules.ts`) and authenticated server routes need to be plugged in.

### 2. Deterministic Allocation Engine & Validation Separate from AI
AI output is never trusted for arithmetic, timing, numbering, or blueprint allocation:
- **Question Paper Allocation Engine (`src/lib/blueprint/allocation-engine.ts`)**: Converts teacher blueprint requirements into a **fixed question slot plan** BEFORE calling Gemini (`qp-v3`). Uses a bounded exact branch-and-bound DFS solver (`findExactAssignment`) with a largest-first greedy + local relocate/swap fallback (`findNearestAssignment`) for non-integer targets.
  - **`either_or` pairs**: Allocated as a single effective-mark unit mirrored identically onto both alternative slots (same marks, difficulty, competency, and chapter).
  - **`attempt_k_of_n` sections**: Allocated as one homogeneous `(difficulty, competency)` group across all `N` questions so **every permitted student attempt route of K questions** yields the exact same distribution.
  - After AI fills the fixed slots, `comparePaperToAllocationPlan` records any echoed metadata drift transparently across **4 separated status layers**: `structural`, `allocation`, `blueprint`, and `academicReview` (`pending_teacher_review`).
- `validateQuestionPaperBlueprint` & `validateQuestionPaper` verify section totals, total marks after `attempt_k_of_n` / `either_or` choice rules, unequal OR pairs, blank questions, numbering sequence, and exact/near-duplicate questions (Jaccard token similarity).
- **Answer Key Rubric Engine (`src/lib/validators/answer-key-validator.ts`)**: Enforces all 12 deterministic checks (1-to-1 ID alignment, duplicate/orphan IDs, empty model answers allowing single-letter MCQ keys, exact `maxMarks` alignment, exact marking-point sums, no negative marks, case-based sub-question mark sums, numerical working & units completeness, diagram evaluation criteria, OR-pair marks equality, and source-question wording modification detection). Keeps `structural`/`alignment`/`rubricValid` strictly separate from `academicReview: "pending_teacher_review"`.
- `validateAnswerKey` verifies 1-to-1 question ID alignment with the source paper, `maxMarks` drift, marking-point sums, empty model answers, and open review flags.
- `validateLessonPlan` verifies lesson count vs. available periods, planned minutes vs. total budget, activity timing sums vs. lesson duration, date ranges, and required pedagogical fields.

Blocking errors prevent marking a draft as `Reviewed` and disable DOCX/PDF export until resolved.

### 3. Provider-Independent Server AI Pipeline
- All model API keys stay strictly on the server inside `.env.local` and are never returned to the browser.
- `src/lib/ai/config.ts` inspects `AI_PROVIDER` (`auto`, `gemini`, `openai`, `anthropic`) and reports a secret-free status via `GET /api/health`.
- `src/lib/ai/orchestrator.ts` runs: resolve config → call provider with timeout → extract JSON → Zod validate → at most one bounded repair retry → return typed data + traceable `GenerationMeta`.
- When no API key is configured, routes fail cleanly with HTTP `503` and `error.code = "AI_NOT_CONFIGURED"`.

### 4. Lesson Planner Intelligence (M4)
- **Deterministic Scheduling Engine (`src/lib/scheduling/lesson-scheduler.ts`):** Computes real calendar dates (including leap years), filters weekdays and school holidays, marks exam dates as `assessment`, distributes `revisionPeriods` and `practicalPeriods`, honours unequal `periodsPerDay` and `topicDurations`, tracks `pendingTopics` and `estimatedCompletionPct`, and never invents arbitrary dates when `startDate` or `month+year` is omitted.
- **Slot-Locked AI Pipeline (`lp-v2`):** `/api/lesson-plans/generate` validates schedule feasibility first (HTTP `400` if unfeasible), sends the fixed predetermined session schedule to Gemini, locks `sequence`, `dayLabel`, `scheduledDate`, `durationMinutes`, `sessionKind`, and `topic`, and runs a bounded 1-time deterministic repair pass for activity-sum or missing-field issues. `/api/lesson-plans/regenerate-session` regenerates selected `sessionIds[]` while preserving IDs and locked schedules.
- **5-Layer Deterministic Validator (`src/lib/validators/lesson-plan-validator.ts`):** Separates `scheduleValid`, `durationValid`, `topicCoverageValid`, `pedagogicalComplete`, and `academicReview: "pending_teacher_review"`.
- **Mode-Aware UI & Exports:** Supports `daily`, `weekly`, `monthly`, and `chapter_wise` modes with live pre-generation schedule preview, PDF/DOCX/TXT reference upload (`/api/reference-material/extract`), 5-layer editor status card, and DOCX/PDF exports with `Prepared By`, `Academic Year`, `sessionKind`, pending-topic banners, and M4 classroom detail fields.

### 5. Integration, Backup & Exhibition Demo Mode (M4.5)
- **Cross-Module Settings (`src/lib/contracts/settings.ts`):** Added `academicYear` alongside `schoolName`, `teacherName`, `defaultBoard`, `defaultClass`, `subjects`, and `preferredLanguage`. Reused automatically by Question Paper Maker, Answer Key Generator, and Lesson Planner.
- **QP → AK Handoff:** `QuestionPaperEditor` links directly to `/answer-keys/new?paperId=<id>` (preselecting that exact paper via `useSearchParams` wrapped in `Suspense`) and propagates both `schoolName` and `teacherName` into blank and linked Answer Keys without mutating the source paper.
- **Workspace Backup/Restore (`src/lib/workspace/file-io.ts`):** Supports exporting/restoring full multi-resource session backups (`format: "teacher-ai-workspace"`, `schemaVersion: 1`) as well as single-resource JSON exports (`teacher-ai-resource`), preserving `sourcePaperId` links across roundtrips.
- **Exhibition Demo Suite:** `createSampleDemoAnswerKey(paper, schoolName, teacherName)` pairs 1-to-1 with `createSampleDemoQuestionPaper` (18/18 questions, exact rubric sums, MCQ explanations, numerical working, diagram evaluation) and `createSampleDemoLessonPlan`. All demo items carry `origin: "sample_demo"` so live AI calls and sample demos are never confused.

### 6. Future Roadmap Readiness
- `PaperCheck AI`: every `QuestionItem` carries a stable `id`, and every `AnswerKeyItem` stores `sourceQuestionId`, `maxMarks`, and structured `markingPoints`.
- `ClassInsight AI`: every `QuestionItem` carries `chapter`, `topic`, `difficulty`, and optional `cognitiveSkill` tags, and `LessonUnit` captures structured learning outcomes.

## Environment Variables

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `AI_PROVIDER` | No | `auto` | Provider selection: `auto`, `gemini`, `openai`, or `anthropic` |
| `AI_TIMEOUT_MS` | No | `60000` | Server-side AI request timeout in ms (5000–180000) |
| `GEMINI_API_KEY` | Optional* | — | Google Gemini API key (server-side only) |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model ID |
| `OPENAI_API_KEY` | Optional* | — | OpenAI API key (server-side only) |
| `OPENAI_MODEL` | No | `gpt-4o-mini` | OpenAI model ID |
| `ANTHROPIC_API_KEY` | Optional* | — | Anthropic API key (server-side only) |
| `ANTHROPIC_MODEL` | No | `claude-3-5-sonnet-latest` | Anthropic model ID |

\* Configure at least one provider API key to enable live AI generation. All manual editing, sample demos, validation, and DOCX/PDF export work without any key.

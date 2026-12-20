# TEACHER AI — Implementation Plan (No-Database Build Phase)

**Source Specification:** `docs/TEACHER_AI_PRD.docx` (v1.0, 19 December 2026)  
**Phase Decision:** Database implementation and persistent authentication are explicitly **postponed** to a later phase.

## Scope Delivered in This Phase

1. **Application Foundation & Dashboard**
   - Next.js 15 App Router + TypeScript + Bootstrap 5 responsive shell.
   - Clean academic SaaS UI with desktop sidebar, mobile drawer, top status bar, and honest indicators for both **Temporary Session Mode (No DB)** and **Server AI Provider Status**.
   - Dashboard with quick actions for all three modules, live session stats, recent session items, fictional sample loaders, and future roadmap visibility.
   - Session Workspace (`/resources`) with search, type/status filter, sorting, rename, duplicate, archive, delete, and explicit **JSON Export / Import**.
   - Session Settings (`/settings`) for display name, school name (printed in exports), default board/class/subjects, language, and DOCX/PDF export preferences.

2. **Question Paper Maker** (`/question-papers`, `/question-papers/new`, `/question-papers/[id]`)
   - Curriculum-aware setup (pilot reference data: CBSE Classes 9 & 10, Science & Information Technology + custom topics).
   - Configurable section blueprint with question types (`mcq`, `very_short`, `short`, `long`, `case_based`, `numerical`, `diagram`) and choice rules (`none`, `either_or`, `attempt_k_of_n`).
   - Difficulty & optional Bloom's cognitive-skill mix percentages.
   - Live deterministic blueprint & paper validation (totals, section totals, choice group equality, numbering integrity, duplicate & near-duplicate detection).
   - Full editor with inline editing, reordering, add/delete, renumbering, per-question & per-section AI regeneration hooks, teacher approval toggle (`Draft` vs `Reviewed`), and one-click Answer Key creation.

3. **Answer Key Generator** (`/answer-keys`, `/answer-keys/new`, `/answer-keys/[id]`)
   - Strictly bound 1-to-1 to a real Question Paper in the current session (`sourcePaperId` + exact question IDs, numbering, text snapshot, and `maxMarks`).
   - Editable model answers, point-wise marking rubric rows (sum validated against `maxMarks`), partial-mark guidance, acceptable alternatives, numerical working fields (formula/steps/units/final answer), diagram label requirements (never fakes images), and ambiguity/review flags.
   - Per-question AI regeneration hook without replacing approved items.

4. **Lesson Planner** (`/lesson-plans`, `/lesson-plans/new`, `/lesson-plans/[id]`)
   - Supports `daily`, `weekly`, `monthly`, and `chapter_wise` modes.
   - Full lesson detail editor: objectives, outcomes, prior knowledge, key concepts, teaching steps, timed activities, resources, classroom questions, checks for understanding, formative assessment, homework, support adaptation, and challenge adaptation.
   - Deterministic period-fit & duration validation (warns/blocks when lessons exceed available periods, planned time exceeds budget, activity minutes overflow lesson duration, or date range is invalid).

5. **AI Integration Layer** (`src/lib/ai/`)
   - Provider-independent server-only orchestration supporting **Google Gemini**, **OpenAI**, and **Anthropic** via REST (`AI_PROVIDER=auto|gemini|openai|anthropic`).
   - Versioned prompt templates (`qp-v1`, `ak-v1`, `lp-v1`) with prompt-injection boundaries treating teacher reference notes as passive data.
   - Strict JSON extraction + Zod schema validation + single bounded repair retry.
   - Zero fake AI responses: returns typed HTTP `503 AI_NOT_CONFIGURED` with exact `.env.local` guidance when no API key is configured.

6. **Real Word (`.docx`) and PDF Document Generation** (`src/lib/export/`)
   - `docx` library generator for styled Word files with headers, metadata tables, section bars, OR dividers, optional answer lines, rubric tables, schedule overview tables, draft banners, and page numbering.
   - `pdf-lib` generator for print-ready PDFs with Unicode-to-WinAnsi symbol normalization (`Ω`, `×`, `−`, `²`, etc.), text wrapping, multi-page pagination, headers/footers, and `Page X of Y`.

## Explicitly Excluded (Postponed)

- PostgreSQL / MariaDB / XAMPP configuration.
- Prisma ORM installation, schema, migrations, or repositories.
- Persistent user registration/login/password reset.
- Fake local storage masquerading as a persistent database.
- `PaperCheck AI` (answer-sheet evaluation) and `ClassInsight AI` (class analytics).

## Recommended Next Milestone

1. Configure a live AI API key in `.env.local` and run end-to-end prompt quality evaluation across CBSE Classes 9–10 Science and IT sample inputs.
2. When ready for persistence, implement `ResourcePersistenceContract<TResource>` (`src/lib/architecture/future-modules.ts`) with PostgreSQL + Prisma and add real authentication (`Auth.js` or managed auth) + server-side ownership checks.
3. Add Marathi font embedding (e.g., Noto Sans Devanagari) for full Marathi PDF export support.
4. Keep `PaperCheck AI` and `ClassInsight AI` paused until the first three modules are verified in classroom pilot use.

# TEACHER AI — Development Log

## 2026-12-19 — Initial Build (No-Database Phase)

### Decisions & Scope Change
- Reviewed `docs/TEACHER_AI_PRD.docx` (v1.0) in full before designing architecture.
- Per project instructions, **completely excluded database implementation** (no PostgreSQL, MariaDB, XAMPP, Prisma, schemas, migrations, models, repositories, or DB connections).
- Avoided fake persistent storage (`localStorage` / hidden server JSON files). Implemented pure in-memory React session state with explicit user-triggered **DOCX**, **PDF**, and **JSON export/import**.
- Avoided fake authentication and fake AI responses. Unconfigured AI requests return typed HTTP `503 AI_NOT_CONFIGURED` with exact setup guidance.

### Completed Work
1. **Scaffold & Configuration:** Created Next.js 15 App Router + TypeScript + Bootstrap 5 + Bootstrap Icons + Zod + `docx` + `pdf-lib` + Vitest setup, `.env.example`, and `.gitignore`.
2. **Domain Contracts & Reference Data:** Created pure DTOs and Zod schemas (`src/lib/contracts/`), static CBSE Classes 9–10 Science & IT pilot reference data (`src/lib/curriculum/pilot-curriculum.ts`), and future roadmap/persistence extension seams (`src/lib/architecture/future-modules.ts`).
3. **Deterministic Validators:** Implemented blueprint/paper validator (including `either_or` and `attempt_k_of_n` choice arithmetic and Jaccard duplicate detection), 1-to-1 Answer Key validator, and Lesson Plan period/duration/date validator.
4. **AI Orchestration & API Routes:** Built provider-independent Gemini/OpenAI/Anthropic REST adapter, versioned prompts (`qp-v1`, `ak-v1`, `lp-v1`), bounded 1-retry JSON/schema repair pipeline, and 8 API route handlers (`/api/health`, `/api/question-papers/generate`, `/api/question-papers/regenerate`, `/api/answer-keys/generate`, `/api/answer-keys/regenerate-item`, `/api/lesson-plans/generate`, `/api/export/docx`, `/api/export/pdf`).
5. **Document Exporters:** Built real Word (`.docx`) and PDF (`pdf-lib` with WinAnsi-safe math symbol conversion) renderers for all three modules with headers, metadata grids, section bars, draft banners, marking tables, schedules, and page numbering.
6. **UI & All Three Module Workflows:** Built responsive Dashboard, Session Workspace, Settings, Question Paper Maker (setup + editor), Answer Key Generator (source-linked setup + editor), and Lesson Planner (setup + schedule + lesson editor).
7. **Templates:** Added blank blueprint/schedule/answer-key scaffold builders and clearly labeled fictional sample demos (`origin: "sample_demo"`) so every workflow can be exercised without an AI key.
8. **Testing:** Added 4 Vitest suites covering validators, AI orchestrator, DOCX/PDF exporters, and API route error handling.

### Known Limitations / Incomplete Items
- **No database or authentication** (postponed by design).
- **Live AI API calls not tested against a real external key** because no provider API key is configured in this environment.
- **Marathi PDF export** uses standard Helvetica (WinAnsi), which does not embed Devanagari glyphs; Marathi generation and DOCX export work, while Marathi PDF rendering requires embedding a Unicode Devanagari font in a later phase.
- **PaperCheck AI & ClassInsight AI** are intentionally not implemented (roadmap only).
- `npm.cmd install` reported 6 audit notices in transitive dev/upstream dependencies (not force-upgraded to avoid breaking changes).

## 2026-12-19 — M1.5 Verification, PDF Visual QA & Bug Fixes

### Verified
- Started dev server (`http://localhost:3000`); all 12 routes returned HTTP 200 without SSR errors.
- Confirmed no AI API key is configured (`env.local` absent; `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY` unset); verified `GET /api/health` and all 5 AI endpoints return honest HTTP `503 AI_NOT_CONFIGURED` (and HTTP `400 VALIDATION_ERROR` on invalid input) without leaking credentials.
- Generated and inspected real `.docx` and `.pdf` exports for Question Paper, Answer Key, and Lesson Plan (`Life Processes`), rendering PDF pages to PNG via PyMuPDF for visual review.
- Added `tests/m15-scenarios.test.ts` covering the 30-mark CBSE Class 10 Science (`Life Processes`) blueprint + internal OR choice + linked Answer Key + all 4 Lesson Planner modes + all remaining AI endpoint error codes.

### Bugs Found & Fixed
1. **PDF subscript/superscript stripping (High):** `toPdfSafeText` in `src/lib/export/pdf-exporter.ts` stripped Unicode chemical subscripts (`₀–₉`) and powers (`⁸`, etc.), turning `6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂` into `6CO + 6H O -> C H O + 6O ` and `3 × 10⁸ m/s` into `3 x 10 m/s`. Added complete mappings for subscripts, superscripts, and common math symbols (`µ`, `≈`, `∝`, `√`, `∞`, `Δ`, `λ`, `θ`, `π`).
2. **Orphaned section bars, table headers & headings in PDF/DOCX (Medium):** Added `minFollowingSpace` checks and question-block height estimation in `pdf-exporter.ts`, plus `keepNext: true` on section/item/list headings in `docx-exporter.ts`.
3. **Missing school name header in Answer Key & Lesson Plan exports (Low):** Added `schoolName` title block rendering when `includeSchoolHeader` is enabled across both PDF and DOCX exporters.
4. **Inconsistent Section D OR wording in sample demo paper (Low):** Updated `question-paper-templates.ts` to say `Attempt Q16 and either Q17 or Q18.` matching actual printed question numbers.
5. **Mobile sticky panel & topbar pill overflow (Low/Medium):** Scoped `.tai-sticky-panel` `position: sticky` to `@media (min-width: 992px)` in `src/app/globals.css`, and added `text-truncate` + `maxWidth: "46vw"` on the topbar AI pill in `src/components/layout/AppShell.tsx`.

### Not Executed in This Session
- **Live Chrome interactive/viewport visual testing** was blocked because Chrome remote debugging was not active (`DevToolsActivePort` missing). Enable `chrome://inspect/#remote-debugging` in Chrome to run interactive browser checks at `1366×768`, `768×1024`, and `390×844`.
- **Live external AI generation** was not executed because no API key is configured.

## 2026-12-19 — M1.6 Live Gemini AI Generation & Export Verification

### Live AI Provider Discovery & Fix
- Configured `GEMINI_API_KEY` in `.env.local` (never logged or committed).
- First live call returned HTTP `404` because `gemini-2.5-flash` is retired for new keys; queried live `models.list` and updated default Gemini model to `gemini-3.5-flash-lite` in `src/lib/ai/config.ts`, `.env.example`, and `.env.local`.

### Live Generation Results (`gemini-3.5-flash-lite`)
1. **Question Paper Maker (CBSE Class 10 Science — Life Processes, 40 marks, 20/60/20 difficulty):** HTTP `200` in `7.7s` (`retried: false`), `isValid: true`, `hasWarnings: false`, exact `40/40` marks, `22` questions (Q1–Q22), proper internal OR pairs (`Section D-OR-1`, `Section E-OR-1`, `Section E-OR-2`), zero key leakage.
2. **Answer Key Generator (linked to actual 22-question paper):**
   - First attempt returned HTTP `502 AI_OUTPUT_INVALID` (`items.16.markingPoints.1.marks: Required`) — confirmed strict schema rejection and bounded repair retry in production.
   - Strengthened `answer-key-prompt.ts` to mandate both `point` and numeric `marks` on every marking point and raised `maxTokens` to `16384`.
   - Second live run succeeded: HTTP `200` in `28.3s` (`retried: true` — repair retry fired and fixed the schema live!), `isValid: true`, `hasWarnings: false`, `22/22` items linked 1-to-1 with `maxMarks` and marking-point sums matching exactly.
3. **Lesson Planner (Chapter-Wise, Class 10 Science — Life Processes, 6 × 40 min):** HTTP `200` in `11.9s` (`retried: false`), `isValid: true`, `hasWarnings: false`, `240/240 min` exact budget fit across 6 periods.

### Bugs Discovered & Fixed in M1.6
1. **Retired default Gemini model (`gemini-2.5-flash` → `gemini-3.5-flash-lite`):** Updated in `src/lib/ai/config.ts`, `.env.example`, `.env.local`.
2. **Answer Key `Formula: N/A` / `Final Answer: C N/A` artifacts on non-numerical MCQs:** Stripped `numericalWorking` on non-numerical questions in `generate`/`regenerate-item` API routes and guarded both `docx-exporter.ts` and `pdf-exporter.ts` against `"N/A"` placeholders.
3. **Lesson Planner invented past dates (`2023-10-01`) when `startDate` omitted:** Updated `lesson-plan-prompt.ts` to instruct the model to omit `scheduledDate` when no start date is supplied.
4. **Answer Key large-paper prompt/token headroom:** Strengthened `markingPoints` requirement in `answer-key-prompt.ts` and increased `maxTokens` from `8192` to `16384` in `src/app/api/answer-keys/generate/route.ts`.

### Audit Findings Requiring Teacher Review
- **Difficulty tag drift:** Requested `20/60/20` (easy/medium/hard); generated paper tagged `3 easy (14%)`, `10 medium (45%)`, `9 hard (41%)`.
- **NCERT syllabus note (Q22b):** Hemodialysis (artificial kidney) appears in the enrichment box in rationalized NCERT Class 10 Science; teachers should verify against their latest CBSE circular.
- **Physiology wording precision (Q6):** "not reabsorbed... under normal conditions" aligns with Class 10 textbook simplification for urea, though teachers may refine wording.
- **`teacherName` in Settings:** Confirmed no hardcoded fictional school or teacher name exists anywhere in `src/` (only input placeholder in `settings/page.tsx`). `schoolName` renders in headers/titles; `teacherName` currently appears in the app UI (sidebar/dashboard) and is not printed inside exported DOCX/PDF metadata.

## 2026-12-19 — M2 Question Paper Maker Intelligence

### Implemented
- **Extended Blueprint Contracts (`src/lib/contracts/question-paper.ts`):** Added competency-based mix (`knowledge`, `understanding`, `application`, `analysis`, `case_based`), optional question-type percentage targets, `teacherName`, `expectedQuestionCount`, and `referenceFiles` metadata (`pdf`/`docx`/`txt`).
- **Editable Starter Presets (`src/lib/templates/question-paper-templates.ts`):** Added `20`, `30`, `40`, and `80` mark starter layouts (explicitly not claimed as official board patterns).
- **Deterministic Blueprint Compliance Engine (`src/lib/validators/question-paper-validator.ts`):**
  - Calculates difficulty, question-type, and competency distributions strictly on **effective attemptable marks** (`getEffectiveAttemptableQuestions`).
  - Enforces equal marks **and** equivalent difficulty classification inside `either_or` choice groups.
  - Checks missing expected questions, chapter coverage, out-of-scope chapters, and subject/question-type suitability warnings.
  - Exposes `computePaperBlueprintReport(paper)` with explicit pass/warning/fail checklist rows.
- **Reference Material Upload (`src/app/api/reference-material/extract/route.ts`):** Added `.txt`, `.docx` (`jszip`), and `.pdf` (`unpdf`) text extraction (5 MB cap, 12,000-char limit, passive data fencing).
- **Gemini Prompt `qp-v2` & Bounded Correction (`src/lib/ai/prompts/question-paper-prompt.ts`, `src/app/api/question-papers/generate/route.ts`):** Passes effective-marks difficulty/competency budgets and performs at most ONE targeted correction pass when deterministic blueprint checks fail, keeping whichever draft achieves higher compliance.
- **Guided Wizard, Compliance Panel & Exports:** Upgraded `QuestionPaperSetupForm.tsx` into a 4-stage pre-generation wizard (Basic Info → Chapters & Notes → Blueprint → Review & Generate), added `BlueprintCompliancePanel.tsx` and per-question competency editor in `QuestionPaperEditor.tsx`, and added `Prepared By` (`teacherName`) + `Attempt any K of N` labels to DOCX/PDF exporters.
- **Tests:** Added `tests/m2-blueprint.test.ts` covering 20/30/40/80-mark presets, effective-marks OR calculation, OR-pair difficulty mismatch, competency/type sums, chapter coverage, unsuitable subject warnings, preserved question IDs, and reference upload validation.

## 2026-12-19 — M2.1 Live Gemini Verification & Rounding/Correction Refinements

### Live Gemini (`gemini-3.5-flash-lite`, `qp-v2`) Results
- **Test 1 (30M, Life Processes, 20/60/20, no ref):** HTTP `200` in `6.9s` (`retried: false`). Exact `30/30` marks, OR equality passed, chapter coverage passed. Difficulty: Easy `4m (13.3%)`, Medium `17m (56.7%)`, Hard `9m (30% — close)`.
- **Test 2 (40M, Life Processes, 20/60/20, run 1):** HTTP `200` in `25.5s` (`retried: true`, `qp-v2-correct`). Exact `40/40` marks, OR equality passed. Difficulty: Easy `8m (20% exact)`, Medium `16m (40%)`, Hard `16m (40%)` — validator honestly flagged `isBlueprintCompliant: false`.
- **Test 2 (40M, delta re-test with explicit mark deltas):** HTTP `200` in `14.9s` (`retried: true`). Exact `40/40` marks, Knowledge `20% exact`. Difficulty over-corrected to Easy `8m (20% exact)`, Medium `32m (80%)`, Hard `0m (0%)` — honestly flagged `isBlueprintCompliant: false`.
- **Test 3 (Reference Material — TXT, DOCX, PDF extraction):** All 3 formats extracted cleanly via `/api/reference-material/extract` (`438`, `249`, `257` chars). Live `20M` generation with TXT reference (containing an embedded prompt injection asking for football questions): `INJECTION=false`, grounded in desert plant / guard cell notes, **exact `20% / 60% / 20%` (`4m / 12m / 4m`)** difficulty match!
- **Test 7 (Export of edited 30M + 40M papers):** Both DOCX and PDF included `Verification Teacher` (`Prepared By`), `Model Verification School`, and `[EDITED BY TEACHER]` edit marker cleanly.

### Refinements Made in M2.1
- **Exact vs. Rounding/Tolerance UI (`question-paper-validator.ts`, `BlueprintCompliancePanel.tsx`):** Added `matchKind` (`exact` | `rounding` | `close` | `violated` | `info`), `targetMarksExact`, and `isExactIntegerTarget` so `0%` exact matches are clearly distinguished from rounding deviations (e.g., `5%` of `30m` = `1.5m`) and tolerance bands.
- **Arithmetic Deltas in Correction Prompt (`question-paper-prompt.ts`, `generate/route.ts`):** Added explicit effective-marks deltas per difficulty/competency category to `buildBlueprintCorrectionPrompt`.
- **Automated Verification (`tests/m21-verification.test.ts`):** Added tests for exact vs. rounding vs. non-integer targets, live editor revalidation on manual edits/reordering, and deterministic mocked correction-loop execution (`fetch` called twice, better draft kept, teacher requirements preserved).

## 2026-12-20 — M2.2 Deterministic Blueprint Allocation Engine

### Architecture Change
- Created `src/lib/blueprint/allocation-engine.ts` implementing an exact bounded DFS subset-partition solver + deterministic greedy/relocate/swap nearest-feasible fallback.
- Enforced route-invariant internal choices: `either_or` pairs mirror identical `(marks, difficulty, competency, chapter)`; `attempt_k_of_n` sections assign one homogeneous `(difficulty, competency)` classification across all `N` questions.
- Upgraded `src/lib/ai/prompts/question-paper-prompt.ts` to **`qp-v3`** (fixed slot plan — AI generates content only and echoes predetermined slot metadata unchanged).
- Updated `src/app/api/question-papers/generate/route.ts` to check feasibility **before** calling Gemini, record any AI slot drift transparently (`allocationDeviations`), lock slot metadata to the approved plan, and return **4 separated status layers** (`structural`, `allocation`, `blueprint`, `academicReview`).
- Upgraded `QuestionPaperSetupForm.tsx` (pre-generation Deterministic Slot Allocation Preview with expandable slot table) and `BlueprintCompliancePanel.tsx` (4-layer status summary + exact/rounding/close/off-target labels).
- Updated `createBlankQuestionPaperFromInput` to populate manual blank papers directly from the deterministic allocation plan.

### Live Gemini (`gemini-3.5-flash-lite`, `qp-v3`) Verification Results
- **30M Life Processes (`20/60/20` difficulty + `20/35/25/15/5` competency):** HTTP `200` in `8.3s` (`retried: false`), `structural: pass`, `allocation: pass (0 deviations)`, `blueprint: pass`, `academicReview: pending_teacher_review`. Difficulty: **6m (20% exact) / 18m (60% exact) / 6m (20% exact)**. Competency (non-integer targets `10.5/7.5/4.5/1.5m`): **6m exact / 11m / 8m / 4m / 1m (rounding)**.
- **40M Life Processes (`20/60/20` difficulty + `20/35/25/15/5` competency):** HTTP `200` in `9.0s` (`retried: false`), `structural: pass`, `allocation: pass (0 deviations)`, `blueprint: pass`, `issues: []`. Difficulty: **8m (20% exact) / 24m (60% exact) / 8m (20% exact)**. Competency: **8m (20% exact) / 14m (35% exact) / 10m (25% exact) / 6m (15% exact) / 2m (5% exact)**.

### Automated Tests
- Added `tests/m22-allocation.test.ts` (10 tests). All **8 test files, 43 / 43 tests** passed.

## 2026-12-20 — M3 Answer Key Generator Intelligence

### Implemented
- **Extended Contracts (`src/lib/contracts/answer-key.ts`):** Added M2.2 metadata snapshots (`difficulty`, `competency`, `chapter`), `teacherName`, `commonMistakes`, `keywords`, `assessmentCriteria`, `mcqExplanation`, `subQuestionAnswers` (case-based), extended `numericalWorking` (`givenValues`, `requiredQuantity`, `substitution`), and structured `diagramEvaluation`.
- **12-Rule Deterministic Rubric Engine (`src/lib/validators/answer-key-validator.ts`):** Added negative-mark blocking, case-based sub-question sum validation, numerical completeness/units warnings, diagram evaluation warnings, OR-pair marks equality, orphan ID blocking, and per-question `SOURCE_QUESTION_MODIFIED` wording-drift detection. Kept `alignmentValid` / `rubricValid` separate from `academicReview: "pending_teacher_review"`.
- **Upgraded AI Pipeline (`ak-v2`):** Strengthened `answer-key-prompt.ts` for all 7 question types, added bounded 1-time deterministic rubric repair pass in `api/answer-keys/generate/route.ts`, added scoped regeneration (`full` | `answer` | `rubric`) in `regenerate-item/route.ts`, and added `regenerate-section/route.ts`.
- **Editor & Exports:** Grouped `AnswerKeyEditor.tsx` by section with `Regen Section`, `Regen Answer`, `Regen Rubric`, separated status panel, and type-specific editors (MCQ explanation, case-based sub-questions, extended numerical working, diagram evaluation, keywords, common mistakes). Updated DOCX and PDF exporters with `Prepared By`, `OR` dividers, and all M3 fields.

### Live Gemini (`gemini-3.5-flash-lite`, `ak-v2`) Results
- **40M Life Processes (linked to M2.2 generated paper):** HTTP `200` in `40.2s` (`retried: true`). **`22/22` items aligned**, **`22/22` exact rubric sums**, **`8/8` MCQ explanations**, **`2/2` diagram evaluations**, **`22/22` common mistakes & keywords**, zero key leaks.
  - **Bug caught & fixed:** Single-letter MCQ answers (`"A"`, `"B"`, etc.) were falsely flagged as `EMPTY_MODEL_ANSWER` by `length < 2`, causing an unnecessary repair retry. Fixed check in `answer-key-validator.ts` to allow `length >= 1` for `mcq`.
- **30M Life Processes:** Returned transient Google Gemini `HTTP 503 UNAVAILABLE` ("high demand") on both attempts — confirmed clean error handling with zero fake output.
- **Exports:** Verified `m3_ak_40M.docx` (`23,917 bytes`, `23` tables) and `m3_ak_40M.pdf` (`30,866 bytes`, `9` pages) contain `MODEL VERIFICATION SCHOOL`, `Verification Teacher`, `MCQ Explanation`, `Why other options are incorrect`, `Required Labels`, `OR (Alternative Question)`, and `Common Student Mistakes`, with zero `Formula: N/A` and zero key leaks.

### Automated Tests
- Added `tests/m3-answer-key.test.ts` (6 tests). All **9 test files, 49 / 49 tests** passed.

## 2026-12-20 — M4 Lesson Planner Intelligence

### Implemented
- **Extended Contracts (`src/lib/contracts/lesson-plan.ts`):** Added `teachingMethodSchema`, `studentLevelSchema`, `sessionKindSchema`, `topicDurationSchema`, optional M4 `LessonUnit` fields (`sessionKind`, `topic`, `methodology`, `explanation`, `teacherActivities`, `studentActivities`, `classroomInteraction`, `revisionPoints`, `shortPeriodAlternative`, `longPeriodAlternative`), extended `LessonPlanInput`/`LessonPlanDocument` (backward-compatible), and `regenerateLessonSessionRequestSchema` / `aiLessonSessionsResponseSchema`.
- **Deterministic Scheduling Engine (`src/lib/scheduling/lesson-scheduler.ts`):** Pure scheduler handling `daily`, `weekly`, `monthly`, and `chapter_wise` modes, leap-year calendar accuracy, weekday filtering, unequal `periodsPerDay`, `holidays`, `examDates`, `revisionPeriods`, `practicalPeriods`, unequal `topicDurations`, `pendingTopics`, `estimatedCompletionPct`, and zero invented dates.
- **5-Layer Validator (`src/lib/validators/lesson-plan-validator.ts`):** Separates `scheduleValid`, `durationValid`, `topicCoverageValid`, `pedagogicalComplete`, and `academicReview: "pending_teacher_review"`, adding `HOLIDAY_SCHEDULED`, `INVALID_SESSION_DATE`, `DUPLICATE_SESSION_SEQUENCE`, `TOTAL_DURATION_UNDERUSED`, `MISSING_OUTCOMES`, and `UNCOVERED_TOPICS`.
- **Slot-Locked AI Pipeline (`lp-v2`):** Upgraded `src/lib/ai/prompts/lesson-plan-prompt.ts` and `src/app/api/lesson-plans/generate/route.ts` to lock schedule metadata before/after Gemini generation with a bounded 1-time repair pass. Added `src/app/api/lesson-plans/regenerate-session/route.ts` for session-level regeneration preserving IDs and locked schedule metadata.
- **Templates, Setup Form, Editor & Exports:** Updated `src/lib/templates/lesson-plan-templates.ts` to use `buildDeterministicLessonSchedule` (removing `buildDefaultDates`), rebuilt `LessonPlanSetupForm.tsx` with mode-aware fields, PDF/DOCX/TXT reference upload, and live deterministic schedule preview, upgraded `LessonPlanEditor.tsx` with the 5-layer quality card, M4 editors, and `Regen Session` / `Regen All`, and enriched DOCX/PDF Lesson Plan exporters with `Prepared By`, `Academic Year`, `sessionKind`, `pendingTopics`, `estimatedCompletionPct`, and M4 detail fields.

### Live Gemini (`gemini-3.5-flash-lite`, `lp-v2`) Results
- **Daily** (Class 10 Science – Life Processes – Nutrition, 40 min): HTTP `200` in `4.1s`, `retried: false`, `1/1` session, `40/40 min` exact activity sum, `undatedAll: true`, `shortPeriodAlternative`/`longPeriodAlternative` populated, all 4 deterministic layers valid, `issueCodes: []`.
- **Weekly** (Life Processes, Mon–Fri from `2027-01-04`, holiday `2027-01-06`, 4 × 40 min): HTTP `200` in `8.7s`, `retried: false`, holiday excluded (`2027-01-04`, `05`, `07`, `08`), `160/160 min`, all `4/4` activity sums `40/40 min`, all 4 deterministic layers valid, `issueCodes: []`.
- **Monthly** (Jan 2027, Mon–Fri, holiday `2027-01-26`, exam `2027-01-29`, 2 periods/week, 6 × 40 min, 1 practical + 1 revision): HTTP `200` in `11.9s`, `retried: false`, exact kinds `[instruction×4, practical, revision]`, `240/240 min`, all `6/6` activity sums `40/40 min`, no holidays/weekends scheduled, all 4 deterministic layers valid, `issueCodes: []`.
- **Chapter-Wise** (Life Processes, 6 × 40 min, 1 revision): HTTP `200` in `12.3s`, `retried: false`, `undatedAll: true`, `240/240 min`, all `6/6` activity sums `40/40 min`, all 4 deterministic layers valid, `issueCodes: []`.
- **Regenerate Session** (`/api/lesson-plans/regenerate-session` on daily session 1): First call hit transient Gemini `502` (upstream error); retry returned HTTP `200` preserving session ID and locked `40 min` duration, zero key leaks.
- **Exports:** Inspected live DOCX & PDF outputs for all 4 modes via `python-docx` and `pymupdf` (`daily`: 2 PDF pages / 3 DOCX tables; `weekly`: 6p / 6t; `monthly`: 8p / 8t; `chapter_wise`: 8p / 8t). Confirmed school name, `Test Teacher`, `2026-27`, `Shorter Period Alternative`, and `Page 1 of N` footers render in every export.

### Automated Tests
- Added `tests/m4-lesson-plan.test.ts` (12 tests). All **10 test files, 62 / 62 tests** passed.

## 2026-12-20 — M4.5 Integration, UX & Exhibition Readiness

### Implemented
- **Cross-Module Settings (`academicYear` & `teacherName`):** Added `academicYear` (default `"2026-27"`) to `TeacherSettings` and `SettingsPage`, wired it into `QuestionPaperSetupForm` and `LessonPlanSetupForm`, and fixed missing `teacherName` propagation in both `QuestionPaperEditor.handleCreateAnswerKey` and `AnswerKeySetupForm.handleCreateBlank`.
- **QP → AK Direct Handoff:** Added a `Generate Answer Key` link inside `QuestionPaperEditor` pointing to `/answer-keys/new?paperId=<id>`, and updated `AnswerKeySetupForm` (wrapped in `<Suspense>` inside `answer-keys/new/page.tsx`) to preselect the linked source paper automatically.
- **Exhibition Demonstration Suite:** Added `createSampleDemoAnswerKey(paper, schoolName, teacherName)` (`src/lib/templates/answer-key-templates.ts`) covering all 18 questions of the 40-mark demo paper with exact marking-point sums, MCQ explanations, numerical working, and diagram evaluation, tagged `origin: "sample_demo"`. Upgraded Dashboard (`src/app/page.tsx`) with `Continue Editing`, `Load Exhibition Demo Suite`, and a 4-step Guided Exhibition Walkthrough card (zero API key required).
- **Resource Library Backup & Restore:** Upgraded `src/lib/workspace/file-io.ts` to export and restore multi-resource workspace backups (`teacher-ai-workspace` envelope) alongside single-resource JSON files while preserving `sourcePaperId` links. Upgraded `src/app/resources/page.tsx` with explicit session-only storage banner, `Backup All (N)`, and descriptive per-row summaries.

### Outstanding M3 Verification Retry (30-Mark Answer Key)
- Retried live `POST /api/answer-keys/generate` using the actual M2.2 30-mark Life Processes paper (`16` questions, `30` marks, `gemini-3.5-flash-lite`, `ak-v2`).
- **Result:** HTTP `200` on attempt 1 (`35.8s`, `retried: true`), **`16/16` items aligned 1-to-1**, **`16/16` exact marking-point sums**, **`4` OR-choice alternative items preserved**, `alignmentValid: true`, `rubricValid: true`, `isValid: true`, `issueCodes: []`, `academicReview: "pending_teacher_review"`, zero key leaks.
- **Exports:** `ak_30M_retry.docx` (`21,071 B`, `17` tables) and `ak_30M_retry.pdf` (`24,156 B`, `7` pages).

### Automated & Route Verification
- Verified HTTP `200` on all 9 UI routes (`/`, `/question-papers`, `/question-papers/new`, `/answer-keys`, `/answer-keys/new`, `/lesson-plans`, `/lesson-plans/new`, `/resources`, `/settings`).
- Added `tests/m45-integration.test.ts` (6 tests).
- **Responsive Browser QA:** Chrome DevTools MCP failed to connect (`DevToolsActivePort` ENOENT — remote debugging not enabled in Chrome at `chrome://inspect/#remote-debugging`); no live viewport overflow readings were recorded.

## 2026-12-20 — M4.6 Final Exhibition Validation

### Implemented & Hardened
- **Collision-Safe JSON Import (`src/lib/workspace/file-io.ts`, `src/app/resources/page.tsx`):** Added `reconcileImportedResources(existing, imported)` so importing backups while matching IDs exist **never silently overwrites** existing items — colliding IDs are assigned fresh IDs labelled `(Imported Copy)` and intra-batch `sourcePaperId` links are remapped cleanly.
- **UI Polish from Visual Screenshot Inspection:** Fixed `Manage workspace →` arrow wrapping on `390×844` mobile in `src/app/page.tsx` (`text-nowrap flex-shrink-0`) and shortened `Preferred Language` `<option>` labels in `src/app/settings/page.tsx` (`English (Pilot)`, `Marathi (DOCX OK)`) to eliminate right-edge truncation on desktop.
- **Exhibition Runbook:** Added `docs/EXHIBITION_RUNBOOK.md` covering startup, AI status checks, offline demo suite, 5–8 minute presenter script, live generation steps, document downloads, backup/restore, and Gemini outage fallback.

### Isolated Playwright Browser QA & Screenshots (`playwright-core` in scratch dir)
- Executed against pre-installed Chromium binary (`chromium-1255`) with zero changes to `package.json`.
- **Responsive Overflow Check (`18/18` passed):** Desktop `1366×768`, Tablet `768×1024`, and Mobile `390×844` across `/`, `/question-papers/new`, `/answer-keys/new`, `/lesson-plans/new`, `/resources`, and `/settings` all reported `overflow: false` (`scrollWidth === innerWidth`). Mobile navigation drawer opened/closed cleanly.
- **11-Step Exhibition Demo Suite E2E:** Passed — loaded 3 linked `Sample Demo Data` items, edited QP title, noticed live Answer Key stale-source banner, downloaded all 6 DOCX/PDF exports, saved workspace backup JSON, confirmed collision-safe duplicate import (`3 → 6` rows without overwriting), confirmed invalid JSON rejection alert, cleared workspace (`emptyVisible: true`), restored backup (`3` rows, edited title intact), and saved Settings (`Academic Year`). `PAGE_ERRORS: 0`; 1 desktop `404` console log (missing `/favicon.ico`).

### Live AI Demo & Export Inspection
- **Exports:** `demo_qp_edited` (2p PDF A4 / 19 DOCX tables, edited title present), `demo_ak` (6p PDF A4 / 19 DOCX tables), `demo_lp` (3p PDF A4 / 5 DOCX tables) — all confirmed `595.3 × 841.9 pt` A4, `DRAFT` banner, `Page 1 of N`, and `Teacher` metadata.
- **Live AI (zero key leaks):** 30M Science QP (`HTTP 200`, `6.0s`, `retried: false`, `16` Qs, `30` marks, valid), Linked AK (`HTTP 200`, `18.3s`, `retried: false`, `16/16` aligned & exact rubrics, valid), Chapter-Wise LP (`HTTP 200`, `20.8s`, `retried: true`, `4` sessions / `160` min, all 4 deterministic checks valid).

### Marathi PDF Investigation
- Confirmed `C:\Windows\Fonts` contains proprietary Microsoft Devanagari fonts (`Nirmala.ttf`, `mangal.ttf`) which must not be bundled, no open-source `NotoSansDevanagari` is installed locally, and `@pdf-lib/fontkit` is not installed. More importantly, `pdf-lib` lacks OpenType Indic GSUB/GPOS shaping (HarfBuzz), so embedding a raw Devanagari TTF would produce broken matras/conjuncts. Kept `English` as PDF-verified pilot and labelled `Marathi (DOCX OK)` honestly (future fix: Chromium HTML→PDF or headless LibreOffice DOCX→PDF).

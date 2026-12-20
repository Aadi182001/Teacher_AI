# TEACHER AI — Exhibition Runbook (5–8 Minute Demo)

This runbook guides presenters through a smooth, reliable live exhibition demonstration of **TEACHER AI** (Milestones M0–M4.6). All three core modules work both **offline via the Exhibition Demo Suite** and **online with live Gemini AI generation**.

> **Important Honesty Reminder:** This build uses temporary in-memory session storage (no database, no authentication). Sample Demo items are explicitly labelled **Sample Demo Data** and must never be presented as live AI output.

---

## 1. Starting TEACHER AI

Open Windows PowerShell in `d:\Projects\Teacher_AI`:

```powershell
# Development mode (auto-reloads edits)
npm.cmd run dev

# OR Production mode (recommended for exhibition — faster & hides Next.js dev badge)
npm.cmd run build
npm.cmd run start
```

Open **http://localhost:3000** in Google Chrome or Microsoft Edge.

---

## 2. Checking AI Configuration

- Look at the top-right status pill:
  - **Green (`AI Ready: gemini`):** Live AI generation is connected via `.env.local` on the server (API key is never sent to the browser).
  - **Grey (`AI Key Not Set`):** Live AI generation is unavailable, and all API routes will honestly return HTTP `503`. You can still run the entire **Exhibition Demo Suite** without an API key.
- Full health endpoint check: open `http://localhost:3000/api/health` or visit **Settings → Server AI Integration Status → Refresh**.

---

## 3. Loading Exhibition Demo Data (Zero API Key Needed)

1. From the **Dashboard** (`/`), click **Load Exhibition Demo Suite** (or **Load Full Demo Suite (No API Key Needed)** in the Exhibition Walkthrough card).
2. You are taken to **Session Workspace** (`/resources`) containing **3 linked resources**, each tagged **`Sample Demo Data`**:
   - **Question Paper:** *Sample Periodic Test — Light & Electricity (40 Marks)* (`18` questions, `4` sections, internal OR pair in Section D)
   - **Answer Key:** *Sample Periodic Test — Light & Electricity (40 Marks) — Sample Answer Key* (`18/18` aligned answers, exact rubric totals, MCQ explanations, step-by-step numericals, ray-diagram evaluation)
   - **Lesson Plan:** *Sample Chapter Plan — Ohm's Law & Circuits (3 Periods)* (`3` sessions × `40 min` = `120 min`)

---

## 4. Suggested 5–8 Minute Exhibition Sequence

| Time | Step | Talking Point |
| --- | --- | --- |
| **0:00–1:00** | **Dashboard** (`/`) | Show the 3 core modules, honest **Temporary Session · No DB** & AI status pills, and planned roadmap (*PaperCheck AI*, *ClassInsight AI*). |
| **1:00–2:30** | **Question Paper Maker** | Open the sample 40-mark paper. Point out section arithmetic, internal OR pair (`Q17` / `Q18`), **Blueprint Compliance Panel**, and edit one question to show live revalidation. |
| **2:30–4:00** | **Answer Key Generator** | Open the linked Answer Key. Show **1-to-1 question ID alignment**, exact marking-point sums, numerical working (`Given / Formula / Substitution / Unit`), diagram labels, and `SOURCE_QUESTION_MODIFIED` drift detection if the question paper changes. |
| **4:00–5:30** | **Lesson Planner** | Open the sample 3-period plan (or `/lesson-plans/new` to showcase the **Daily / Weekly / Monthly / Chapter-Wise** modes and deterministic pre-generation schedule preview with holidays/exams). Highlight the **5-Layer Quality Check** card. |
| **5:30–6:30** | **Document Exports** | Click **DOCX** and **PDF** on any resource. Open the downloaded files to show school header, `Prepared By`, `Academic Year`, page numbering, tables, math symbols (`Ω`, `CO₂`, `10^8`), and `DRAFT` banner. |
| **6:30–8:00** | **Backup & Restore** | Open **Session Workspace** (`/resources`). Click **Backup All (3)** to save a single `.json` backup, then show **Import JSON** restoring all linked resources (collision-safe — duplicate IDs import as copies without overwriting). |

---

## 5. Generating a Live Question Paper (Optional Live AI Demo)

1. Go to **Question Papers → Create Question Paper** (`/question-papers/new`).
2. **Step 1:** Choose `CBSE`, `Class 10`, `Science`, `30 Marks`, `60 min`, `English`.
3. **Step 2:** Select **Life Processes** (optionally attach a `.txt`, `.docx`, or text-based `.pdf` chapter note).
4. **Step 3:** Choose the **30 Marks** preset; set Easy `20%`, Medium `60%`, Difficult `20%`. Review the **Deterministic Allocation Preview**.
5. **Step 4:** Click **Generate Draft with AI**. Inspect exact marks, difficulty compliance, and status badges (`draft` + `Teacher Review Needed`).

---

## 6. Generating Its Linked Answer Key (Live AI)

1. From inside the generated Question Paper editor, click **Generate Answer Key** (green button).
2. You land on `/answer-keys/new?paperId=<id>` with that exact paper preselected.
3. Click **Generate Answer Key with AI**.
4. Verify all questions are aligned 1-to-1, marking-point totals equal `maxMarks`, and OR alternatives each have independent rubrics.

---

## 7. Generating a Live Chapter-Wise Lesson Plan (Live AI)

1. Go to **Lesson Plans → Create Lesson Plan** (`/lesson-plans/new`).
2. Select **Chapter-Wise**, `CBSE`, `Class 10`, `Science`, chapter **Life Processes**, `6` periods × `40 min`, `1` revision period.
3. Inspect the **Pre-Generation Schedule Preview (Deterministic)** (`240 min`, undated so no dates are invented).
4. Click **Generate Lesson Plan with AI**. Verify every session's activities sum to `40/40 min` and all 5 validation layers display clearly.

---

## 8. Downloading Documents

- Inside any editor (**Question Paper**, **Answer Key**, **Lesson Plan**), click:
  - **DOCX** — editable Microsoft Word document (`.docx`)
  - **PDF** — print-ready formatted PDF (`.pdf`)
  - **Save JSON** — portable backup file (`.json`)
- Exports **never** call AI again and always serialize the latest edited state.
- Customize `School Name`, `Teacher Name`, `Academic Year`, `Page Size` (`A4`/`Letter`), draft banner, and answer lines under **Settings** (`/settings`) **before** creating/exporting.

---

## 9. Backing Up & Restoring the Demo Workspace

1. **Before the exhibition (or after editing):** Visit **Session Workspace** (`/resources`) and click **Backup All (N)** to download `teacher-ai-session-backup-YYYY-MM-DD.json`.
2. **To restore on a fresh browser tab:** Visit **Session Workspace** (`/resources`) → **Import JSON** → choose your `.json` backup file.
3. **Safety guarantees:**
   - Closing/refreshing a tab with unsaved resources triggers a browser warning (`beforeunload`).
   - Invalid or malformed `.json` files are rejected with an error banner.
   - Re-importing a backup while matching IDs already exist **never silently overwrites** existing items — colliding IDs are assigned fresh IDs labelled `(Imported Copy)`, and linked Answer Key `sourcePaperId` references are remapped automatically inside the same batch.

---

## 10. Troubleshooting: Internet / Gemini Outage

| Symptom | What Happens | What to Do |
| --- | --- | --- |
| **Gemini HTTP `502` or `503`** ("high demand") | Honest red error banner appears; existing resources remain untouched; no fake AI output is created. | Wait 10–20 seconds and retry once, **or** switch seamlessly to the **Exhibition Demo Suite** (works 100% offline once app is running). |
| **No Internet** | Health pill may still show configured key, while live AI calls fail with network error. | Run the entire **5–8 minute demo** using **Load Exhibition Demo Suite** + DOCX/PDF/JSON exports (all local server-side!). |
| **Port 3000 already in use** | `npm.cmd run dev` fails to bind port. | Stop the previous terminal process or run `npx.cmd next start -p 3001` and open `http://localhost:3001`. |
| **Marathi PDF glyphs look wrong** | `pdf-lib` StandardFonts cannot shape Devanagari conjuncts. | Present **Marathi DOCX exports** (Word/LibreOffice shape Devanagari natively) and **English PDF exports** during the demo. |

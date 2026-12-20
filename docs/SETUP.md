# TEACHER AI — Local Setup Guide (Windows / Node.js)

## Prerequisites

- **Node.js** 20+ (verified with `v22.15.0`)
- **npm** 10+ (verified with `10.9.2`)
- **No database required** for this phase (do NOT install PostgreSQL, MariaDB, XAMPP, or Prisma yet).

> **Windows PowerShell note:** If `npm` fails with `running scripts is disabled on this system`, use `npm.cmd` and `npx.cmd` instead of `npm` / `npx`.

## 1. Install Dependencies

```powershell
cd D:\Projects\Teacher_AI
npm.cmd install
```

## 2. Configure Optional AI Provider Key

Copy `.env.example` to `.env.local`:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and fill in **one** server-side API key if you want live AI draft generation:

```env
AI_PROVIDER=auto
GEMINI_API_KEY=your_gemini_api_key_here
# or OPENAI_API_KEY=your_openai_api_key_here
# or ANTHROPIC_API_KEY=your_anthropic_api_key_here
```

Leave keys blank if you only want to test manual authoring, fictional sample demos, deterministic validation, JSON import/export, and DOCX/PDF export.

Never commit `.env.local` to Git.

## 3. Run the Application

### Development Server
```powershell
npm.cmd run dev
```
Open http://localhost:3000 in your browser.

### Production Build & Start
```powershell
npm.cmd run build
npm.cmd run start
```

## 4. Verification Commands

```powershell
npm.cmd run typecheck   # TypeScript strict check
npm.cmd run lint        # ESLint
npm.cmd run test        # Vitest automated tests
npm.cmd run build       # Production build
```

## 5. Temporary Session Behavior

- All resources and preferences created in the browser live **in memory only** for the active tab.
- Refreshing or closing the tab clears session data (a browser confirmation prompt warns you when resources exist).
- Use **Save JSON** to keep an editable draft on disk and **Import JSON** in **Session Workspace** (`/resources`) to reload it later.
- Use **DOCX** and **PDF** buttons inside any editor to download formatted documents.

# AI Text Summariser

An intelligent, full-stack **AI Text Summariser** web application powered by Google Gemini (`@google/genai`), designed with a clean QuillBot-inspired workspace, light/dark themes, side-by-side summary review, user-isolated summary history, and production deployment configurations.

---

## System Architecture

```mermaid
flowchart LR
  User["Browser / Mobile Client (React + TypeScript + Tailwind CSS)"]
  API["Express REST API (Helmet, CORS, Rate Limiter, Zod Validation)"]
  Auth["Auth Middleware (HMAC-SHA256 Bearer / Firebase ID Token)"]
  Gemini["Google Gemini API (@google/genai, GEMINI_MODEL)"]
  Store["Persistent Store (Atomic File Store in Preview / PostgreSQL in Production)"]

  User -->|HTTPS JSON + Bearer Token| API
  API --> Auth
  API -->|Untrusted Source Text Delimited + JSON Schema| Gemini
  API -->|Owner-Scoped Queries| Store
```

### Runtime Modes
1. **Integrated Full-Stack Preview (`server.ts` + `server/` + `src/`)**: Runs Express and Vite together on port `3000`, using server-side Google Gemini integration, `scrypt` password hashing with HMAC-SHA256 Bearer tokens held in React memory, and atomic server-side storage (`.data/store.json`).
2. **Split Production Deployment (`src/` on Vercel + `backend/` on Render + Managed PostgreSQL)**: Provides an independent Express + PostgreSQL + Firebase Admin backend in `/backend` with SQL migrations (`backend/migrations/001_create_summaries.sql`) and `render.yaml`, paired with `vercel.json` for frontend hosting.

---

## Features

- **Summariser Workspace**: Optional document title, sample text quick-fills, character & word counters, clipboard paste, clear text, clear empty state, and **Short / Medium / Long** modes.
- **Structured AI Output**: Server-side `@google/genai` calls using structured JSON schema validation (`title`, `summary_text`, `mode`, `keyPoints`) and prompt-injection delimiters (`<UNTRUSTED_SOURCE_TEXT>`).
- **Editable Output Actions**: Copy summary, download as `.txt`, edit directly, save to history, regenerate, and clear output.
- **Summary Review**: Side-by-side comparison of original source text and editable summary with copy, TXT download, word reduction, and reading-time savings metrics.
- **Searchable History**: User-scoped saved summaries with search, mode filter (`All`, `Short`, `Medium`, `Long`), pagination, open/edit, copy, and delete confirmation dialog.
- **Usage Guide & Auth**: Detailed Usage Guide, Sign Up, Sign In, Logout, and User Profile views.
- **Responsive Light & Dark Modes**: Mobile-first layout with zero horizontal overflow across desktop, tablet, and smartphone viewports.

---

## API Documentation

Base URL: same origin in preview (`/api/*`), or `VITE_API_BASE_URL` when deployed separately.

### Health Check
- `GET /health`
  - Returns `{ status: "ok", service, model, timestamp }`.

### Authentication (Preview Runtime)
- `POST /api/auth/signup` — Body: `{ name, email, password }` → `201 { user, token }`
- `POST /api/auth/login` — Body: `{ email, password }` → `200 { user, token }`
- `GET /api/auth/me` — Header: `Authorization: Bearer <token>` → `200 { user }`

*(In `/backend`, all protected routes verify Firebase ID tokens via `firebase-admin/auth`.)*

### Summarization
- `POST /api/summaries/generate` (alias: `POST /api/summarize`)
  - Body: `{ sourceText: string, mode: "short" | "medium" | "long", title?: string }`
  - Validation: Trims whitespace, rejects empty text, requires `>= 100` characters and `>= 8` words, caps at `60,000` characters.
  - Response `200`: `{ data: { title, mode, summary_text, summaryText, keyPoints, model, metrics } }`
  - Errors: `400` (`EMPTY_INPUT`, `INSUFFICIENT_TEXT`, `INVALID_MODE`, `TEXT_TOO_LONG`), `429` (`RATE_LIMIT_EXCEEDED`), `502`/`503` (`GEMINI_*`, `MISSING_API_CONFIG`).

### Saved Summaries (Protected — `Authorization: Bearer <token>`)
- `POST /api/summaries` — Body: `{ title?, sourceText, mode, summaryText, keyPoints? }` → `201 { data: SummaryRecord }`
- `GET /api/summaries?search=&mode=all&page=1&limit=8` → `200 { data: { items, total, page, limit, totalPages } }`
- `GET /api/summaries/:id` → `200 { data: SummaryRecord }` (or `404` if not owned by caller)
- `PATCH /api/summaries/:id` and `PUT /api/summaries/:id` — Body: `{ title?, summaryText?, mode?, keyPoints? }` → `200 { data: SummaryRecord }`
- `DELETE /api/summaries/:id` → `200 { deleted: true, id }`

---

## Security Architecture

- **Server-Side Secrets Only**: `GEMINI_API_KEY`, `DATABASE_URL`, and `FIREBASE_PRIVATE_KEY` never appear in frontend code or `VITE_*` variables.
- **Prompt-Injection Defense**: Source text is enclosed in `<UNTRUSTED_SOURCE_TEXT>` boundaries with explicit system instructions treating it strictly as data.
- **Strict Ownership Isolation**: Every query derives `ownerId` / `owner_id` from the verified authentication token, ignoring any client-supplied `ownerId`.
- **Parameterized SQL (`backend/`)**: PostgreSQL queries use `$1, $2, ...` bindings exclusively.
- **Transport & Request Hardening**: Helmet headers, allowlist-based CORS, `100kb` JSON body cap, and Express rate limiting (`120 req/min` general, `20 req/min` AI generation).
- **In-Memory Client Tokens**: Auth tokens stay strictly in React memory (`useState`), never written to `localStorage`.

---

## Local Development

```bash
npm install
cp .env.example .env
# Add GEMINI_API_KEY in .env
npm run dev
```

Open `http://localhost:3000`.

---

## Independent Production Deployment

### 1. Managed PostgreSQL Setup
1. Provision a managed PostgreSQL database (Render Postgres, Neon, or Supabase).
2. Run the migration script against your `DATABASE_URL`:
   ```bash
   psql "$DATABASE_URL" -f backend/migrations/001_create_summaries.sql
   ```

### 2. Backend Deployment (Render)
1. Create a Render Web Service pointing to the `backend/` root directory (or deploy via `backend/render.yaml`).
2. Build Command: `npm ci && npm run build`
3. Start Command: `npm start`
4. Health Check Path: `/health`
5. Configure environment variables (`GEMINI_API_KEY`, `GEMINI_MODEL=gemini-4-hydrogen`, `DATABASE_URL`, `PG_SSL=true`, `ALLOWED_ORIGINS=https://your-vercel-app.vercel.app`, `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`).

### 3. Frontend Deployment (Vercel)
1. Import the repository root into Vercel (`vercel.json` is preconfigured for SPA routing).
2. Build Command: `npm run build` | Output Directory: `dist`
3. Set `VITE_API_BASE_URL` to your deployed Render HTTPS URL (no trailing slash).

---

## Testing Report

All automated checks below were executed after the final code changes:

| Check | Command | Scope & Type | Result |
| --- | --- | --- | --- |
| Root unit & API tests | `npm test` | 8 tests across 2 suites (`tests/validators.test.ts`, `tests/api.test.ts`); uses isolated temporary file store and **mocked** `SummarizerClient` | **8 passed, 0 failed** |
| Standalone backend validator tests | `tsx --test backend/tests/summaryValidator.test.ts` | 3 unit tests for `backend/` payload validation | **3 passed, 0 failed** |
| TypeScript check | `npm run lint` (`tsc --noEmit`) | Root frontend (`src/`), preview backend (`server/`), and root tests (`tests/`) | **Passed (0 errors)** |
| Frontend production build | `npm run build` (`vite build`) | Production bundle generation into `dist/` | **Passed** |

*Note on external services*: Live Google Gemini API inference depends on a valid runtime `GEMINI_API_KEY` secret; standalone `backend/` PostgreSQL & Firebase Admin compilation should be verified after installing dependencies inside `backend/` (`cd backend && npm ci && npm run build`).

---

## Project Demonstration Guide

1. **Home Workspace**: Click **Research Abstract** (or paste custom text), observe live word/character counts, select **Short**, **Medium**, or **Long**, and click **Generate Summary**.
2. **Output Controls**: Edit the summary inline, click **Copy**, or click **Review** to inspect original vs. summarized text side by side with compression and reading-time metrics.
3. **Authentication & Ownership**: Click **Sign In**, create an account, click **Save Summary**, then open **History** to test live search, mode filtering, pagination, editing, and delete confirmation.
4. **Theme & Responsiveness**: Toggle Light/Dark mode in the header and resize the viewport to mobile (`375px`), tablet (`768px`), and desktop (`1440px`) widths.

---

## Instructions for Capturing Real Screenshots

1. Start the app locally (`npm run dev`) or open your deployed HTTPS URL.
2. Open browser DevTools (`F12` / `Cmd+Option+I`) and capture full-viewport screenshots at:
   - **Desktop (`1440×900`)**: Home summarizer with a generated summary in Light and Dark mode.
   - **Summary Review (`1440×900`)**: Side-by-side original and edited summary comparison.
   - **History (`1440×900`)**: Saved entries with active search/mode filter and delete confirmation dialog.
   - **Mobile (`390×844`)**: Collapsible navigation and stacked single-column editors verifying zero horizontal overflow.

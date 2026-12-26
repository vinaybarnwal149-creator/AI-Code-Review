# 03. Technical Architecture and Stack

## 1. Overview
    Browser (React SPA on Vercel)
      |  Supabase SDK: sign up, log in, reset password
      |  HTTPS + Bearer token: all app data
    Express API (Docker on Render: Node + Python)
      |-- Supabase Postgres (data, Row Level Security)
      |-- Static analyzers (in process or subprocess)
      |-- Google Gemini API

## 2. Stack and reasons
| Area | Choice | Reason |
|---|---|---|
| Language | TypeScript (strict) | Catches errors across client and server |
| Frontend | React + Vite, React Router, TanStack Query | A separate API exists, so server rendering adds little |
| Styling | Tailwind CSS v4, lucide-react | As briefed |
| Editor / viewer | CodeMirror 6 | Light, supports line markers |
| Backend | Node.js (current LTS, 24+) + Express 5 | As briefed |
| Validation | Zod, shared package | One definition of request and response shapes |
| Database, auth | Supabase Postgres + Supabase Auth | Handles password hashing, sessions and reset emails |
| Uploads | multer, memory storage | Source text is saved in the database; no file storage service |
| AI | Gemini via @google/genai, model from GEMINI_MODEL (default gemini-3.8-flash) | Has a free tier |
| Analysis | See 06 | |
| Tests | Vitest, Supertest, Playwright | |
| Hosting | Vercel (web), Render Docker service (API) | Pylint needs Python, so the API runs in a container |

Deviations from the original brief: no password column (Supabase Auth stores credentials); no github_url (GitHub
submission removed); no file storage service; OpenAI replaced by Gemini for cost. The AI sits behind an
`AiProvider` interface so OpenAI or another provider can be swapped in.

## 3. Folder structure
    apps/web/src/{app,pages,features/{auth,reviews,dashboard,profile},components,lib,styles}
    apps/api/src/{config,middleware,routes,controllers,services,analyzers/{js,python,common},ai,db,jobs,utils}
    apps/api/test/fixtures
    apps/api/Dockerfile
    apps/api/requirements.txt       # pinned pylint, bandit, radon, black
    packages/shared/src             # Zod schemas, types, constants, limits
    supabase/migrations
    docs/

## 4. Review pipeline
1. `POST /api/reviews` validates input, creates project and review (status `queued`), stores files, returns 202.
2. An in-process queue (concurrency 1, suited to 512 MB) runs: `analyzing` (static + metrics), then `ai`.
3. Findings are merged and de-duplicated, score calculated, everything saved; status `completed`.
4. AI failure: status `partial`, static results kept. Analyzer crash: status `failed` with a safe message.
5. The client polls `GET /api/reviews/:id/status` every 2 s until a final status.
6. On startup, reviews left `queued`, `analyzing` or `ai` are marked `failed` ("Interrupted, please retry").

## 5. Environment variables
apps/api/.env
    PORT=4000
    WEB_ORIGIN=http://localhost:5173
    SUPABASE_URL=
    SUPABASE_PUBLISHABLE_KEY=
    SUPABASE_SECRET_KEY=          # server only
    GEMINI_API_KEY=               # server only
    GEMINI_MODEL=gemini-3.8-flash
    AI_MODE=live                  # "mock" for tests and until a key exists
    REVIEWS_PER_HOUR=10
    REVIEWS_PER_DAY_GLOBAL=200
apps/web/.env
    VITE_API_URL=http://localhost:4000
    VITE_SUPABASE_URL=
    VITE_SUPABASE_PUBLISHABLE_KEY=

Never prefix a secret with VITE_. Validate env with Zod at startup and fail with a message naming what is missing.

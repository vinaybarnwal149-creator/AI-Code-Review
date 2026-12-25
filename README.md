# AI Code Review Assistant

Full-stack TypeScript SaaS for automated static analysis, AST complexity metrics, and AI code review for JavaScript, TypeScript, and Python.

## Architecture
- `apps/web`: React + Vite + Tailwind CSS v4 + CodeMirror 6 + TanStack Query
- `apps/api`: Express 5 + ESLint/Prettier + TypeScript AST complexity + Python (`pylint`/`bandit`/`black`/AST) + Gemini (`@google/genai`)
- `packages/shared`: Shared Zod schemas, constants, limits, and scoring formula
- `supabase/migrations`: PostgreSQL schema, RLS policies, profile trigger, and atomic `save_review_result` RPC

## Commands
- `npm run dev` — Start API (`:4000`) and Web (`:5173`)
- `npm run build` — Build `shared`, `api`, and `web`
- `npm run typecheck` — Run `tsc --noEmit` across all workspaces
- `npm run lint` — Run ESLint across `api` and `web`
- `npm test` — Run Vitest unit & Supertest integration tests

## Environment Variables
Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example` to `apps/web/.env`.
- Leave `SUPABASE_URL` empty to run in local memory/auth mode for development and testing.
- Set `AI_MODE=live` and `GEMINI_API_KEY` to use Google Gemini (`GEMINI_MODEL`, default `gemini-2.5-flash`).

## Limits
- Paste: max 50,000 characters
- Upload: 1–5 UTF-8 files (`.js`, `.jsx`, `.ts`, `.tsx`, `.py`), max 100 KB/file, 200 KB total
- Rate limits: `REVIEWS_PER_HOUR` (default 10/user) and `REVIEWS_PER_DAY_GLOBAL` (default 200)

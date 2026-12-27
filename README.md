# AI Code Review Assistant

Full-stack TypeScript SaaS for automated static analysis, AST complexity metrics, and AI code review for JavaScript, TypeScript, and Python.

## Live Deployment
- **Web App (Vercel):** https://ai-code-review-web-navy.vercel.app
- **API (Render):** https://ai-code-review-api-x77v.onrender.com ([Health Check](https://ai-code-review-api-x77v.onrender.com/api/health))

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
- `npm run test:rls` — Verify Supabase RLS two-user isolation against live Supabase (`apps/api/.env`)

## Environment Variables
Copy `apps/api/.env.example` to `apps/api/.env` and `apps/web/.env.example` to `apps/web/.env`.
- Leave `SUPABASE_URL` empty and set `STORAGE_MODE=memory`, `AI_MODE=mock` for local memory/mock development.
- Set `AI_MODE=live` and `GEMINI_API_KEY` to use Google Gemini (`GEMINI_MODEL`, default `gemini-3.8-flash`).

## Limits & Free-Plan Constraints
- **Submission limits**: Paste max 50,000 characters; upload 1–5 UTF-8 files (`.js`, `.jsx`, `.ts`, `.tsx`, `.py`), max 100 KB/file, 200 KB total.
- **Rate limits**: `REVIEWS_PER_HOUR` (default 10/user) and `REVIEWS_PER_DAY_GLOBAL` (default 200).
- **Render free plan**: Sleeps after 15 minutes of inactivity and takes ~1 minute to wake on the first request; local disk is ephemeral.
- **Supabase free plan**: Pauses after ~1 week of inactivity; built-in email is restricted to testing, so custom SMTP is required for production signup/reset emails.
- **Gemini free tier**: Rate-limited per project; submissions may be used by Google per free-tier terms (do not submit secrets or confidential code).

## Known Unverified Items
- `npm run test:rls` has not yet been executed against the live Supabase project.
- Local Docker build (`apps/api/Dockerfile`) was not run locally because Docker is not installed on the development machine (verified via Render deployment).
- Playwright E2E suite (`apps/web/e2e/review-flow.spec.ts`) has not yet been run against the live site.
- Password reset email flow (`forgot-password` → `reset-password`) depends on custom SMTP configuration in Supabase.

# AI Code Review Assistant: agent rules

## Read first
Before writing code, read every file in `docs/` (01 to 07) and `PROGRESS.md`.
If documents disagree: 04 wins for data and API, 06 for analysis/AI/scoring, 02 for UI, 01 for scope. Report the conflict.

## Scope guard
- In scope: paste code, upload files, static analysis, AI review, dashboard, history, auth, deployment.
- OUT of scope, never build: GitHub repository/URL submission, GitHub REST API, GitHub OAuth, pull request integration.
  (A GitHub repo to host this project's own source code IS required.)
- Bonus features are not to be built unless the user asks after all core acceptance criteria pass.

## Stack (do not change without asking)
TypeScript, npm workspaces, React + Vite + Tailwind CSS v4 (`apps/web`), Express 5 (`apps/api`),
shared Zod schemas (`packages/shared`), Supabase (Postgres + Auth), Google Gemini, Docker on Render, Vercel.

## Working rules
- Work one milestone at a time, in the order in `docs/05-ROADMAP.md`.
- A feature is done only when lint, type check, tests and build pass AND it was checked in the browser.
- Update `PROGRESS.md` after each task: done, pending, blocked, decisions.
- Verify current official docs before using a library API. Use stable releases only (no alpha/beta/rc).
  Commit the lockfile. If the newest TypeScript or ESLint is unsupported by a needed plugin, use the newest supported one.
- Never execute, import or eval user-submitted code. Analyzers only parse it.
- Never print, commit or ask the user to paste secrets into chat. Use `.env` files; keep `.env.example` current.
- Never fake results, skip a failing test or weaken security to make something pass. Say what failed.
- Ask before: spending money, deleting data, running destructive commands, changing stack or scope.
- When blocked on a user input, state what, why, where to get it and where to put it; continue unblocked work.

## Commands (create these)
`npm run dev`, `npm run lint`, `npm run typecheck`, `npm test`, `npm run build`

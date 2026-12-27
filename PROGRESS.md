# Progress tracker
| Milestone | Status | Notes |
|---|---|---|
| M0 Setup | Done | npm workspaces, tsconfig, eslint, vitest |
| M1 Database and auth | Done | `001_initial_schema.sql` with RLS + local/Supabase auth |
| M2 Layout and navigation | Done | Tokens, landing, private sidebar/mobile nav, all routes |
| M3 Paste and upload | Done | CodeMirror paste + 1-5 file upload with limits |
| M4 Static analysis | Done | ESLint/Prettier/TS-AST + Python AST/pylint/bandit + duplication |
| M5 AI review | Done | `AiProvider`, `MockAiProvider`, `GeminiAiProvider`, retry & partial state |
| M6 Results dashboard and complexity | Done | Annotated margin CodeMirror, 5 report tabs, score formula |
| M7 History, search, filter, delete | Done | URL-synced filters, sort, pagination, confirm delete, stats |
| M8 Hardening and testing | Done | Helmet, CORS, rate limits, 13 unit/integration tests passing |
| M9 Deployment and deliverables | Done | Live: https://ai-code-review-web-navy.vercel.app and https://ai-code-review-api-x77v.onrender.com (clean code 99/100, buggy code 0/100 with static + AI findings) |

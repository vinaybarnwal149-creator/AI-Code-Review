# 05. Implementation Roadmap (14 days)

Each milestone ends with: tests green, browser check, PROGRESS.md updated, git commit.

| Milestone | Days | Work | Done when | Needs from user |
|---|---|---|---|---|
| M0 Setup | 1 | Workspaces, lint, format, types, tests, env validation, health route, README skeleton, git | `npm run dev` shows web and /api/health | Node, Python 3, Git installed |
| M1 Database, auth | 2 | Migration, RLS, sign up, login, logout, reset, profile, API auth middleware | FR1 accepted; two-user isolation test passes | Supabase keys, SMTP setup |
| M2 Layout | 3 | Tokens, landing, private layout, routes, empty states | All routes reachable, mobile works | Name/logo (optional) |
| M3 Submission | 4-5 | Paste editor, file upload, validation, limits, storage, progress | FR2 accepted | none |
| M4 Static analysis | 6-7 | Analyzers, severity mapping, queue, findings UI, Dockerfile for API | Every fixture gives expected findings | none |
| M5 AI review | 8 | Provider interface, mock, Gemini, schema validation, retry, partial state | Live review works; failure keeps static results | Gemini key |
| M6 Metrics, docs | 9-10 | Metrics, score, complexity, explanation, documentation, refactoring tabs | FR4 to FR7 report parts accepted | none |
| M7 History | 11 | Search, filters, sort, pagination, delete, dashboard stats | FR6 accepted | none |
| M8 Hardening | 12-13 | Rate limits, security checks, E2E, accessibility, performance, refactor | 07 checklist passes | Test feedback |
| M9 Release | 14 | Deploy, smoke test, openapi.yaml, README, schema doc, sample test cases, demo script | Live link works for a new user | Vercel, Render, GitHub accounts; demo video |

GitHub API work from the original Day 5 is removed; that time goes to file upload.

## Deliverables
Frontend and backend source; GitHub repository; database schema (migration + short doc with diagram); API
documentation; README (setup, env, commands, architecture, limits); deployment link; 3 to 5 minute demo video
(recorded by the user, script provided by the agent); sample test cases.

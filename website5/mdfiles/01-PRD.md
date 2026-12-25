# 01. Product Requirements Document

## 1. Summary
A web app that reviews code automatically. A signed-in user pastes code or uploads source files. The system runs
static analysis (stage 1), then an AI review (stage 2), shows findings with severity and suggested fixes, and saves
every review to the user's history. It is a two-week internship project that should behave like a production app.

## 2. Goals
- A deployed, usable full-stack app with authentication, a sound database design and clean code.
- Useful reviews for JavaScript, TypeScript and Python.
- Demonstrate API integration, static analysis, AI integration and deployment.

## 3. Users
| User | Need |
|---|---|
| Student / bootcamp learner | Find bugs before submitting an assignment |
| Internship applicant | Polish projects before adding them to a resume |
| Developer / freelancer | A quick second review before peer or client review (by pasting or uploading changed code) |
| Small team member | Review small changes without waiting for a senior developer |
Team features are not included: each account sees only its own data.

## 4. Scope
In: everything in section 5.
Out: GitHub repository or URL submission, GitHub API, GitHub OAuth, PR integration, payments, teams, real-time
collaboration, email notifications, leaderboard, admin panel, dark theme, languages other than JS/TS/Python.

## 5. Functional requirements and acceptance criteria
### FR1 Authentication
- FR1.1 Sign up with name, email, password (min 8 characters). Email confirmation link.
- FR1.2 Log in, log out. Session survives page reload.
- FR1.3 Forgot password: emailed link leads to a set-new-password page.
- FR1.4 Profile: view email, edit name, change password.
Accept: protected pages redirect to login; an API call without a valid token returns 401; user A can never read or
delete user B's data (tested).

### FR2 Code submission
- FR2.1 Paste code, choose language (JavaScript, TypeScript, Python), optional title and project name.
- FR2.2 Upload 1 to 5 files: .js .jsx .ts .tsx .py. Max 100 KB per file, 200 KB total. UTF-8 text only.
- FR2.3 Paste limit 50,000 characters. Empty, binary, oversized or unsupported input is rejected with a clear message.
- FR2.4 Show progress: queued, static analysis, AI review, done.
Accept: one line of code can be reviewed; each rejection case has a test.

### FR3 Static analysis
Detect syntax errors, unused variables, missing imports / undefined names, duplicate code, poor formatting, style
violations, possible runtime errors and security warnings. Details in 06.

### FR4 AI review
Bug reports, code smells, optimization and performance suggestions, security and best-practice recommendations,
better names, code explanation, generated documentation (functions, classes, APIs), refactoring recommendations,
complexity commentary. If the AI fails, static results are still saved and the user can retry.

### FR5 Complexity metrics
Cyclomatic complexity per function, function complexity, file complexity, number of functions, number of classes,
lines of code. Calculated by code, never by the AI.

### FR6 Review dashboard and history
- Every finding shows severity, category, source (static or AI), file, line, explanation, suggested fix.
- List previous reviews; search by title, project or file name; filter by language, submission type, date and
  highest severity; sort by date or score; paginate.
- Open a detailed report. Delete a review after confirmation (removes its files and findings).

### FR7 Score
Overall score 0 to 100, calculated by the formula in 06.

## 6. Non-functional requirements
- Responsive from 360 px wide. Keyboard usable, visible focus, WCAG AA contrast.
- Security: see 07. Row Level Security on every table.
- Performance: pages interactive quickly; a small review normally completes within about 60 seconds on a warm server.
- Reliability: no unhandled errors; every screen has loading, empty and error states.
- Privacy: tell users that submitted code is stored and sent to Google's AI service, and not to submit secrets or
  confidential code. On the Gemini free tier, submissions may be used to improve Google's products.

## 7. Success criteria
All FR acceptance criteria pass on the deployed site, and the deliverables in 05 are complete.

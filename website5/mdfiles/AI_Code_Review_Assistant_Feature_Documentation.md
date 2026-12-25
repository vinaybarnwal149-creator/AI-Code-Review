# AI Code Review Assistant

## Internship Project -- Complete Feature Documentation

**Project type:** Full-stack AI-powered web application\
**Purpose:** Help developers identify potential bugs, improve code
quality, understand code complexity, and receive actionable review
suggestions.

## 1. Project Overview

The AI Code Review Assistant combines static code analysis with
AI-powered review. Users submit code by pasting snippets or uploading
source-code files. The application analyzes the submission and displays
findings, explanations, severity levels, metrics, and suggested fixes in
a dashboard.

**Current scope:** Pasting code and uploading source-code files are
included. Public GitHub repository upload, GitHub repository fetching,
and GitHub API integration are not included.

### Main user journey

1.  Sign up or log in.
2.  Open the code-review workspace.
3.  Paste source code or upload a source-code file.
4.  Select or confirm the programming language.
5.  Validate the submission.
6.  Run static code analysis.
7.  Send the code and relevant findings for AI review.
8.  Display the combined review report.
9.  Save the review to the user's history.
10. Reopen, search, filter, or delete saved reviews.

## 2. Complete Feature List

### 2.1 User Authentication and Profile

-   Sign up.
-   Login.
-   Logout.
-   Forgot-password / password-recovery flow.
-   Profile management.
-   Protected dashboard and review routes.
-   Authentication and authorization checks.
-   Ensure users can access only their own private reviews and data.
-   Validate registration and login inputs and show useful errors.

### 2.2 Code Submission

-   Paste one or more lines of source code into an editor or text area.
-   Upload source-code files directly.
-   Select or confirm the programming language when required.
-   Validate that code or a file has been provided.
-   Validate supported file types and file-size limits.
-   Preview submitted code before analysis.
-   Clear or replace code before submission.

**Out of scope in the current version:** - Uploading a public GitHub
repository. - Fetching repository contents. - GitHub REST API
integration.

### 2.3 Static Code Analysis

Use language-specific tools, such as ESLint for JavaScript and Pylint
for Python, to detect supported issues: - Syntax errors. - Unused
variables. - Missing imports. - Coding-standard violations. - Formatting
issues and poor formatting. - Duplicate code, where supported. -
Possible runtime errors or suspicious patterns. - Security warnings
reported by supported tools.

For each finding, show available details: - Finding or rule name. -
Description. - Severity. - File name, when available. - Line number,
when available. - Tool or rule that reported it. - Suggested correction,
when available.

**Implementation note:** Actual checks depend on the language and
analyzer. Do not claim support for a check unless the selected tool
performs it.

### 2.4 AI-Based Code Review

Use an AI model to review submitted code and relevant static-analysis
findings. Generate: - Bug detection and possible bug explanations. -
Code-smell identification. - Suggestions for improvement. - Code
explanations. - Better variable and function naming suggestions. -
Performance-optimization suggestions. - Security recommendations. -
Best-practice recommendations. - Refactoring recommendations. -
Auto-generated documentation suggestions.

Where possible, each AI finding should include an issue title,
explanation, severity or priority, code location (if reliable),
suggested fix, and improved code example when useful.

AI feedback is guidance, not a guarantee that code is correct or secure.

### 2.5 Complexity Analysis and Code Metrics

Generate metrics where supported: - Cyclomatic complexity. - Function
complexity. - File complexity. - Number of functions. - Number of
classes. - Lines of code.

Label metrics clearly. If a metric cannot be calculated for a language
or submission, show it as unavailable rather than inventing a value.

### 2.6 Review Dashboard

Users can: - View previous reviews. - Open detailed review reports. -
Search reviews. - Filter reviews. - Delete reviews. - View summaries and
overall scores, if scoring is implemented. - See findings grouped by
severity. - Distinguish static-analysis findings from AI-generated
findings.

### 2.7 Review History

-   Save completed reviews in the database.
-   Associate each review with its owner.
-   Store review type, summary, score if available, and creation date.
-   Reopen saved reports.
-   Search and filter saved reviews.
-   Delete a review and its associated findings, subject to
    data-retention rules.

### 2.8 Error Handling and Validation

-   Reject empty or invalid code submissions.
-   Validate uploaded file type and size.
-   Handle unsupported programming languages.
-   Handle static-analysis failures.
-   Handle AI provider errors, timeouts, and rate limits.
-   Show loading, success, and failure states.
-   Avoid marking incomplete results as successful reviews.
-   Protect private user data and uploaded source code.

## 3. Suggested Review Report Structure

1.  **Review Overview:** Review date, language, submission type,
    summary, and score if implemented.
2.  **Static Analysis:** Syntax, lint, style, formatting, and
    tool-reported security findings.
3.  **AI Review:** Possible bugs, code smells, maintainability,
    performance, security, and best-practice suggestions.
4.  **Complexity and Metrics:** Cyclomatic complexity, function/file
    complexity, number of functions/classes, and lines of code.
5.  **Suggested Fixes:** Explanation, suggested correction, and improved
    code example where useful.
6.  **Review History:** Navigation back to saved reviews.

## 4. Use Cases

### Student

A student submits an assignment before submission to identify potential
bugs and improve code quality.

### Internship Preparation

A student reviews personal projects before adding them to a resume or
portfolio.

### Software Developer

A developer analyzes code before sending it for peer review.

### Coding Bootcamp

An instructor asks students to review their code before submitting
assignments.

### Freelancer

A freelancer checks client-project code for possible issues and
improvements.

### Small Development Team

A team uses automated feedback to catch common issues before manual
review.

## 5. Suggested Technology Stack

  -----------------------------------------------------------------------
  Layer                               Suggested technology
  ----------------------------------- -----------------------------------
  Frontend                            React.js or Next.js

  Styling                             Tailwind CSS

  Backend                             Node.js + Express.js

  Database                            PostgreSQL or Supabase

  Authentication                      JWT, Clerk, or Supabase Auth

  AI integration                      OpenAI API or another LLM provider

  Static analysis                     ESLint, Pylint, or comparable
                                      language-specific tools

  File storage                        Local storage for development or
                                      Supabase Storage

  Deployment                          Vercel for frontend; Render or
                                      Railway for backend
  -----------------------------------------------------------------------

Choose one option per layer before implementation and keep the
architecture consistent.

## 6. Suggested Database Design

### 6.1 Users

  -----------------------------------------------------------------------
  Field                               Purpose
  ----------------------------------- -----------------------------------
  `id`                                Unique user identifier

  `name`                              Display name

  `email`                             Email address

  `password`                          Password hash if passwords are
                                      managed by the application; never
                                      store plain-text passwords

  `created_at`                        Account creation timestamp
  -----------------------------------------------------------------------

If managed authentication is used, credentials may be handled by the
provider rather than stored in the application's own user table.

### 6.2 Projects

  Field            Purpose
  ---------------- ---------------------------------------------
  `id`             Unique project identifier
  `user_id`        Project owner
  `project_name`   Project or workspace name
  `github_url`     Reserved for possible future GitHub support
  `created_at`     Creation timestamp

For the current scope, projects can represent user-created workspaces or
review groupings. GitHub functionality is not included.

### 6.3 Reviews

  Field             Purpose
  ----------------- ---------------------------------------
  `id`              Unique review identifier
  `project_id`      Related project, if projects are used
  `review_type`     Review or submission type
  `overall_score`   Overall score, if implemented
  `summary`         Review summary
  `created_at`      Review creation timestamp

Ensure every review has a verified ownership relationship, either
directly through `user_id` or through its project.

### 6.4 Review Findings

  Field             Purpose
  ----------------- ----------------------------
  `id`              Unique finding identifier
  `review_id`       Related review
  `severity`        Finding severity
  `issue`           Issue title
  `explanation`     Finding explanation
  `suggested_fix`   Suggested correction
  `file_name`       Related file, if available
  `line_number`     Related line, if available

## 7. Two-Week Development Schedule

  -----------------------------------------------------------------------
  Day                                 Tasks
  ----------------------------------- -----------------------------------
  Day 1                               Project planning, requirement
                                      analysis, UI wireframes, Git
                                      repository setup

  Day 2                               Design database schema and
                                      implement user authentication

  Day 3                               Build dashboard layout, navigation,
                                      and routing

  Day 4                               Implement code snippet submission,
                                      file upload, and storage

  Day 5                               GitHub Repository API integration
                                      --- **out of scope; do not
                                      implement**

  Day 6                               Integrate static code-analysis
                                      tools such as ESLint or Pylint

  Day 7                               Display static-analysis results in
                                      a structured dashboard

  Day 8                               Integrate an AI model for code
                                      review and explanation

  Day 9                               Add complexity analysis and
                                      code-smell reporting

  Day 10                              Generate documentation for
                                      functions, classes, and APIs

  Day 11                              Implement review history, search,
                                      and filtering

  Day 12                              Testing, debugging, validation, and
                                      error handling

  Day 13                              Improve UI/UX, optimize
                                      performance, and refactor code

  Day 14                              Deploy the application, prepare
                                      documentation, and present the
                                      project
  -----------------------------------------------------------------------

**Schedule note:** Day 5 is retained from the original schedule for
traceability, but GitHub integration is excluded. Use that day for
file-upload validation, supported-language handling, or testing instead.

## 8. Learning Outcomes

Students gain practical experience in: - Full-stack application
development. - Authentication and authorization. - Database design. -
REST API development. - AI API integration. - Static code analysis. -
File uploads. - Error handling. - Clean architecture. - Asynchronous
programming. - Responsive UI design. - Cloud deployment. - Professional
documentation.

GitHub API integration appears in the original outline but is not part
of the current implementation scope.

## 9. Bonus Features -- Advanced / Optional

Consider these only after the core application works reliably: -
Multi-language support (JavaScript, Python, Java, C++, etc.). - GitHub
OAuth login. - Pull Request review integration. - Team workspaces. -
Real-time collaboration. - AI-powered refactoring suggestions. - Code
quality scoring (0--100). - Interactive charts and analytics. - Dark and
light themes. - Email notifications after review completion. - CI/CD
integration using GitHub Actions. - Docker support. - Admin dashboard. -
Leaderboard for code-quality improvement.

**Scope reminder:** GitHub OAuth and Pull Request review require GitHub
integration. They are future enhancements, not core features of this
version.

## 10. Expected Deliverables

Each student should submit: - Source code (frontend and backend). -
GitHub repository containing the project source code. - Database
schema. - API documentation. - README file. - Deployment link. - Demo
video (3--5 minutes). - Sample test cases.

## 11. Testing Checklist

### Authentication

-   [ ] A new user can sign up.
-   [ ] An existing user can log in.
-   [ ] A user can log out.
-   [ ] Password recovery works, if implemented.
-   [ ] Protected pages require authentication.
-   [ ] One user cannot access another user's private reviews.

### Code Submission

-   [ ] A user can paste code.
-   [ ] A user can upload a supported source file.
-   [ ] Empty submissions are rejected with a clear message.
-   [ ] Unsupported file types are rejected.
-   [ ] File-size limits are enforced.
-   [ ] The selected language is handled correctly.

### Static Analysis

-   [ ] The analyzer runs for each supported language.
-   [ ] Findings display available severity information.
-   [ ] File names and line numbers appear when available.
-   [ ] Analyzer errors are handled clearly.

### AI Review

-   [ ] AI review runs for a valid submission.
-   [ ] The report includes explanations and suggestions.
-   [ ] AI findings are distinguished from static-analysis findings.
-   [ ] Provider errors and timeouts are handled.
-   [ ] AI suggestions are not presented as guaranteed facts.

### Metrics and Dashboard

-   [ ] Supported complexity metrics are calculated.
-   [ ] Unavailable metrics are labelled appropriately.
-   [ ] A completed review appears in history.
-   [ ] A saved report can be reopened.
-   [ ] Search and filters work.
-   [ ] A review can be deleted.
-   [ ] The dashboard works on desktop and mobile layouts.

### Deployment

-   [ ] Frontend is deployed.
-   [ ] Backend is deployed.
-   [ ] Production environment variables are configured securely.
-   [ ] Database connectivity works in production.
-   [ ] Main user flows are tested on the deployed application.

## 12. Conclusion

The AI Code Review Assistant is a practical, industry-relevant project
that combines modern web technologies with artificial intelligence to
help developers write cleaner, more efficient, and better-documented
code.

It goes beyond a basic CRUD application by introducing AI services,
static-analysis tools, authentication, file uploads, code metrics, and
review-history management. It gives students practical experience with
software engineering workflows and full-stack application development.

At the end of the two-week project, students should have a
portfolio-ready application demonstrating their ability to design,
develop, test, and deploy an AI-powered web application.

## 13. Scope Summary

### Included in the current version

-   User authentication and profile management.
-   Pasting code snippets.
-   Uploading source-code files.
-   Static code analysis for selected supported languages.
-   AI-based code review.
-   Complexity metrics where supported.
-   Review reports and dashboard.
-   Review history, search, filtering, and deletion.
-   Error handling and deployment.

### Not included in the current version

-   Public GitHub repository upload.
-   Fetching GitHub repository contents.
-   GitHub REST API integration.
-   GitHub-based pull-request review.

### Optional future enhancements

-   Multi-language expansion.
-   GitHub OAuth and pull-request integration.
-   Team collaboration.
-   AI refactoring.
-   Analytics and quality scoring.
-   Notifications, CI/CD, Docker, and admin features.

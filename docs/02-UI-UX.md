# 02. UI/UX Design and Page Structure

## 1. Direction
The product is a reviewer marking up your code, so the signature element is the **annotated margin**: findings sit
beside the exact line they refer to. Everything else stays quiet: light, flat, dense enough for developers, no
decorative gradients, no stock illustrations. Working name: "AI Code Review Assistant" (keep it in one config constant).

## 2. Design tokens
| Token | Value | Use |
|---|---|---|
| paper | #F7F9FC | page background |
| surface | #FFFFFF | panels, code |
| ink | #16213A | text |
| muted | #5A6478 | secondary text |
| line | #D9DEE8 | borders |
| accent | #3446C8 | primary actions, links, focus |
| critical / high / medium / low | #B3261E / #A84600 / #7A5C00 / #2F6690 | severity |
Severity is always shown with a text label too, never colour alone.
Type: IBM Plex Sans (UI), IBM Plex Mono (code). Scale 14 / 16 / 20 / 28 / 40 px. Spacing on a 4 px grid.
Radius 6 px on controls, 4 px on panels. Borders rather than shadows. Left-aligned layouts. Motion only in response
to user actions; respect reduced motion.

## 3. Sitemap
| Route | Access | Page |
|---|---|---|
| / | public | Landing |
| /signup, /login, /forgot-password | public | Auth |
| /reset-password | recovery link | Set new password |
| /dashboard | private | Overview |
| /reviews/new | private | Submit code |
| /reviews | private | History |
| /reviews/:id | private | Report |
| /profile | private | Profile |
| * | any | Not found |

Private layout: left sidebar (Dashboard, New review, History, Profile, Log out); on mobile a top bar with a menu.

## 4. Pages
**Landing.** Header (name, Log in, Sign up). Hero: headline "Get your code reviewed before anyone else sees it",
one sentence of explanation, "Create free account" button, and a static example of a code snippet with two margin
annotations (the hero visual, built in HTML). "How it works" (submit, analyse, fix: a real sequence). What it
checks. Privacy note. Footer. No testimonials, pricing or invented statistics.

**Auth pages.** One centred form each. Inline validation, show/hide password, disabled button while sending,
"Check your email" state after sign up and reset request. Do not reveal whether an email is registered.

**Dashboard.** Total reviews, average score, open severity counts across reviews, five recent reviews, primary
"New review" button. Empty state: "No reviews yet. Paste some code to get your first one."

**New review.** Tabs "Paste code" and "Upload files". Paste: CodeMirror editor, language select, title, project name.
Upload: drag and drop plus file picker, file list with size and remove button. Limits visible before submitting.
Privacy note above the button "Review code". After submit, go to the report page, which shows progress.

**History.** Search box; filters for language, type, severity, date range; sort; table (title, project, language,
score, findings by severity, date, delete). Cards on mobile. Filters live in the URL query string.

**Report.** Header: title, date, score, status, delete. File selector if several files. Tabs:
1. Findings: code viewer with line markers next to a findings list; filters by severity, category, source.
   Selecting a finding scrolls to and highlights its line. Each shows explanation, suggested fix, copy button.
2. Complexity: metric tiles and a per-function table; rows with complexity over 10 are flagged.
3. Explanation: plain-language walkthrough.
4. Documentation: generated markdown, copy and download.
5. Refactoring: recommendations with optional code.
On mobile, the findings list sits below the code.

**Profile.** Email (read only), name, change password.

## 5. States and wording
- Running: stage name and a spinner. If the server takes more than 8 s to answer: "Waking the server. This can take
  about a minute on the free plan."
- AI failed: "Static analysis finished, but the AI review didn't. Retry AI review."
- No findings: "No issues found by these checks. That doesn't guarantee the code is bug-free."
- Delete: in-page dialog "Delete this review? This can't be undone."
- Buttons name their action. Errors say what happened and what to do.

## 6. Accessibility
Labelled inputs, logical heading order, focus moved to dialogs and back, live region for review progress,
44 px touch targets, code viewer scrolls horizontally inside its own container.

## 7. Assets
None required. Use a text wordmark, a simple generated favicon and lucide icons. Replace with the user's logo if given.

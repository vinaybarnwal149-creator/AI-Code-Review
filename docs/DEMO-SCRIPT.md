# Demo Video Script (3–5 Minutes)

**Target length:** ~4 minutes  
**Live URL:** https://ai-code-review-web-navy.vercel.app

## 1. Landing Page & Value Proposition (0:00 – 0:45)
- Open `https://ai-code-review-web-navy.vercel.app`.
- Show the hero ("Get your code reviewed before anyone else sees it") and the **annotated margin** code example.
- Briefly point out the privacy notice (code is stored in review history and sent to Google Gemini; never submit secrets).
- Click **Log in** (or **Create free account**).

## 2. Dashboard Overview (0:45 – 1:15)
- Show the dashboard summary cards: Total reviews, Average score, Critical/High/Medium/Low finding counts, and Recent reviews.
- Click **New review**.

## 3. Submit Buggy Code & Live Pipeline (1:15 – 2:30)
- In the **Paste code** tab, select **JavaScript** (or **Python**), enter a title (e.g. `Order Processor Bug Check`) and project name (`Demo`), and paste a snippet with:
  - An off-by-one loop bug (`i <= items.length`)
  - A security issue (`eval(...)`)
  - An unused variable and style issue (`==`)
- Click **Review code** and show the live progress stages (`queued` → `analyzing` → `ai` → `completed`).
- *(Note: On a cold Render free instance, mention the >8s wake notice if it appears.)*

## 4. Annotated Report & 5 Tabs (2:30 – 3:45)
- **Findings tab**: Show the 0–100 score, click a Critical/High finding to highlight and scroll to its exact line in CodeMirror, filter by severity/category/source, and copy a suggested fix.
- **Complexity tab**: Show line counts, function count, and per-function cyclomatic complexity table.
- **Explanation / Documentation / Refactoring tabs**: Briefly click through each to show the AI walkthrough, downloadable `.md` docs, and refactoring suggestions.

## 5. History, Upload, Search & Delete (3:45 – 4:30)
- Open **History** (`/reviews`), search by title/project, filter by severity/language, and show URL-synced filters.
- Delete the test review using the confirmation dialog ("Delete this review? This can't be undone.") and wrap up.

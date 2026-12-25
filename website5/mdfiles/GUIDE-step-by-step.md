# Your step-by-step guide

## Step 1. Install tools
Google Antigravity, Node.js (current LTS), Python 3.11 or newer, Git. Docker Desktop is optional (lets you test
the API container locally).

## Step 2. Set up the folder
1. Unzip the pack into a new folder, e.g. `ai-code-review`. `AGENTS.md` and `PROGRESS.md` must be at the top level,
   with the seven documents in `docs/`. There is nothing else to "upload": the agent reads them from the folder.
2. Open that folder in Antigravity.
3. Keep terminal commands set to ask for your approval. Choose Planning mode if offered.

## Step 3. Start
Paste the contents of `MASTER-PROMPT.txt`. Read the plan it produces, comment on anything wrong, then click
Proceed if asked.

## Step 4. Create accounts when the agent reaches them
**Supabase (M1).** New project; save the database password. Copy the Project URL, publishable key and secret key
(Project Settings, API Keys) into the `.env` files. Run the migration the way the agent tells you (SQL editor or CLI).
Under Authentication, set Site URL to http://localhost:5173 and add http://localhost:5173/** to redirect URLs.

**Email sending (M1).** Without this, other people cannot sign up or reset passwords. Easiest options: a free Brevo
account with a verified sender, or a Gmail account with 2-step verification and an app password. Enter the SMTP
host, port, user, password and sender in Supabase Authentication, SMTP settings.

**Gemini (M5).** Create an API key in Google AI Studio and put it in `apps/api/.env` as GEMINI_API_KEY.

**GitHub, Render, Vercel (M9).** Create accounts and connect GitHub to Render and Vercel. The agent gives you the
values to enter.

## Step 5. After each milestone
Try the feature yourself. Report bugs as: what you did, what you expected, what happened, with a screenshot.
Then say "Continue to the next milestone".

## Step 6. New chat or lost context
Say: "Read AGENTS.md, docs/ and PROGRESS.md, then continue from the first unfinished item."

## Step 7. Release
Test the live link in a private window with a new email. Record the 3 to 5 minute demo (open the site a few
minutes early so the server is awake): sign up, paste buggy code, show findings and complexity, upload files,
search history, delete, explain the architecture.

## Tips
- Never paste keys or passwords into the chat.
- If this is assessed, check that AI-assisted coding is allowed, and make sure you can explain the code.
- Supabase and Render free services go to sleep; wake them before a review or interview.

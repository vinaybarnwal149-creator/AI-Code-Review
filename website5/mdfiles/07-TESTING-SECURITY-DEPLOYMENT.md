# 07. Testing, Security and Deployment

## 1. Testing
- Unit: validators, severity mapping, score, metrics, each analyzer with fixtures.
- Integration (Supertest): every endpoint, success and error codes, mock AI.
- Isolation: user A cannot read, list or delete user B's review, via API and directly via Supabase with A's token.
  A normal user cannot insert or update reviews or findings directly.
- E2E (Playwright): sign up or seeded login, paste review, upload review, search, delete, logout.
- Manual: 360 px and desktop, keyboard only, slow network, AI key removed.

## 2. Security checklist
- [ ] RLS and grants as in 04; secret key only on the server
- [ ] Token verified on every private route
- [ ] Zod validation; body and upload limits; extension and UTF-8 checks; file names sanitised
- [ ] helmet, CORS limited to WEB_ORIGIN, per-user and global rate limits
- [ ] Analyzer safety rules in 06
- [ ] AI output validated and sanitised
- [ ] No code, tokens or keys in logs; no stack traces to clients
- [ ] .env ignored by git; secret scan before first push; dependency audit reviewed

## 3. Deployment
1. Push to GitHub (private until checked for secrets).
2. Supabase: apply migrations to the hosted project.
3. Render: new Web Service from the repo, runtime Docker, Dockerfile `apps/api/Dockerfile` with the repo root as
   build context, health check `/api/health`, set all API variables. Listen on the PORT given by the host.
4. Vercel: import repo, root `apps/web` (include the shared package), set VITE_ variables, add an SPA rewrite to
   index.html.
5. Set WEB_ORIGIN on Render to the Vercel URL; set Supabase Site URL and redirect URLs to it.
6. Smoke test with a brand-new email address, including password reset.

## 4. Free plan limits to design and plan around
- Render free service sleeps after 15 minutes idle and takes about a minute to wake; files on disk are not kept.
- Supabase free project pauses after about a week of inactivity.
- Supabase's built-in email is for testing only (very low limit, restricted recipients): custom SMTP is required.
- Gemini free tier is rate limited per project; check current limits in Google AI Studio.
- Check provider terms and limits again on deployment day.

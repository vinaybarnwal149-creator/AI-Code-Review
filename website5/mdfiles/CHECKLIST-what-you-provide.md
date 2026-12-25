# What you need to provide

| Item | When | Required? | Why | Where it goes |
|---|---|---|---|---|
| Node.js, Python, Git, Antigravity | Start | Yes | Run the project | Your computer |
| Product name | M2 | No (default used) | Header, title, emails | Tell the agent |
| Logo / favicon | M2 | No | Branding | `apps/web/public/` |
| Landing page wording | M2 | No (drafted for you) | Public page | Edit the draft |
| Your name and contact email | M2 | No | Footer, privacy note | Tell the agent |
| Supabase URL, publishable key, secret key | M1 | Yes | Database and login | `.env` files; secret key in API only |
| Supabase database password | M1 | If using the CLI | Apply migrations | Type only when the CLI asks |
| SMTP host, port, user, password, sender | M1 | Yes for real users | Confirmation and reset emails | Supabase dashboard |
| Two test email addresses | M1 | Yes | Test that users cannot see each other's data | Sign up in the app |
| Gemini API key | M5 | Yes | AI review | `apps/api/.env`, later Render |
| GitHub account and empty repository | M9 (earlier is fine) | Yes | Submission and deployment | Connect to Render and Vercel |
| Render account | M9 | Yes | Host the API | Render dashboard |
| Vercel account | M9 | Yes | Host the website | Vercel dashboard |
| Custom domain | M9 | No | Nicer address | DNS records at your registrar |
| Demo video | M9 | Yes (deliverable) | Submission | You record it |

Not needed: payment details, images, site videos, GitHub API token. If a provider asks for a card, decide yourself
before entering it; the plan assumes free tiers.

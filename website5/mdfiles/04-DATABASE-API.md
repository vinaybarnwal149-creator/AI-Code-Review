# 04. Database and API

## 1. Schema (first migration)
```sql
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  email text not null,
  created_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_name text not null check (char_length(project_name) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, project_name),
  unique (id, user_id)
);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  review_type text not null check (review_type in ('paste','upload')),
  status text not null default 'queued'
    check (status in ('queued','analyzing','ai','completed','partial','failed')),
  overall_score int check (overall_score between 0 and 100),
  highest_severity text check (highest_severity in ('critical','high','medium','low')),
  summary text,
  explanation text,
  complexity_notes text,
  refactoring jsonb not null default '[]',
  metrics jsonb not null default '{}',
  languages text[] not null,
  ai_model text,
  error_message text,
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  foreign key (project_id, user_id) references public.projects(id, user_id) on delete cascade
);

create table public.review_files (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  file_name text not null,
  language text not null check (language in ('javascript','typescript','python')),
  content text not null,
  metrics jsonb not null default '{}',
  documentation text
);

create table public.review_findings (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  severity text not null check (severity in ('critical','high','medium','low')),
  category text not null check (category in ('syntax','bug','runtime','security','style','formatting',
    'unused','import','duplication','complexity','code_smell','performance','optimization',
    'best_practice','naming','refactoring')),
  source text not null check (source in ('static','ai')),
  rule_id text,
  issue text not null,
  explanation text not null,
  suggested_fix text,
  file_name text not null,
  line_number int
);

create index on public.reviews (user_id, created_at desc);
create index on public.review_files (review_id);
create index on public.review_findings (review_id);
```

## 2. Profile trigger
```sql
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'name',''), 80), new.email);
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();
```

## 3. Permissions and Row Level Security
Clients may read their own rows and delete their own reviews. Only the server (secret key) inserts or updates
review data, so results cannot be forged from the browser.
```sql
alter table public.profiles enable row level security;
alter table public.projects enable row level security;
alter table public.reviews enable row level security;
alter table public.review_files enable row level security;
alter table public.review_findings enable row level security;

revoke all on public.profiles, public.projects, public.reviews, public.review_files, public.review_findings
  from anon, authenticated;
grant select on public.profiles, public.projects, public.reviews, public.review_files, public.review_findings
  to authenticated;
grant update (name) on public.profiles to authenticated;
grant delete on public.reviews to authenticated;
grant all on public.profiles, public.projects, public.reviews, public.review_files, public.review_findings
  to service_role;

create policy own_profile_read on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy own_profile_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy own_projects on public.projects for select to authenticated using (user_id = (select auth.uid()));
create policy own_reviews_read on public.reviews for select to authenticated using (user_id = (select auth.uid()));
create policy own_reviews_delete on public.reviews for delete to authenticated using (user_id = (select auth.uid()));
create policy own_files on public.review_files for select to authenticated using (
  exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));
create policy own_findings on public.review_findings for select to authenticated using (
  exists (select 1 from public.reviews r where r.id = review_id and r.user_id = (select auth.uid())));
```
The API reads and deletes with a client carrying the user's token (RLS applies). Writes use the secret key and must
set user_id from the verified token, never from the request body. Saving the final result (findings + review update)
is done in one Postgres function, executable by service_role only, so it is atomic.

## 4. Authentication
Sign up, login, logout, reset and password change use the Supabase SDK in the web app. Configure Site URL and
redirect URLs for local and production. The API verifies `Authorization: Bearer <token>` with
`supabase.auth.getClaims(token)`.

## 5. REST API
Base `/api`. JSON. All routes except health need a token.
Errors: `{ "error": { "code": "VALIDATION", "message": "...", "details": [] } }`

| Method and path | Purpose | Success |
|---|---|---|
| GET /health | Liveness | 200 |
| GET /me | Profile | 200 |
| PATCH /me `{name}` | Edit name | 200 |
| POST /reviews | Create review. JSON `{title?, projectName?, language, code}` or multipart `files[]`, `title?`, `projectName?` | 202 `{id,status}` |
| GET /reviews | List. Query: q, language, type, severity, from, to, sort (newest, oldest, score_asc, score_desc), page, pageSize (max 50) | 200 `{items,page,total}` |
| GET /reviews/:id | Full report with files, findings, metrics | 200 |
| GET /reviews/:id/status | Progress | 200 `{status,error?}` |
| POST /reviews/:id/retry-ai | Retry AI on a partial review | 202 |
| DELETE /reviews/:id | Delete with files and findings | 204 |
| GET /projects | User's project names | 200 |
| GET /stats | Dashboard totals | 200 |

Status codes: 400 invalid, 401 no/bad token, 404 missing or not owned, 409 wrong state, 413 too large,
415 unsupported file, 429 rate limit, 500 safe generic message.
Defaults: project "Quick reviews"; title = first file name or "Pasted snippet". `q` matches title, project name
and file name; escape it and never build SQL or filters by string concatenation.

Deliverable: generate `docs/openapi.yaml` from the implemented routes.

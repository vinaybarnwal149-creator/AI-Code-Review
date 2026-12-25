-- 001_initial_schema.sql
-- AI Code Review Assistant initial database schema, RLS policies, triggers, and atomic save RPC.

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default '' check (char_length(name) <= 80),
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  project_name text not null check (char_length(project_name) between 1 and 100),
  created_at timestamptz not null default now(),
  unique (user_id, project_name),
  unique (id, user_id)
);

create table if not exists public.reviews (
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

create table if not exists public.review_files (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  file_name text not null,
  language text not null check (language in ('javascript','typescript','python')),
  content text not null,
  metrics jsonb not null default '{}',
  documentation text
);

create table if not exists public.review_findings (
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

create index if not exists idx_reviews_user_created on public.reviews (user_id, created_at desc);
create index if not exists idx_review_files_review on public.review_files (review_id);
create index if not exists idx_review_findings_review on public.review_findings (review_id);

-- Profile trigger
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, email)
  values (new.id, left(coalesce(new.raw_user_meta_data->>'name',''), 80), new.email);
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Row Level Security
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

-- Atomic save function (service_role only)
create or replace function public.save_review_result(
  p_review_id uuid,
  p_status text,
  p_overall_score int,
  p_highest_severity text,
  p_summary text,
  p_explanation text,
  p_complexity_notes text,
  p_refactoring jsonb,
  p_metrics jsonb,
  p_ai_model text,
  p_error_message text,
  p_files jsonb,
  p_findings jsonb
) returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_file jsonb;
  v_finding jsonb;
begin
  update public.reviews
  set
    status = p_status,
    overall_score = p_overall_score,
    highest_severity = p_highest_severity,
    summary = p_summary,
    explanation = p_explanation,
    complexity_notes = p_complexity_notes,
    refactoring = coalesce(p_refactoring, '[]'::jsonb),
    metrics = coalesce(p_metrics, '{}'::jsonb),
    ai_model = p_ai_model,
    error_message = p_error_message,
    completed_at = case when p_status in ('completed', 'partial', 'failed') then now() else null end
  where id = p_review_id;

  if p_files is not null then
    for v_file in select * from jsonb_array_elements(p_files)
    loop
      update public.review_files
      set
        metrics = coalesce(v_file->'metrics', metrics),
        documentation = coalesce(v_file->>'documentation', documentation)
      where review_id = p_review_id and file_name = v_file->>'file_name';
    end loop;
  end if;

  delete from public.review_findings where review_id = p_review_id;

  if p_findings is not null then
    for v_finding in select * from jsonb_array_elements(p_findings)
    loop
      insert into public.review_findings (
        review_id, severity, category, source, rule_id, issue, explanation, suggested_fix, file_name, line_number
      ) values (
        p_review_id,
        v_finding->>'severity',
        v_finding->>'category',
        v_finding->>'source',
        v_finding->>'rule_id',
        v_finding->>'issue',
        v_finding->>'explanation',
        v_finding->>'suggested_fix',
        v_finding->>'file_name',
        nullif(v_finding->>'line_number', '')::int
      );
    end loop;
  end if;
end $$;

revoke all on function public.save_review_result(uuid,text,int,text,text,text,text,jsonb,jsonb,text,text,jsonb,jsonb) from public, anon, authenticated;
grant execute on function public.save_review_result(uuid,text,int,text,text,text,text,jsonb,jsonb,text,text,jsonb,jsonb) to service_role;

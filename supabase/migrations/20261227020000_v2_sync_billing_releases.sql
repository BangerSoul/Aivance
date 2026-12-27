-- Additive idempotent migration for live project (already applied 20261227000000 init_aivance_v2).
-- Adds resumes, cover_letters, push_subscriptions, saved_searches, billing_events, app_releases,
-- hardens consume_ai_quota / handle_new_user, and provisions public `releases` Storage bucket.

create table if not exists public.resumes (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  role text,
  summary text,
  skills jsonb not null default '[]'::jsonb,
  experience jsonb not null default '[]'::jsonb,
  education text,
  template text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.cover_letters (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id text,
  company text,
  role text,
  tone text,
  content text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.saved_searches (
  id text not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  query text,
  country_code text,
  workplace text,
  type text,
  min_ats int default 0,
  direct_only boolean default false,
  last_seen_ids jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  primary key (user_id, id)
);

-- Extend entitlements with provider + interval metadata (nullable for backwards compatibility).
alter table public.entitlements
  add column if not exists provider text check (provider in ('razorpay', 'play', 'manual')),
  add column if not exists plan_interval text check (plan_interval in ('monthly', 'annual')),
  add column if not exists external_subscription_id text;

-- Idempotent webhook / purchase verification log (service_role only).
create table if not exists public.billing_events (
  id text primary key,
  provider text not null check (provider in ('razorpay', 'play')),
  user_id uuid references auth.users(id) on delete set null,
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Public release metadata for private-repo-safe in-app updates (pro & foss APKs).
create table if not exists public.app_releases (
  id uuid primary key default gen_random_uuid(),
  edition text not null check (edition in ('pro', 'foss')),
  version text not null,
  version_code int not null,
  apk_url text not null,
  sha256 text,
  notes text,
  published_at timestamptz not null default now(),
  unique (edition, version)
);

alter table public.resumes enable row level security;
alter table public.cover_letters enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.saved_searches enable row level security;
alter table public.billing_events enable row level security;
alter table public.app_releases enable row level security;

drop policy if exists "own resumes" on public.resumes;
create policy "own resumes" on public.resumes for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "own cover_letters" on public.cover_letters;
create policy "own cover_letters" on public.cover_letters for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own push subscriptions" on public.push_subscriptions;
create policy "Users manage own push subscriptions" on public.push_subscriptions for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own saved searches" on public.saved_searches;
create policy "Users manage own saved searches" on public.saved_searches for all using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

drop policy if exists "read own ai_usage" on public.ai_usage;
create policy "read own ai_usage" on public.ai_usage for select using ((select auth.uid()) = user_id);

drop policy if exists "public read app_releases" on public.app_releases;
create policy "public read app_releases" on public.app_releases for select using (true);

-- Drop old zero-user-arg RPC signature if present and replace with hardened service_role-only version.
drop function if exists public.consume_ai_quota(text, text);

create or replace function public.consume_ai_quota(p_user_id uuid, p_application_key text, p_action text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_limit int;
  v_used int;
  v_period text := to_char(now() at time zone 'utc', 'YYYY-MM');
begin
  if p_user_id is null then
    raise exception 'p_user_id is required';
  end if;

  insert into public.entitlements (user_id) values (p_user_id) on conflict (user_id) do nothing;
  select plan, tailored_apps_limit into v_plan, v_limit from public.entitlements where user_id = p_user_id;
  v_limit := coalesce(v_limit, 3);

  if v_plan = 'pro' then
    insert into public.ai_usage (user_id, period_month, application_key, action)
    values (p_user_id, v_period, p_application_key, p_action)
    on conflict (user_id, period_month, application_key) do nothing;
    return jsonb_build_object('plan', 'pro', 'allowed', true, 'used', 0, 'limit', -1, 'periodMonth', v_period);
  end if;

  select count(distinct application_key) into v_used
  from public.ai_usage where user_id = p_user_id and period_month = v_period;

  if exists (
    select 1 from public.ai_usage
    where user_id = p_user_id and period_month = v_period and application_key = p_application_key
  ) then
    return jsonb_build_object('plan', 'free', 'allowed', true, 'used', v_used, 'limit', v_limit, 'periodMonth', v_period);
  end if;

  if v_used >= v_limit then
    return jsonb_build_object('plan', 'free', 'allowed', false, 'used', v_used, 'limit', v_limit, 'periodMonth', v_period);
  end if;

  insert into public.ai_usage (user_id, period_month, application_key, action)
  values (p_user_id, v_period, p_application_key, p_action);
  return jsonb_build_object('plan', 'free', 'allowed', true, 'used', v_used + 1, 'limit', v_limit, 'periodMonth', v_period);
end;
$$;

revoke execute on function public.consume_ai_quota(uuid, text, text) from public, anon, authenticated;
grant execute on function public.consume_ai_quota(uuid, text, text) to service_role;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into public.entitlements (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

-- Provision public Storage bucket for release APKs (writes restricted to service_role).
insert into storage.buckets (id, name, public)
values ('releases', 'releases', true)
on conflict (id) do update set public = true;

drop policy if exists "public read releases bucket" on storage.objects;
create policy "public read releases bucket" on storage.objects
  for select using (bucket_id = 'releases');

create table if not exists profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  career_stage text,
  career_field text,
  target_role text,
  skills jsonb default '[]'::jsonb,
  country_code text,
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists applications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  job_id text,
  job_url text,
  company text,
  role text,
  location text,
  comp text,
  stage text,
  source text,
  resume_name text,
  next_step text,
  closed boolean default false,
  follow_up_snoozed_until timestamptz,
  follow_up_notified_at timestamptz,
  interview_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists entitlements (
  user_id uuid primary key references auth.users(id) on delete cascade,
  plan text not null default 'free' check (plan in ('free','pro')),
  period_start date,
  tailored_apps_limit int default 3,
  renews_at timestamptz,
  updated_at timestamptz not null default now()
);

create table if not exists ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  period_month text not null,
  application_key text not null,
  action text,
  created_at timestamptz not null default now(),
  unique (user_id, period_month, application_key)
);

alter table profiles enable row level security;
alter table applications enable row level security;
alter table entitlements enable row level security;
alter table ai_usage enable row level security;

create policy "own profile" on profiles for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "own applications" on applications for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "read own entitlements" on entitlements for select using (auth.uid() = user_id);

create or replace function consume_ai_quota(p_application_key text, p_action text)
returns jsonb
language plpgsql
security definer
as $$
declare
  v_user uuid := auth.uid();
  v_plan text;
  v_used int;
  v_limit int := 3;
  v_period text := to_char(now(), 'YYYY-MM');
begin
  select plan into v_plan from entitlements where user_id = v_user;
  if v_plan is null then
    insert into entitlements (user_id) values (v_user);
    v_plan := 'free';
  end if;
  if v_plan = 'pro' then
    insert into ai_usage (user_id, period_month, application_key, action)
    values (v_user, v_period, p_application_key, p_action)
    on conflict (user_id, period_month, application_key) do nothing;
    return jsonb_build_object('plan', 'pro', 'allowed', true, 'used', 0, 'limit', -1);
  end if;
  select count(distinct application_key) into v_used
  from ai_usage where user_id = v_user and period_month = v_period;
  if exists (select 1 from ai_usage where user_id = v_user and period_month = v_period and application_key = p_application_key) then
    return jsonb_build_object('plan', 'free', 'allowed', true, 'used', v_used, 'limit', v_limit);
  end if;
  if v_used >= v_limit then
    return jsonb_build_object('plan', 'free', 'allowed', false, 'used', v_used, 'limit', v_limit);
  end if;
  insert into ai_usage (user_id, period_month, application_key, action)
  values (v_user, v_period, p_application_key, p_action);
  return jsonb_build_object('plan', 'free', 'allowed', true, 'used', v_used + 1, 'limit', v_limit);
end;
$$;

create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
as $$
begin
  insert into profiles (user_id) values (new.id) on conflict (user_id) do nothing;
  insert into entitlements (user_id) values (new.id) on conflict (user_id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();
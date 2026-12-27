-- Push subscriptions for web push alerts
create table if not exists public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  created_at timestamptz not null default now()
);

alter table public.push_subscriptions enable row level security;

create policy "Users manage own push subscriptions"
  on public.push_subscriptions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Saved searches synced for backend push checks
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

alter table public.saved_searches enable row level security;

create policy "Users manage own saved searches"
  on public.saved_searches
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
-- Habit tracker schema: one row per user per table (settings) or
-- user-scoped rows (habits/logs/challenges), all guarded by RLS so a user
-- can only ever see/write their own data.

create table if not exists public.habits (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  emoji text not null,
  type text not null check (type in ('binary', 'count')),
  target_count integer not null,
  reminder_time text,
  archived boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.habit_logs (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_id text not null references public.habits(id) on delete cascade,
  date date not null,
  count integer not null default 0,
  updated_at timestamptz not null default now(),
  unique (habit_id, date)
);

create table if not exists public.challenges (
  id text primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  habit_ids text[] not null,
  length_days integer not null,
  start_date date not null,
  completed_dates date[] not null default '{}',
  status text not null check (status in ('active', 'completed', 'failed', 'cancelled')),
  reward_claimed boolean not null default false,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  onboarding_complete boolean not null default false,
  notifications_enabled boolean not null default false,
  updated_at timestamptz not null default now()
);

create index if not exists habits_user_id_idx on public.habits (user_id);
create index if not exists habit_logs_user_id_idx on public.habit_logs (user_id);
create index if not exists challenges_user_id_idx on public.challenges (user_id);

alter table public.habits enable row level security;
alter table public.habit_logs enable row level security;
alter table public.challenges enable row level security;
alter table public.user_settings enable row level security;

create policy "habits_owner_all" on public.habits
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "habit_logs_owner_all" on public.habit_logs
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "challenges_owner_all" on public.challenges
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "user_settings_owner_all" on public.user_settings
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

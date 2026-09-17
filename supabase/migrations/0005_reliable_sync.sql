-- Makes account sync self-protecting, so a reset or delete can't be undone
-- by a phone that is still holding old data.
--
-- Self-contained: it repeats 0003 and 0004 (both idempotent), so a project
-- that never got those only needs this one file. Safe to re-run.
--
-- Apply once: Supabase dashboard -> SQL Editor -> paste this file -> Run,
-- or `SUPABASE_ACCESS_TOKEN=... node scripts/apply-migrations.mjs 0005_reliable_sync.sql`.

-- 1. Columns the app writes (from 0003 and 0004).
alter table public.habits add column if not exists deleted_at timestamptz;

alter table public.habits
  add column if not exists reminder_times text[] not null default '{}';

update public.habits
  set reminder_times = array[reminder_time]
  where reminder_time is not null and reminder_times = '{}';

-- 2. When the user last reset their data. Anything written with an older
--    updated_at belongs to the data that reset wiped.
alter table public.user_settings add column if not exists data_reset_at timestamptz;

-- 3. The server refuses writes that would bring old data back. Every client
--    push is an upsert, so without this whichever device writes last wins,
--    even when what it writes is days old — e.g. a phone that was offline
--    during a reset pushing its cached habits back up. Rejected rows are
--    skipped silently (the trigger returns NULL), not raised as errors: the
--    client merges on its next pull and simply drops what the server kept out.

create or replace function public.sync_reject_stale_write()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  reset_at timestamptz;
begin
  -- An older copy of a row never overwrites a newer one.
  if tg_op = 'UPDATE' and new.updated_at < old.updated_at then
    return null;
  end if;

  -- Nothing from before the user's last reset is accepted.
  select s.data_reset_at into reset_at
    from public.user_settings s
    where s.user_id = new.user_id;
  if reset_at is not null and new.updated_at < reset_at then
    return null;
  end if;

  return new;
end;
$$;

drop trigger if exists habits_reject_stale_write on public.habits;
create trigger habits_reject_stale_write
  before insert or update on public.habits
  for each row execute function public.sync_reject_stale_write();

drop trigger if exists habit_logs_reject_stale_write on public.habit_logs;
create trigger habit_logs_reject_stale_write
  before insert or update on public.habit_logs
  for each row execute function public.sync_reject_stale_write();

drop trigger if exists challenges_reject_stale_write on public.challenges;
create trigger challenges_reject_stale_write
  before insert or update on public.challenges
  for each row execute function public.sync_reject_stale_write();

-- Settings: same last-write-wins guard, and the reset marker only ever moves
-- forward, so a device that hasn't heard about a reset can't clear it.
create or replace function public.sync_guard_settings()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if new.updated_at < old.updated_at then
    return null;
  end if;
  if old.data_reset_at is not null
     and (new.data_reset_at is null or new.data_reset_at < old.data_reset_at) then
    new.data_reset_at := old.data_reset_at;
  end if;
  return new;
end;
$$;

drop trigger if exists user_settings_guard on public.user_settings;
create trigger user_settings_guard
  before update on public.user_settings
  for each row execute function public.sync_guard_settings();

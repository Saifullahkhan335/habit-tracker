-- A habit can now have more than one reminder a day: a count habit gets one
-- time per daily target, so "4x / day" schedules four notifications.
--
-- The old single-value reminder_time column is left in place, and backfilled
-- into the new list, so a device still running an older build keeps working
-- against the same project instead of losing its reminder.

alter table public.habits
  add column if not exists reminder_times text[] not null default '{}';

update public.habits
  set reminder_times = array[reminder_time]
  where reminder_time is not null and reminder_times = '{}';

import { supabase } from '../lib/supabase';
import type { AppState, Challenge, Habit, HabitLog, Settings } from '../types';

// Optimistic local-first sync: the UI always reads/writes the local cache
// immediately (see storage.ts), and every mutation is separately pushed to
// Supabase in the background here. Pushes are fire-and-forget — if one
// fails (offline, etc.) the local write already succeeded, and the next
// pushAll() (called on app foreground) reconciles the full state. Conflicts
// resolve by updatedAt, last write wins.

function habitToRow(h: Habit, userId: string) {
  return {
    id: h.id,
    user_id: userId,
    name: h.name,
    emoji: h.emoji,
    type: h.type,
    target_count: h.targetCount,
    reminder_times: h.reminderTimes,
    created_at: h.createdAt,
    archived: h.archived,
    deleted_at: h.deletedAt,
    updated_at: h.updatedAt,
  };
}

function rowToHabit(r: any): Habit {
  return {
    id: r.id,
    name: r.name,
    emoji: r.emoji,
    type: r.type,
    targetCount: r.target_count,
    // reminder_time is the pre-multi-reminder column, still populated for
    // rows last written by an older build of the app.
    reminderTimes: r.reminder_times ?? (r.reminder_time ? [r.reminder_time] : []),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    archived: r.archived,
    deletedAt: r.deleted_at ?? null,
  };
}

function logToRow(l: HabitLog, userId: string) {
  return {
    id: l.id,
    user_id: userId,
    habit_id: l.habitId,
    date: l.date,
    count: l.count,
    updated_at: l.updatedAt,
  };
}

function rowToLog(r: any): HabitLog {
  return {
    id: r.id,
    habitId: r.habit_id,
    date: r.date,
    count: r.count,
    updatedAt: r.updated_at,
  };
}

function challengeToRow(c: Challenge, userId: string) {
  return {
    id: c.id,
    user_id: userId,
    habit_ids: c.habitIds,
    length_days: c.lengthDays,
    start_date: c.startDate,
    completed_dates: c.completedDates,
    status: c.status,
    reward_claimed: c.rewardClaimed,
    updated_at: c.updatedAt,
  };
}

function rowToChallenge(r: any): Challenge {
  return {
    id: r.id,
    habitIds: r.habit_ids,
    lengthDays: r.length_days,
    startDate: r.start_date,
    completedDates: r.completed_dates,
    status: r.status,
    rewardClaimed: r.reward_claimed,
    updatedAt: r.updated_at,
  };
}

function settingsToRow(s: Settings, userId: string) {
  return {
    user_id: userId,
    onboarding_complete: s.onboardingComplete,
    notifications_enabled: s.notificationsEnabled,
    updated_at: s.updatedAt,
  };
}

function rowToSettings(r: any): Settings {
  return {
    onboardingComplete: r.onboarding_complete,
    notificationsEnabled: r.notifications_enabled,
    updatedAt: r.updated_at,
  };
}

// pushAll fans out one request per habit, log and challenge, so a failure
// that affects the whole table — a missing column, a broken foreign key —
// used to produce an identical warning for every single row, on every sync.
// Each distinct table+code is reported once per app run instead: the problem
// is still visible, without burying the console (or LogBox on a phone).
const reportedFailures = new Set<string>();

function logPushFailure(table: string, error: unknown) {
  if (!error) return;
  const { code, message } = (error ?? {}) as { code?: string; message?: string };
  const key = `${table}:${code ?? 'unknown'}`;
  if (reportedFailures.has(key)) return;
  reportedFailures.add(key);

  // PGRST204 is PostgREST rejecting a column this build writes but the
  // project doesn't have — i.e. a migration hasn't been applied. Nothing
  // about the app can fix that, so point at what does.
  if (code === 'PGRST204') {
    console.warn(
      `[sync] ${table}: ${message}\n` +
        '[sync] Supabase is behind this build — apply the pending migrations in ' +
        'supabase/migrations/ (see scripts/apply-migrations.mjs). Local data is ' +
        'unaffected; nothing syncs to the cloud until then.'
    );
    return;
  }

  console.warn(`[sync] failed to push ${table}:`, error);
}

export async function pushHabit(userId: string, habit: Habit): Promise<void> {
  const { error } = await supabase.from('habits').upsert(habitToRow(habit, userId));
  logPushFailure('habits', error);
}

// Deleting a habit upserts it as a tombstone (deletedAt set) rather than
// removing the row, because mergeState unions local and remote habits by id:
// a row that just disappeared from Supabase would be restored by any device
// that still has it cached. Its logs are deleted outright — once the habit
// is tombstoned nothing needs to know about them individually.
export async function deleteHabitRemote(userId: string, tombstone: Habit): Promise<void> {
  const { error } = await supabase.from('habits').upsert(habitToRow(tombstone, userId));
  logPushFailure('habits', error);
  const { error: logsError } = await supabase
    .from('habit_logs')
    .delete()
    .eq('user_id', userId)
    .eq('habit_id', tombstone.id);
  logPushFailure('habit_logs', logsError);
}

export async function pushLog(userId: string, log: HabitLog): Promise<void> {
  const { error } = await supabase.from('habit_logs').upsert(logToRow(log, userId));
  logPushFailure('habit_logs', error);
}

export async function pushChallenge(userId: string, challenge: Challenge): Promise<void> {
  const { error } = await supabase.from('challenges').upsert(challengeToRow(challenge, userId));
  logPushFailure('challenges', error);
}

export async function pushSettings(userId: string, settings: Settings): Promise<void> {
  const { error } = await supabase.from('user_settings').upsert(settingsToRow(settings, userId));
  logPushFailure('user_settings', error);
}

// Re-pushes the entire local state as upserts. Cheap enough for a habit
// tracker's data volume, and it's the mechanism that heals any mutation
// that failed to push earlier (offline, transient error) — call it whenever
// the app comes back to the foreground or regains connectivity.
export async function pushAll(userId: string, state: AppState): Promise<void> {
  await Promise.all([
    ...state.habits.map((h) => pushHabit(userId, h)),
    // Re-applying the tombstones is what heals a delete whose push failed
    // while offline — pushAll alone can't, since a deleted habit is no
    // longer in state.habits to be re-upserted.
    ...state.deletedHabits.map((h) => deleteHabitRemote(userId, h)),
    ...state.logs.map((l) => pushLog(userId, l)),
    ...state.challenges.map((c) => pushChallenge(userId, c)),
    pushSettings(userId, state.settings),
  ]);
}

// The user-facing "reset everything" (Settings). Habits go up as tombstones
// rather than being deleted, for the same reason a single delete does (see
// deleteHabitRemote): a device that still has them cached would union them
// back in on its next pull and push them straight back, silently undoing the
// reset. Logs and challenges are removed outright — neither means anything
// without its habit, and no device can resurrect a log whose habit is
// tombstoned (mergeState drops those).
export async function resetRemote(userId: string, state: AppState): Promise<void> {
  const [logsRes, challengesRes] = await Promise.all([
    supabase.from('habit_logs').delete().eq('user_id', userId),
    supabase.from('challenges').delete().eq('user_id', userId),
  ]);
  logPushFailure('habit_logs', logsRes.error);
  logPushFailure('challenges', challengesRes.error);

  await Promise.all([
    ...state.deletedHabits.map((h) => pushHabit(userId, h)),
    pushSettings(userId, state.settings),
  ]);
}

// Deletes every row this user owns from Supabase. Used by the dev tools
// "reset all app data" action — without this, a local-only reset gets
// silently undone by the next background pull restoring everything from
// the cloud copy.
export async function deleteAllRemote(userId: string): Promise<void> {
  await Promise.all([
    supabase.from('habits').delete().eq('user_id', userId),
    supabase.from('habit_logs').delete().eq('user_id', userId),
    supabase.from('challenges').delete().eq('user_id', userId),
    supabase.from('user_settings').delete().eq('user_id', userId),
  ]);
}

export async function pullAll(userId: string): Promise<AppState | null> {
  const [habitsRes, logsRes, challengesRes, settingsRes] = await Promise.all([
    supabase.from('habits').select('*').eq('user_id', userId),
    supabase.from('habit_logs').select('*').eq('user_id', userId),
    supabase.from('challenges').select('*').eq('user_id', userId),
    supabase.from('user_settings').select('*').eq('user_id', userId).maybeSingle(),
  ]);

  if (habitsRes.error || logsRes.error || challengesRes.error || settingsRes.error) {
    console.warn('[sync] failed to pull remote state:', {
      habits: habitsRes.error,
      logs: logsRes.error,
      challenges: challengesRes.error,
      settings: settingsRes.error,
    });
    return null;
  }

  const allHabits = (habitsRes.data ?? []).map(rowToHabit);

  return {
    habits: allHabits.filter((h) => !h.deletedAt),
    deletedHabits: allHabits.filter((h) => !!h.deletedAt),
    logs: (logsRes.data ?? []).map(rowToLog),
    challenges: (challengesRes.data ?? []).map(rowToChallenge),
    settings: settingsRes.data
      ? rowToSettings(settingsRes.data)
      : { onboardingComplete: false, notificationsEnabled: false, updatedAt: new Date(0).toISOString() },
  };
}

function mergeById<T extends { id: string; updatedAt: string }>(local: T[], remote: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of local) byId.set(item.id, item);
  for (const item of remote) {
    const existing = byId.get(item.id);
    if (!existing || new Date(item.updatedAt) > new Date(existing.updatedAt)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

// Merges the local cache with the freshly pulled remote state, field-by-
// field last-write-wins for settings and id-based last-write-wins for the
// rest, so neither a local change made just before login nor a change made
// on another device gets silently dropped.
export function mergeState(local: AppState, remote: AppState): AppState {
  // Habits and their tombstones merge as one list so a deletion is just
  // another last-write-wins update: deleting on one device beats an older
  // edit on another, and an edit made after the delete wins instead.
  const habits = mergeById(
    [...local.habits, ...local.deletedHabits],
    [...remote.habits, ...remote.deletedHabits]
  );
  const deletedHabits = habits.filter((h) => !!h.deletedAt);
  const deletedIds = new Set(deletedHabits.map((h) => h.id));

  return {
    habits: habits.filter((h) => !h.deletedAt),
    deletedHabits,
    // Drops logs the other side still had for a habit deleted here.
    logs: mergeById(local.logs, remote.logs).filter((l) => !deletedIds.has(l.habitId)),
    challenges: mergeById(local.challenges, remote.challenges),
    settings:
      new Date(remote.settings.updatedAt) > new Date(local.settings.updatedAt)
        ? remote.settings
        : local.settings,
  };
}

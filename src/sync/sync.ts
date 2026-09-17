import { supabase } from '../lib/supabase';
import type { AppState, Challenge, Habit, HabitLog, Settings } from '../types';

// Local-first sync: the UI always reads/writes the local cache immediately
// (see storage.ts), and every mutation is separately pushed to Supabase in
// the background here. A push that fails (offline, etc.) is healed by the
// next syncWithRemote(), which runs at login and whenever the app returns to
// the foreground: it pulls the account, merges it with the device's copy,
// and pushes back only what the device has that's newer.
//
// Conflicts resolve by updatedAt, last write wins — enforced on the server
// too (migration 0005), so a stale device can't overwrite newer data or
// restore data from before a reset just by being the last one to write.

type Row = Record<string, unknown>;

function habitToRow(h: Habit, userId: string): Row {
  return {
    id: h.id,
    user_id: userId,
    name: h.name,
    emoji: h.emoji,
    type: h.type,
    target_count: h.targetCount,
    reminder_times: h.reminderTimes,
    // The pre-multi-reminder column, kept filled so a project that hasn't
    // got reminder_times yet still round-trips the first reminder.
    reminder_time: h.reminderTimes[0] ?? null,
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
    reminderTimes:
      r.reminder_times && r.reminder_times.length > 0
        ? r.reminder_times
        : r.reminder_time
          ? [r.reminder_time]
          : [],
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    archived: r.archived,
    deletedAt: r.deleted_at ?? null,
  };
}

function logToRow(l: HabitLog, userId: string): Row {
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

function challengeToRow(c: Challenge, userId: string): Row {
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

function settingsToRow(s: Settings, userId: string): Row {
  return {
    user_id: userId,
    onboarding_complete: s.onboardingComplete,
    notifications_enabled: s.notificationsEnabled,
    data_reset_at: s.dataResetAt,
    updated_at: s.updatedAt,
  };
}

function rowToSettings(r: any): Settings {
  return {
    onboardingComplete: r.onboarding_complete,
    notificationsEnabled: r.notifications_enabled,
    dataResetAt: r.data_reset_at ?? null,
    updatedAt: r.updated_at,
  };
}

// Each distinct failure is reported once per app run: a problem affecting a
// whole table would otherwise repeat for every row on every sync.
const reportedFailures = new Set<string>();

function logPushFailure(table: string, error: unknown) {
  if (!error) return;
  const { code } = (error ?? {}) as { code?: string };
  const key = `${table}:${code ?? 'unknown'}`;
  if (reportedFailures.has(key)) return;
  reportedFailures.add(key);
  console.warn(`[sync] failed to push ${table}:`, error);
}

// Columns the connected project turned out not to have, per table. A
// project whose migrations lag behind the app used to reject every write to
// that table outright (PostgREST PGRST204), which silently stopped all
// syncing. Now the missing column is dropped from the payload and the write
// retried, so everything the project *can* store still gets stored.
const missingColumns = new Map<string, Set<string>>();

function hasColumn(table: string, column: string): boolean {
  return !missingColumns.get(table)?.has(column);
}

async function upsertRows(table: string, rows: Row[]): Promise<void> {
  if (rows.length === 0) return;
  for (;;) {
    const missing = missingColumns.get(table);
    const payload = missing
      ? rows.map((row) => Object.fromEntries(Object.entries(row).filter(([k]) => !missing.has(k))))
      : rows;
    const { error } = await supabase.from(table).upsert(payload);
    if (!error) return;

    // "Could not find the 'deleted_at' column of 'habits' in the schema cache"
    const column = error.code === 'PGRST204' ? /the '([^']+)' column/.exec(error.message)?.[1] : undefined;
    if (column && !missing?.has(column)) {
      missingColumns.set(table, new Set([...(missing ?? []), column]));
      console.warn(
        `[sync] ${table}.${column} is missing — Supabase is behind this build. Apply ` +
          'supabase/migrations/0005_reliable_sync.sql; syncing continues without that column until then.'
      );
      continue;
    }
    logPushFailure(table, error);
    return;
  }
}

// Habits go through here, never a bare upsert, because a deleted habit needs
// more than its row written: its logs are removed, and on a project without
// deleted_at the tombstone can't be stored, so the row is deleted instead —
// otherwise it would be saved as a live habit and come back on next login.
async function pushHabits(userId: string, habits: Habit[]): Promise<void> {
  if (habits.length === 0) return;
  await upsertRows('habits', habits.map((h) => habitToRow(h, userId)));

  const deletedIds = habits.filter((h) => h.deletedAt).map((h) => h.id);
  if (deletedIds.length === 0) return;
  const { error: logsError } = await supabase
    .from('habit_logs')
    .delete()
    .eq('user_id', userId)
    .in('habit_id', deletedIds);
  logPushFailure('habit_logs', logsError);
  if (!hasColumn('habits', 'deleted_at')) {
    const { error } = await supabase.from('habits').delete().eq('user_id', userId).in('id', deletedIds);
    logPushFailure('habits', error);
  }
}

export async function pushHabit(userId: string, habit: Habit): Promise<void> {
  await pushHabits(userId, [habit]);
}

// Deleting a habit upserts it as a tombstone (deletedAt set) rather than
// removing the row, because mergeState unions local and remote habits by id:
// a row that just disappeared from Supabase would be restored by any device
// that still has it cached.
export async function deleteHabitRemote(userId: string, tombstone: Habit): Promise<void> {
  await pushHabits(userId, [tombstone]);
}

export async function pushLog(userId: string, log: HabitLog): Promise<void> {
  await upsertRows('habit_logs', [logToRow(log, userId)]);
}

export async function pushChallenge(userId: string, challenge: Challenge): Promise<void> {
  await upsertRows('challenges', [challengeToRow(challenge, userId)]);
}

export async function pushSettings(userId: string, settings: Settings): Promise<void> {
  await upsertRows('user_settings', [settingsToRow(settings, userId)]);
}

// Items in `mine` the server doesn't have, or has an older copy of.
function newerThan<T extends { id: string; updatedAt: string }>(mine: T[], theirs: T[]): T[] {
  const byId = new Map(theirs.map((t) => [t.id, t]));
  return mine.filter((m) => {
    const t = byId.get(m.id);
    return !t || Date.parse(m.updatedAt) > Date.parse(t.updatedAt);
  });
}

// Pushes whatever the merged state has that the server's copy lacks. Habits
// go first so the logs and challenges that reference them have a row to
// point at.
async function pushChanges(userId: string, merged: AppState, remote: AppState): Promise<void> {
  await pushHabits(
    userId,
    newerThan([...merged.habits, ...merged.deletedHabits], [...remote.habits, ...remote.deletedHabits])
  );
  const settingsNewer =
    Date.parse(merged.settings.updatedAt) > Date.parse(remote.settings.updatedAt) ||
    merged.settings.dataResetAt !== remote.settings.dataResetAt;
  await Promise.all([
    upsertRows('habit_logs', newerThan(merged.logs, remote.logs).map((l) => logToRow(l, userId))),
    upsertRows(
      'challenges',
      newerThan(merged.challenges, remote.challenges).map((c) => challengeToRow(c, userId))
    ),
    settingsNewer ? pushSettings(userId, merged.settings) : Promise.resolve(),
  ]);
}

// One full round trip: pull the account, merge it with `local`, push back
// what's newer here. Returns the account's current state, which the caller
// merges into whatever the app holds by then (see MERGE_REMOTE in
// AppContext) — or null when the pull failed, e.g. offline, in which case
// nothing was pushed and the device keeps its own copy until the next try.
export async function syncWithRemote(userId: string, local: AppState): Promise<AppState | null> {
  const remote = await pullAll(userId);
  if (!remote) return null;
  await pushChanges(userId, mergeState(local, remote), remote);
  return remote;
}

// The user-facing "reset everything" (Settings). `state` is the already-
// reset local state, whose settings.dataResetAt marks the moment. The reset
// marker goes up first, so from then on the server refuses any older data a
// device tries to push back (migration 0005); then every row from before the
// reset is removed. Logs go with their habits (on delete cascade). The
// tombstones are written too, for projects without the reset marker yet.
export async function resetRemote(userId: string, state: AppState): Promise<void> {
  const resetAt = state.settings.dataResetAt;
  if (!resetAt) return;
  await pushSettings(userId, state.settings);

  const [habitsRes, logsRes, challengesRes] = await Promise.all([
    supabase.from('habits').delete().eq('user_id', userId).lt('updated_at', resetAt),
    supabase.from('habit_logs').delete().eq('user_id', userId),
    supabase.from('challenges').delete().eq('user_id', userId),
  ]);
  logPushFailure('habits', habitsRes.error);
  logPushFailure('habit_logs', logsRes.error);
  logPushFailure('challenges', challengesRes.error);

  await pushHabits(userId, state.deletedHabits);
}

// The dev tools "reset all app data": removes every habit, log and challenge
// and puts the account back through onboarding. `settings` carries the reset
// marker, for the same reason as resetRemote.
export async function wipeRemote(userId: string, settings: Settings): Promise<void> {
  await pushSettings(userId, settings);
  const results = await Promise.all([
    supabase.from('habits').delete().eq('user_id', userId),
    supabase.from('habit_logs').delete().eq('user_id', userId),
    supabase.from('challenges').delete().eq('user_id', userId),
  ]);
  results.forEach((r) => logPushFailure('wipe', r.error));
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
      : {
          onboardingComplete: false,
          notificationsEnabled: false,
          dataResetAt: null,
          updatedAt: new Date(0).toISOString(),
        },
  };
}

function mergeById<T extends { id: string; updatedAt: string }>(local: T[], remote: T[]): T[] {
  const byId = new Map<string, T>();
  for (const item of local) byId.set(item.id, item);
  for (const item of remote) {
    const existing = byId.get(item.id);
    if (!existing || Date.parse(item.updatedAt) > Date.parse(existing.updatedAt)) {
      byId.set(item.id, item);
    }
  }
  return Array.from(byId.values());
}

function latest(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return Date.parse(a) >= Date.parse(b) ? a : b;
}

// Merges the device's copy with the account's, id-based last-write-wins, so
// neither a change made offline here nor one made on another device gets
// silently dropped. Anything last touched before the account's most recent
// reset is dropped from both sides: that's what stops a phone that missed
// the reset from showing — and pushing back — the data it wiped.
export function mergeState(local: AppState, remote: AppState): AppState {
  const resetAt = latest(local.settings.dataResetAt, remote.settings.dataResetAt);
  const afterReset = <T extends { updatedAt: string }>(items: T[]): T[] =>
    resetAt ? items.filter((i) => Date.parse(i.updatedAt) >= Date.parse(resetAt)) : items;

  // Habits and their tombstones merge as one list so a deletion is just
  // another last-write-wins update: deleting on one device beats an older
  // edit on another, and an edit made after the delete wins instead.
  const habits = afterReset(
    mergeById([...local.habits, ...local.deletedHabits], [...remote.habits, ...remote.deletedHabits])
  );
  const liveIds = new Set(habits.filter((h) => !h.deletedAt).map((h) => h.id));

  const settings =
    Date.parse(remote.settings.updatedAt) > Date.parse(local.settings.updatedAt)
      ? remote.settings
      : local.settings;

  return {
    habits: habits.filter((h) => !h.deletedAt),
    deletedHabits: habits.filter((h) => !!h.deletedAt),
    // A log only means something while its habit exists.
    logs: afterReset(mergeById(local.logs, remote.logs)).filter((l) => liveIds.has(l.habitId)),
    challenges: afterReset(mergeById(local.challenges, remote.challenges)),
    settings: { ...settings, dataResetAt: resetAt },
  };
}

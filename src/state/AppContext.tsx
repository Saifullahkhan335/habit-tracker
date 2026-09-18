import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import { AppState as RNAppState } from 'react-native';
import type { AppState, Challenge, Habit, HabitType, Settings } from '../types';
import { defaultState, loadState, saveState } from '../storage/storage';
import { addDays, isDoneOnDate, todayKey } from '../features/habits/habitLogic';
import { useReward } from '../features/reward/RewardContext';
import { feedback } from '../features/feedback/feedback';
import {
  addReminderActionListener,
  cancelAllReminders,
  cancelHabitReminder,
  rescheduleAllReminders,
  scheduleHabitReminder,
  snoozeHabitReminder,
  type ReminderAction,
} from '../features/notifications/notifications';
import { setOverrideDate } from '../dev/clock';
import { useAuth } from '../features/auth/AuthContext';
import {
  deleteHabitRemote,
  mergeState,
  pushChallenge,
  pushHabit,
  pushLog,
  pushSettings,
  resetRemote,
  syncWithRemote,
  wipeRemote,
} from '../sync/sync';

type Action =
  | { type: 'HYDRATE'; state: AppState }
  // The account's copy, as just pulled. Merged into the current state rather
  // than replacing it, so a change made while the pull was in flight survives.
  | { type: 'MERGE_REMOTE'; remote: AppState }
  | { type: 'ADD_HABIT'; habit: Habit }
  | { type: 'UPDATE_HABIT'; habit: Habit }
  | { type: 'DELETE_HABIT'; habitId: string; deletedAt: string }
  | { type: 'SET_LOG_COUNT'; habitId: string; date: string; count: number }
  | { type: 'ADD_CHALLENGE'; challenge: Challenge }
  | { type: 'UPDATE_CHALLENGE'; challenge: Challenge }
  | { type: 'RECONCILE_CHALLENGES' }
  | { type: 'UPDATE_SETTINGS'; settings: Partial<Settings> }
  | { type: 'REFRESH' };

function nextExpectedDate(challenge: Challenge): string {
  return addDays(challenge.startDate, challenge.completedDates.length);
}

function reconcile(state: AppState): AppState {
  const today = todayKey();
  let changed = false;
  const challenges = state.challenges.map((c) => {
    if (c.status !== 'active') return c;
    if (today > nextExpectedDate(c)) {
      changed = true;
      return { ...c, status: 'failed' as const, updatedAt: new Date().toISOString() };
    }
    return c;
  });
  return changed ? { ...state, challenges } : state;
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
      return reconcile(action.state);
    case 'MERGE_REMOTE':
      return reconcile(mergeState(state, action.remote));
    case 'ADD_HABIT':
      return { ...state, habits: [...state.habits, action.habit] };
    case 'UPDATE_HABIT':
      return {
        ...state,
        habits: state.habits.map((h) => (h.id === action.habit.id ? action.habit : h)),
      };
    case 'DELETE_HABIT': {
      const habit = state.habits.find((h) => h.id === action.habitId);
      if (!habit) return state;
      const { deletedAt } = action;
      return {
        ...state,
        habits: state.habits.filter((h) => h.id !== action.habitId),
        // The habit keeps living as a tombstone so the deletion survives a
        // pull from a device that still has it (see sync.ts mergeState).
        deletedHabits: [
          ...state.deletedHabits.filter((h) => h.id !== action.habitId),
          { ...habit, deletedAt, updatedAt: deletedAt },
        ],
        logs: state.logs.filter((l) => l.habitId !== action.habitId),
        // Only active challenges are rewritten: a deleted habit can never be
        // logged again, so leaving it in one would strand the challenge at a
        // day it can't complete. Finished challenges keep their original
        // habit list as the historical record (ChallengeScreen already
        // renders a challenge whose habits no longer exist).
        challenges: state.challenges.map((c) => {
          if (c.status !== 'active' || !c.habitIds.includes(action.habitId)) return c;
          const habitIds = c.habitIds.filter((id) => id !== action.habitId);
          return {
            ...c,
            habitIds,
            status: habitIds.length === 0 ? ('cancelled' as const) : c.status,
            updatedAt: deletedAt,
          };
        }),
      };
    }
    case 'SET_LOG_COUNT': {
      const existing = state.logs.find(
        (l) => l.habitId === action.habitId && l.date === action.date
      );
      const updatedAt = new Date().toISOString();
      if (existing) {
        return {
          ...state,
          logs: state.logs.map((l) =>
            l === existing ? { ...l, count: action.count, updatedAt } : l
          ),
        };
      }
      return {
        ...state,
        logs: [
          ...state.logs,
          {
            id: `${action.habitId}-${action.date}`,
            habitId: action.habitId,
            date: action.date,
            count: action.count,
            updatedAt,
          },
        ],
      };
    }
    case 'ADD_CHALLENGE':
      return { ...state, challenges: [...state.challenges, action.challenge] };
    case 'UPDATE_CHALLENGE':
      return {
        ...state,
        challenges: state.challenges.map((c) =>
          c.id === action.challenge.id ? action.challenge : c
        ),
      };
    case 'RECONCILE_CHALLENGES':
      return reconcile(state);
    case 'UPDATE_SETTINGS':
      return {
        ...state,
        settings: { ...state.settings, ...action.settings, updatedAt: new Date().toISOString() },
      };
    case 'REFRESH':
      return reconcile({ ...state });
    default:
      return state;
  }
}

type AppContextValue = {
  state: AppState;
  hydrated: boolean;
  addHabit: (input: { name: string; emoji: string; type: HabitType; targetCount: number; reminderTimes: string[] }) => Habit;
  updateHabit: (habit: Habit) => void;
  deleteHabit: (habitId: string) => void;
  logHabit: (habitId: string, delta: number) => void;
  startChallenge: (habitIds: string[], lengthDays?: number) => void;
  claimChallengeReward: (challengeId: string) => void;
  cancelChallenge: (challengeId: string) => void;
  completeOnboarding: () => void;
  updateSettings: (settings: Partial<Settings>) => void;
  refresh: () => void;
  /**
   * Clears every habit, log and challenge.
   *
   * By default this is the user-facing reset (Settings): the account stays
   * signed in and onboarded, and the habits are removed as tombstones so
   * another device holding them offline learns about the deletion instead
   * of pushing them all back (see resetRemote in sync.ts).
   *
   * `fullWipe` is the dev-tools variant: it empties this user's Supabase
   * rows outright and sends them back through onboarding — fresh-install
   * state for testing, not something a real user should land in.
   */
  resetAll: (options?: { fullWipe?: boolean }) => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

function reminderSignature(habits: Habit[]): string {
  return habits
    .map((h) => `${h.id}:${h.name}:${h.emoji}:${h.reminderTimes.join(',')}`)
    .sort()
    .join('|');
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, defaultState);
  const hydratedRef = useRef(false);
  const stateRef = useRef(state);
  stateRef.current = state;
  const { celebrate } = useReward();
  const { session } = useAuth();
  const userId = session?.user.id ?? null;
  const userIdRef = useRef(userId);
  userIdRef.current = userId;

  // One sync at a time: a foreground sync overlapping the login one would
  // pull and push the same rows twice.
  const syncingRef = useRef(false);

  // Local cache is namespaced per user (see storage.ts) — switching users
  // re-hydrates from that user's own cache, then syncs with Supabase so
  // changes made on another device (or before a reinstall) show up too.
  useEffect(() => {
    if (!userId) {
      hydratedRef.current = false;
      dispatch({ type: 'HYDRATE', state: defaultState });
      return;
    }
    hydratedRef.current = false;
    let cancelled = false;
    (async () => {
      const cached = await loadState(userId);
      if (cancelled) return;
      if (cached) {
        hydratedRef.current = true;
        dispatch({ type: 'HYDRATE', state: cached });
      }
      // With nothing stored on this device — a new phone, a reinstall — the
      // account is the only copy of the user's data, so the loading screen
      // stays up until it arrives. Showing the empty state first would route
      // an existing user into onboarding as if they were brand new.
      syncingRef.current = true;
      const remote = await syncWithRemote(userId, cached ?? defaultState).finally(() => {
        syncingRef.current = false;
      });
      if (cancelled) return;
      const base = cached ?? defaultState;
      if (remote) {
        hydratedRef.current = true;
        dispatch({ type: 'MERGE_REMOTE', remote });
      } else if (!cached) {
        // Offline on first login: nothing to show but an empty app. The next
        // foreground sync fills it in.
        hydratedRef.current = true;
        dispatch({ type: 'HYDRATE', state: defaultState });
      }
      // Once per login, against the final habit list: a reminder the OS is
      // holding from an older build won't fix itself otherwise.
      rescheduleAllReminders((remote ? mergeState(base, remote) : base).habits);
    })();
    return () => {
      cancelled = true;
    };
  }, [userId]);

  useEffect(() => {
    if (!userId || !hydratedRef.current) return;
    saveState(userId, state);
  }, [state, userId]);

  // Full two-way sync whenever the app comes back to the foreground: picks up
  // what other devices changed, and re-sends anything a push missed while
  // this one was offline.
  useEffect(() => {
    if (!userId) return;
    const sub = RNAppState.addEventListener('change', async (status) => {
      const uid = userIdRef.current;
      if (status !== 'active' || !uid || !hydratedRef.current || syncingRef.current) return;
      syncingRef.current = true;
      try {
        const before = stateRef.current;
        const remote = await syncWithRemote(uid, before);
        if (!remote || userIdRef.current !== uid) return;
        dispatch({ type: 'MERGE_REMOTE', remote });
        // Reminders live in the OS, so a habit whose times changed on another
        // device needs them re-registered here.
        const merged = mergeState(stateRef.current, remote);
        if (reminderSignature(merged.habits) !== reminderSignature(before.habits)) {
          rescheduleAllReminders(merged.habits);
        }
      } finally {
        syncingRef.current = false;
      }
    });
    return () => sub.remove();
  }, [userId]);

  const addHabit: AppContextValue['addHabit'] = useCallback(
    (input) => {
      const now = new Date().toISOString();
      const habit: Habit = {
        id: `habit-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
        name: input.name,
        emoji: input.emoji,
        type: input.type,
        targetCount: input.targetCount,
        reminderTimes: input.reminderTimes,
        createdAt: now,
        updatedAt: now,
        archived: false,
        deletedAt: null,
      };
      dispatch({ type: 'ADD_HABIT', habit });
      if (habit.reminderTimes.length > 0) scheduleHabitReminder(habit);
      if (userIdRef.current) pushHabit(userIdRef.current, habit);
      return habit;
    },
    []
  );

  const updateHabit: AppContextValue['updateHabit'] = useCallback((habit) => {
    const updated = { ...habit, updatedAt: new Date().toISOString() };
    dispatch({ type: 'UPDATE_HABIT', habit: updated });
    if (updated.reminderTimes.length > 0) scheduleHabitReminder(updated);
    else cancelHabitReminder(updated.id);
    if (userIdRef.current) pushHabit(userIdRef.current, updated);
  }, []);

  const deleteHabit: AppContextValue['deleteHabit'] = useCallback((habitId) => {
    const habit = stateRef.current.habits.find((h) => h.id === habitId);
    if (!habit) return;
    // One timestamp for the local tombstone and the pushed one, so a merge
    // can never see the two copies as different versions of the delete.
    const deletedAt = new Date().toISOString();
    dispatch({ type: 'DELETE_HABIT', habitId, deletedAt });
    cancelHabitReminder(habitId);

    const uid = userIdRef.current;
    if (!uid) return;
    deleteHabitRemote(uid, { ...habit, deletedAt, updatedAt: deletedAt });
    // Mirrors the challenge rewrite the reducer just made — computed from
    // the pre-dispatch state, since stateRef hasn't caught up yet.
    for (const c of stateRef.current.challenges) {
      if (c.status !== 'active' || !c.habitIds.includes(habitId)) continue;
      const habitIds = c.habitIds.filter((id) => id !== habitId);
      pushChallenge(uid, {
        ...c,
        habitIds,
        status: habitIds.length === 0 ? 'cancelled' : c.status,
        updatedAt: deletedAt,
      });
    }
  }, []);

  const logHabit: AppContextValue['logHabit'] = useCallback(
    (habitId, delta) => {
      dispatch({ type: 'RECONCILE_CHALLENGES' });

      const habit = state.habits.find((h) => h.id === habitId);
      if (!habit) return;
      const date = todayKey();
      const wasDone = isDoneOnDate(habit, state.logs, date);
      const existing = state.logs.find((l) => l.habitId === habitId && l.date === date);
      const nextCount = Math.max(0, (existing?.count ?? 0) + delta);
      dispatch({ type: 'SET_LOG_COUNT', habitId, date, count: nextCount });
      if (userIdRef.current) {
        pushLog(userIdRef.current, {
          id: existing?.id ?? `${habitId}-${date}`,
          habitId,
          date,
          count: nextCount,
          updatedAt: new Date().toISOString(),
        });
      }

      // The tap's own feedback is decided here rather than in HabitRow,
      // because only this point knows whether the tap completed the habit.
      // Completing it earns the success notification; anything else — a
      // partial increment, or unchecking — gets a plain press.
      const isDoneNow = nextCount >= habit.targetCount;
      if (!wasDone && isDoneNow) {
        celebrate('habit');
      } else {
        feedback('press');
      }

      // A challenge day only counts once every one of its habits is done —
      // re-check every active challenge this habit belongs to, since logging
      // it may be the last piece needed to complete today.
      const relevantChallenges = state.challenges.filter(
        (c) => c.status === 'active' && c.habitIds.includes(habitId)
      );
      for (const challenge of relevantChallenges) {
        if (date !== nextExpectedDate(challenge)) continue;
        const allDone = challenge.habitIds.every((hid) => {
          if (hid === habitId) return isDoneNow;
          const h = state.habits.find((x) => x.id === hid);
          return h ? isDoneOnDate(h, state.logs, date) : false;
        });
        if (!allDone) continue;

        const completedDates = [...challenge.completedDates, date];
        const finished = completedDates.length >= challenge.lengthDays;
        const updatedChallenge: Challenge = {
          ...challenge,
          completedDates,
          status: finished ? 'completed' : 'active',
          updatedAt: new Date().toISOString(),
        };
        dispatch({ type: 'UPDATE_CHALLENGE', challenge: updatedChallenge });
        if (userIdRef.current) pushChallenge(userIdRef.current, updatedChallenge);
        if (finished) {
          setTimeout(() => celebrate('challenge'), 600);
        }
      }
    },
    [state.habits, state.logs, state.challenges, celebrate]
  );

  // Reminder action buttons ("Log it", "Snooze") come back through the OS,
  // which knows nothing about React state, so they're funnelled through
  // logHabit here and get the same logs, challenge progress, sync push and
  // celebration a tap in the app would.
  const logHabitRef = useRef(logHabit);
  logHabitRef.current = logHabit;

  // A press can easily arrive before there's any state to apply it to: the
  // "Log it" button launches the app from cold, and this provider mounts long
  // before the cache has loaded, let alone the account sync. Queueing keeps
  // that press instead of looking the habit up in an empty state and dropping
  // it on the floor.
  const pendingReminderActions = useRef<ReminderAction[]>([]);

  const flushReminderActions = useCallback(() => {
    if (!hydratedRef.current || pendingReminderActions.current.length === 0) return;
    const queued = pendingReminderActions.current;
    pendingReminderActions.current = [];
    for (const { habitId, action } of queued) {
      const habit = stateRef.current.habits.find((h) => h.id === habitId);
      // Deleted between the reminder firing and the press landing. The OS
      // sweep in cancelHabitReminder makes this rare, but a notification
      // already on screen when the habit went away still has live buttons.
      if (!habit) continue;
      if (action === 'log') logHabitRef.current(habitId, 1);
      else snoozeHabitReminder(habit);
    }
  }, []);

  useEffect(() => {
    return addReminderActionListener((action) => {
      pendingReminderActions.current.push(action);
      flushReminderActions();
    });
  }, [flushReminderActions]);

  // Hydration finishing — or a sync landing a habit this device hadn't seen —
  // is what makes a queued press resolvable, so retry on every state change.
  useEffect(() => {
    flushReminderActions();
  }, [state, flushReminderActions]);

  const startChallenge: AppContextValue['startChallenge'] = useCallback((habitIds, lengthDays = 3) => {
    if (habitIds.length === 0) return;
    // A habit can belong to more than one active challenge at once — each
    // challenge tracks its own progress independently (see logHabit).
    const challenge: Challenge = {
      id: `challenge-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
      habitIds,
      lengthDays,
      startDate: todayKey(),
      completedDates: [],
      status: 'active',
      rewardClaimed: false,
      updatedAt: new Date().toISOString(),
    };
    dispatch({ type: 'ADD_CHALLENGE', challenge });
    if (userIdRef.current) pushChallenge(userIdRef.current, challenge);
  }, []);

  const claimChallengeReward: AppContextValue['claimChallengeReward'] = useCallback(
    (challengeId) => {
      const challenge = state.challenges.find((c) => c.id === challengeId);
      if (!challenge || challenge.rewardClaimed) return;
      const updated = { ...challenge, rewardClaimed: true, updatedAt: new Date().toISOString() };
      dispatch({ type: 'UPDATE_CHALLENGE', challenge: updated });
      if (userIdRef.current) pushChallenge(userIdRef.current, updated);
      celebrate('challenge');
    },
    [state.challenges, celebrate]
  );

  const cancelChallenge: AppContextValue['cancelChallenge'] = useCallback(
    (challengeId) => {
      const challenge = state.challenges.find((c) => c.id === challengeId);
      if (!challenge || challenge.status !== 'active') return;
      const updated: Challenge = {
        ...challenge,
        status: 'cancelled',
        updatedAt: new Date().toISOString(),
      };
      dispatch({ type: 'UPDATE_CHALLENGE', challenge: updated });
      if (userIdRef.current) pushChallenge(userIdRef.current, updated);
    },
    [state.challenges]
  );

  const completeOnboarding: AppContextValue['completeOnboarding'] = useCallback(() => {
    dispatch({ type: 'UPDATE_SETTINGS', settings: { onboardingComplete: true } });
    if (userIdRef.current) {
      pushSettings(userIdRef.current, {
        ...stateRef.current.settings,
        onboardingComplete: true,
        updatedAt: new Date().toISOString(),
      });
    }
  }, []);

  const updateSettings: AppContextValue['updateSettings'] = useCallback((settings) => {
    dispatch({ type: 'UPDATE_SETTINGS', settings });
    if (userIdRef.current) {
      pushSettings(userIdRef.current, {
        ...stateRef.current.settings,
        ...settings,
        updatedAt: new Date().toISOString(),
      });
    }
  }, []);

  const refresh: AppContextValue['refresh'] = useCallback(() => {
    dispatch({ type: 'REFRESH' });
  }, []);

  const resetAll: AppContextValue['resetAll'] = useCallback(async ({ fullWipe = false } = {}) => {
    setOverrideDate(null);
    await cancelAllReminders();
    const uid = userIdRef.current;
    const now = new Date().toISOString();

    if (fullWipe) {
      const wiped: AppState = {
        ...defaultState,
        settings: { ...defaultState.settings, dataResetAt: now, updatedAt: now },
      };
      dispatch({ type: 'HYDRATE', state: wiped });
      if (uid) {
        await saveState(uid, wiped);
        await wipeRemote(uid, wiped.settings);
      }
      return;
    }

    const current = stateRef.current;
    const nextState: AppState = {
      ...defaultState,
      // Every habit becomes a tombstone, exactly as deleting one at a time
      // would. dataResetAt is what actually carries the reset to other
      // devices; the tombstones cover a project that lacks that column.
      deletedHabits: current.habits.map((h) => ({ ...h, deletedAt: now, updatedAt: now })),
      // Settings are preferences, not tracked data: the account stays
      // onboarded so the reset drops the user back into an empty app ready
      // for new habits, rather than back through sign-up-style onboarding.
      settings: { ...current.settings, dataResetAt: now, updatedAt: now },
    };

    dispatch({ type: 'HYDRATE', state: nextState });
    if (uid) {
      await saveState(uid, nextState);
      await resetRemote(uid, nextState);
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        state,
        hydrated: hydratedRef.current,
        addHabit,
        updateHabit,
        deleteHabit,
        logHabit,
        startChallenge,
        claimChallengeReward,
        cancelChallenge,
        completeOnboarding,
        updateSettings,
        refresh,
        resetAll,
      }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within an AppProvider');
  return ctx;
}

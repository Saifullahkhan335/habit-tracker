import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useReducer,
  useRef,
  type ReactNode,
} from 'react';
import type { AppState, Challenge, Habit, HabitType, Settings } from '../types';
import { defaultState, loadState, saveState } from '../storage/storage';
import { addDays, isDoneOnDate, todayKey } from '../features/habits/habitLogic';
import { useReward } from '../features/reward/RewardContext';
import {
  cancelAllReminders,
  cancelHabitReminder,
  scheduleHabitReminder,
} from '../features/notifications/notifications';
import { setOverrideDate } from '../dev/clock';

type Action =
  | { type: 'HYDRATE'; state: AppState }
  | { type: 'ADD_HABIT'; habit: Habit }
  | { type: 'UPDATE_HABIT'; habit: Habit }
  | { type: 'ARCHIVE_HABIT'; habitId: string }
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
      return { ...c, status: 'failed' as const };
    }
    return c;
  });
  return changed ? { ...state, challenges } : state;
}

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'HYDRATE':
      return reconcile(action.state);
    case 'ADD_HABIT':
      return { ...state, habits: [...state.habits, action.habit] };
    case 'UPDATE_HABIT':
      return {
        ...state,
        habits: state.habits.map((h) => (h.id === action.habit.id ? action.habit : h)),
      };
    case 'ARCHIVE_HABIT':
      return {
        ...state,
        habits: state.habits.map((h) =>
          h.id === action.habitId ? { ...h, archived: true } : h
        ),
      };
    case 'SET_LOG_COUNT': {
      const existing = state.logs.find(
        (l) => l.habitId === action.habitId && l.date === action.date
      );
      if (existing) {
        return {
          ...state,
          logs: state.logs.map((l) => (l === existing ? { ...l, count: action.count } : l)),
        };
      }
      return {
        ...state,
        logs: [
          ...state.logs,
          { id: `${action.habitId}-${action.date}`, habitId: action.habitId, date: action.date, count: action.count },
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
      return { ...state, settings: { ...state.settings, ...action.settings } };
    case 'REFRESH':
      return reconcile({ ...state });
    default:
      return state;
  }
}

type AppContextValue = {
  state: AppState;
  hydrated: boolean;
  addHabit: (input: { name: string; emoji: string; type: HabitType; targetCount: number; reminderTime: string | null }) => Habit;
  updateHabit: (habit: Habit) => void;
  archiveHabit: (habitId: string) => void;
  logHabit: (habitId: string, delta: number) => void;
  startChallenge: (habitIds: string[], lengthDays?: number) => void;
  claimChallengeReward: (challengeId: string) => void;
  cancelChallenge: (challengeId: string) => void;
  completeOnboarding: () => void;
  updateSettings: (settings: Partial<Settings>) => void;
  refresh: () => void;
  resetAll: () => Promise<void>;
};

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(reducer, defaultState);
  const hydratedRef = useRef(false);
  const { celebrate } = useReward();

  useEffect(() => {
    loadState().then((loaded) => {
      dispatch({ type: 'HYDRATE', state: loaded });
      hydratedRef.current = true;
    });
  }, []);

  useEffect(() => {
    if (!hydratedRef.current) return;
    saveState(state);
  }, [state]);

  const addHabit: AppContextValue['addHabit'] = useCallback((input) => {
    const habit: Habit = {
      id: `habit-${Date.now()}-${Math.round(Math.random() * 1e6)}`,
      name: input.name,
      emoji: input.emoji,
      type: input.type,
      targetCount: input.targetCount,
      reminderTime: input.reminderTime,
      createdAt: new Date().toISOString(),
      archived: false,
    };
    dispatch({ type: 'ADD_HABIT', habit });
    if (habit.reminderTime) scheduleHabitReminder(habit);
    return habit;
  }, []);

  const updateHabit: AppContextValue['updateHabit'] = useCallback((habit) => {
    dispatch({ type: 'UPDATE_HABIT', habit });
    if (habit.reminderTime) scheduleHabitReminder(habit);
    else cancelHabitReminder(habit.id);
  }, []);

  const archiveHabit: AppContextValue['archiveHabit'] = useCallback((habitId) => {
    dispatch({ type: 'ARCHIVE_HABIT', habitId });
    cancelHabitReminder(habitId);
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

      const isDoneNow = nextCount >= habit.targetCount;
      if (!wasDone && isDoneNow) {
        celebrate('habit');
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
        dispatch({
          type: 'UPDATE_CHALLENGE',
          challenge: {
            ...challenge,
            completedDates,
            status: finished ? 'completed' : 'active',
          },
        });
        if (finished) {
          setTimeout(() => celebrate('challenge'), 600);
        }
      }
    },
    [state.habits, state.logs, state.challenges, celebrate]
  );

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
    };
    dispatch({ type: 'ADD_CHALLENGE', challenge });
  }, []);

  const claimChallengeReward: AppContextValue['claimChallengeReward'] = useCallback(
    (challengeId) => {
      const challenge = state.challenges.find((c) => c.id === challengeId);
      if (!challenge || challenge.rewardClaimed) return;
      dispatch({ type: 'UPDATE_CHALLENGE', challenge: { ...challenge, rewardClaimed: true } });
      celebrate('challenge');
    },
    [state.challenges, celebrate]
  );

  const cancelChallenge: AppContextValue['cancelChallenge'] = useCallback(
    (challengeId) => {
      const challenge = state.challenges.find((c) => c.id === challengeId);
      if (!challenge || challenge.status !== 'active') return;
      dispatch({ type: 'UPDATE_CHALLENGE', challenge: { ...challenge, status: 'cancelled' } });
    },
    [state.challenges]
  );

  const completeOnboarding: AppContextValue['completeOnboarding'] = useCallback(() => {
    dispatch({ type: 'UPDATE_SETTINGS', settings: { onboardingComplete: true } });
  }, []);

  const updateSettings: AppContextValue['updateSettings'] = useCallback((settings) => {
    dispatch({ type: 'UPDATE_SETTINGS', settings });
  }, []);

  const refresh: AppContextValue['refresh'] = useCallback(() => {
    dispatch({ type: 'REFRESH' });
  }, []);

  const resetAll: AppContextValue['resetAll'] = useCallback(async () => {
    setOverrideDate(null);
    await cancelAllReminders();
    await saveState(defaultState);
    dispatch({ type: 'HYDRATE', state: defaultState });
  }, []);

  return (
    <AppContext.Provider
      value={{
        state,
        hydrated: hydratedRef.current,
        addHabit,
        updateHabit,
        archiveHabit,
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

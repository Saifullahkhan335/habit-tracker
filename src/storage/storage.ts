import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState } from '../types';

const STORAGE_PREFIX = 'habit-tracker/v1';

// Cache is namespaced per Supabase user id so signing out and into a
// different account on the same device never shows the previous user's
// habits, and each account's snappy local cache stays independent.
function storageKey(userId: string): string {
  return `${STORAGE_PREFIX}/${userId}`;
}

// @react-native-async-storage/async-storage ships no web implementation in
// this version — its native-module calls never resolve on web, hanging the
// app on the loading screen forever. Fall back to localStorage there.
export const storage =
  Platform.OS === 'web'
    ? {
        getItem: async (key: string) => window.localStorage.getItem(key),
        setItem: async (key: string, value: string) => {
          window.localStorage.setItem(key, value);
        },
      }
    : AsyncStorage;

export const defaultState: AppState = {
  habits: [],
  logs: [],
  challenges: [],
  deletedHabits: [],
  settings: {
    onboardingComplete: false,
    notificationsEnabled: false,
    dataResetAt: null,
    updatedAt: new Date(0).toISOString(),
  },
};

// Older saved data had Challenge.habitId (single string) before challenges
// supported multiple habits. Without this, loading that data crashes every
// screen that reads challenge.habitIds.
function migrateChallenges(challenges: unknown): AppState['challenges'] {
  if (!Array.isArray(challenges)) return [];
  return challenges.map((c: Record<string, unknown>) => {
    const withHabitIds = Array.isArray(c.habitIds)
      ? c
      : { ...c, habitIds: c.habitId ? [c.habitId] : [] };
    return {
      updatedAt: new Date(0).toISOString(),
      ...withHabitIds,
    } as AppState['challenges'][number];
  });
}

// Records saved before sync support had no updatedAt — default them to the
// epoch so any remote copy (which does have one) always wins the merge.
// Records saved before delete support had no deletedAt; they predate any
// deletion, so null is right for them. Records saved before habits could
// have more than one reminder had a single reminderTime instead of a list.
function migrateHabits(habits: unknown): AppState['habits'] {
  if (!Array.isArray(habits)) return [];
  return habits.map((h: Record<string, unknown>) => {
    const { reminderTime, ...rest } = h;
    return {
      updatedAt: new Date(0).toISOString(),
      deletedAt: null,
      reminderTimes: typeof reminderTime === 'string' ? [reminderTime] : [],
      ...rest,
    } as AppState['habits'][number];
  });
}

function migrateLogs(logs: unknown): AppState['logs'] {
  if (!Array.isArray(logs)) return [];
  return logs.map((l) => ({ updatedAt: new Date(0).toISOString(), ...l }));
}

// Null when this device has never stored anything for the user — a fresh
// install or a first login on a new phone — so the caller knows to wait for
// the account's data instead of showing an empty app.
export async function loadState(userId: string): Promise<AppState | null> {
  const raw = await storage.getItem(storageKey(userId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...defaultState,
      ...parsed,
      habits: migrateHabits(parsed.habits),
      deletedHabits: migrateHabits(parsed.deletedHabits),
      logs: migrateLogs(parsed.logs),
      challenges: migrateChallenges(parsed.challenges),
      settings: { ...defaultState.settings, ...parsed.settings },
    };
  } catch {
    return null;
  }
}

export async function saveState(userId: string, state: AppState): Promise<void> {
  await storage.setItem(storageKey(userId), JSON.stringify(state));
}

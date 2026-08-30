import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppState } from '../types';

const STORAGE_KEY = 'habit-tracker/v1';

// @react-native-async-storage/async-storage ships no web implementation in
// this version — its native-module calls never resolve on web, hanging the
// app on the loading screen forever. Fall back to localStorage there.
const storage =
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
  settings: {
    onboardingComplete: false,
    notificationsEnabled: false,
  },
};

// Older saved data had Challenge.habitId (single string) before challenges
// supported multiple habits. Without this, loading that data crashes every
// screen that reads challenge.habitIds.
function migrateChallenges(challenges: unknown): AppState['challenges'] {
  if (!Array.isArray(challenges)) return [];
  return challenges.map((c: Record<string, unknown>) => {
    if (Array.isArray(c.habitIds)) return c as AppState['challenges'][number];
    const legacyHabitId = c.habitId;
    const { habitId: _drop, ...rest } = c;
    return { ...rest, habitIds: legacyHabitId ? [legacyHabitId] : [] } as AppState['challenges'][number];
  });
}

export async function loadState(): Promise<AppState> {
  const raw = await storage.getItem(STORAGE_KEY);
  if (!raw) return defaultState;
  try {
    const parsed = JSON.parse(raw);
    return {
      ...defaultState,
      ...parsed,
      challenges: migrateChallenges(parsed.challenges),
      settings: { ...defaultState.settings, ...parsed.settings },
    };
  } catch {
    return defaultState;
  }
}

export async function saveState(state: AppState): Promise<void> {
  await storage.setItem(STORAGE_KEY, JSON.stringify(state));
}

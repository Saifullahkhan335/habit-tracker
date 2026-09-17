export type HabitType = 'binary' | 'count';

export type Habit = {
  id: string;
  name: string;
  emoji: string;
  type: HabitType;
  targetCount: number;
  // One "HH:mm" (24h) entry per daily reminder; empty means no reminders.
  // A count habit carries one per daily target — 4x/day means four times.
  reminderTimes: string[];
  createdAt: string; // ISO datetime
  updatedAt: string; // ISO datetime, used to resolve sync conflicts
  archived: boolean;
  // Set when the habit is deleted. A deleted habit is kept as a tombstone
  // (in AppState.deletedHabits, and as a row in Supabase) rather than being
  // dropped outright, so another device learns about the deletion on its
  // next pull instead of resurrecting the habit from its own cache.
  deletedAt: string | null;
};

export type HabitLog = {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  count: number;
  updatedAt: string; // ISO datetime, used to resolve sync conflicts
};

export type ChallengeStatus = 'active' | 'completed' | 'failed' | 'cancelled';

export type Challenge = {
  id: string;
  habitIds: string[]; // every habit must be done on a date for it to count
  lengthDays: number;
  startDate: string; // YYYY-MM-DD
  completedDates: string[]; // YYYY-MM-DD, sorted ascending
  status: ChallengeStatus;
  rewardClaimed: boolean;
  updatedAt: string; // ISO datetime, used to resolve sync conflicts
};

export type Settings = {
  onboardingComplete: boolean;
  notificationsEnabled: boolean;
  // When this account's data was last reset. Any habit, log or challenge
  // last updated before it belongs to the wiped data, on every device — so
  // a phone that missed the reset drops its old copy instead of restoring it.
  dataResetAt: string | null;
  updatedAt: string; // ISO datetime, used to resolve sync conflicts
};

export type AppState = {
  habits: Habit[];
  logs: HabitLog[];
  challenges: Challenge[];
  // Tombstones for deleted habits — every entry has a non-null deletedAt.
  // Kept out of `habits` so no screen has to filter them out.
  deletedHabits: Habit[];
  settings: Settings;
};

export type HabitType = 'binary' | 'count';

export type Habit = {
  id: string;
  name: string;
  emoji: string;
  type: HabitType;
  targetCount: number;
  reminderTime: string | null; // "HH:mm", 24h
  createdAt: string; // ISO datetime
  archived: boolean;
};

export type HabitLog = {
  id: string;
  habitId: string;
  date: string; // YYYY-MM-DD
  count: number;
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
};

export type Settings = {
  onboardingComplete: boolean;
  notificationsEnabled: boolean;
};

export type AppState = {
  habits: Habit[];
  logs: HabitLog[];
  challenges: Challenge[];
  settings: Settings;
};

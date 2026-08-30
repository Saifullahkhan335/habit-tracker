import type { Habit, HabitLog } from '../../types';
import { getNow } from '../../dev/clock';

export function todayKey(): string {
  return dateKey(getNow());
}

export function dateKey(d: Date): string {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function addDays(key: string, delta: number): string {
  const [y, m, d] = key.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  date.setDate(date.getDate() + delta);
  return dateKey(date);
}

export function countOnDate(habitId: string, logs: HabitLog[], date: string): number {
  const log = logs.find((l) => l.habitId === habitId && l.date === date);
  return log?.count ?? 0;
}

export function isDoneOnDate(habit: Habit, logs: HabitLog[], date: string): boolean {
  return countOnDate(habit.id, logs, date) >= habit.targetCount;
}

export function currentStreak(habit: Habit, logs: HabitLog[]): number {
  let streak = 0;
  let cursor = todayKey();
  // Today doesn't have to be done yet for the streak to still be "alive."
  if (!isDoneOnDate(habit, logs, cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (isDoneOnDate(habit, logs, cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function longestStreak(habit: Habit, logs: HabitLog[]): number {
  const doneDates = new Set(
    logs.filter((l) => l.habitId === habit.id && l.count >= habit.targetCount).map((l) => l.date)
  );
  let longest = 0;
  for (const date of doneDates) {
    // Only count from the start of a run to avoid O(n^2) re-walking.
    if (doneDates.has(addDays(date, -1))) continue;
    let run = 0;
    let cursor = date;
    while (doneDates.has(cursor)) {
      run += 1;
      cursor = addDays(cursor, 1);
    }
    longest = Math.max(longest, run);
  }
  return longest;
}

export type GridCell = {
  date: string;
  count: number;
  done: boolean;
  ratio: number;
};

export function last30DaysGrid(habit: Habit, logs: HabitLog[]): GridCell[] {
  const cells: GridCell[] = [];
  let cursor = addDays(todayKey(), -29);
  for (let i = 0; i < 30; i += 1) {
    const count = countOnDate(habit.id, logs, cursor);
    cells.push({
      date: cursor,
      count,
      done: count >= habit.targetCount,
      ratio: habit.targetCount > 0 ? Math.min(1, count / habit.targetCount) : 0,
    });
    cursor = addDays(cursor, 1);
  }
  return cells;
}

export type WeekColumn = {
  weekStart: string;
  monthLabel: string | null;
  days: GridCell[];
};

const MONTH_ABBR = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

// GitHub-style contribution grid: `weeks` columns of 7 days (Mon-Sun), with a
// month label wherever a column's Monday crosses into a new month. The caller
// supplies how to turn a date into a cell, so this shape can be reused for
// both a single habit and an aggregate across all habits.
function buildWeekColumns(weeks: number, cellForDate: (date: string) => GridCell): WeekColumn[] {
  const today = todayKey();
  const [y, m, d] = today.split('-').map(Number);
  const todayDate = new Date(y, m - 1, d);
  const dow = todayDate.getDay(); // 0 = Sun .. 6 = Sat
  const diffToMonday = dow === 0 ? -6 : 1 - dow;
  todayDate.setDate(todayDate.getDate() + diffToMonday);
  const currentWeekStart = dateKey(todayDate);
  const firstWeekStart = addDays(currentWeekStart, -7 * (weeks - 1));

  // Two labels closer together than this would visually overlap (3-letter
  // abbreviation at the grid's column width), so skip a label if it's too
  // close to the previously drawn one.
  const MIN_COLUMNS_BETWEEN_LABELS = 3;

  const columns: WeekColumn[] = [];
  let cursor = firstWeekStart;
  let lastMonth = -1;
  let lastLabeledIndex = -MIN_COLUMNS_BETWEEN_LABELS;
  for (let w = 0; w < weeks; w += 1) {
    const days: GridCell[] = [];
    let monthLabel: string | null = null;
    for (let i = 0; i < 7; i += 1) {
      const date = addDays(cursor, i);
      if (i === 0) {
        const monthIndex = Number(date.split('-')[1]) - 1;
        if (monthIndex !== lastMonth) {
          lastMonth = monthIndex;
          if (w - lastLabeledIndex >= MIN_COLUMNS_BETWEEN_LABELS) {
            monthLabel = MONTH_ABBR[monthIndex];
            lastLabeledIndex = w;
          }
        }
      }
      days.push(cellForDate(date));
    }
    columns.push({ weekStart: cursor, monthLabel, days });
    cursor = addDays(cursor, 7);
  }
  return columns;
}

export function activityWeeks(habit: Habit, logs: HabitLog[], weeks: number): WeekColumn[] {
  return buildWeekColumns(weeks, (date) => {
    const count = countOnDate(habit.id, logs, date);
    return {
      date,
      count,
      done: count >= habit.targetCount,
      ratio: habit.targetCount > 0 ? Math.min(1, count / habit.targetCount) : 0,
    };
  });
}

function isPerfectDay(activeHabits: Habit[], logs: HabitLog[], date: string): boolean {
  return activeHabits.length > 0 && activeHabits.every((h) => isDoneOnDate(h, logs, date));
}

// Aggregate across every active habit: a day's cell ratio is the fraction of
// habits completed that day, "done" means every habit was completed.
export function overallActivityWeeks(habits: Habit[], logs: HabitLog[], weeks: number): WeekColumn[] {
  const activeHabits = habits.filter((h) => !h.archived);
  return buildWeekColumns(weeks, (date) => {
    if (activeHabits.length === 0) {
      return { date, count: 0, done: false, ratio: 0 };
    }
    const doneCount = activeHabits.filter((h) => isDoneOnDate(h, logs, date)).length;
    return {
      date,
      count: doneCount,
      done: doneCount === activeHabits.length,
      ratio: doneCount / activeHabits.length,
    };
  });
}

// "Perfect day" streak — every active habit completed that day.
export function overallCurrentStreak(habits: Habit[], logs: HabitLog[]): number {
  const activeHabits = habits.filter((h) => !h.archived);
  let streak = 0;
  let cursor = todayKey();
  if (!isPerfectDay(activeHabits, logs, cursor)) {
    cursor = addDays(cursor, -1);
  }
  while (isPerfectDay(activeHabits, logs, cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export function overallLongestStreak(habits: Habit[], logs: HabitLog[]): number {
  const activeHabits = habits.filter((h) => !h.archived);
  if (activeHabits.length === 0) return 0;
  const candidateDates = new Set(logs.map((l) => l.date));
  let longest = 0;
  for (const date of candidateDates) {
    if (!isPerfectDay(activeHabits, logs, date)) continue;
    if (isPerfectDay(activeHabits, logs, addDays(date, -1))) continue; // not the start of a run
    let run = 0;
    let cursor = date;
    while (isPerfectDay(activeHabits, logs, cursor)) {
      run += 1;
      cursor = addDays(cursor, 1);
    }
    longest = Math.max(longest, run);
  }
  return longest;
}

// Average completion rate across all active habits over the last 30 days.
export function overall30dAvgPercent(habits: Habit[], logs: HabitLog[]): number {
  const activeHabits = habits.filter((h) => !h.archived);
  if (activeHabits.length === 0) return 0;
  let doneCount = 0;
  for (const h of activeHabits) {
    doneCount += last30DaysGrid(h, logs).filter((c) => c.done).length;
  }
  return Math.round((doneCount / (activeHabits.length * 30)) * 100);
}

export type HabitRatio = { habitId: string; ratio: number };
export type DailyHabitPoint = { date: string; habitRatios: HabitRatio[] };

// One point per day, oldest to newest, each carrying every active habit's
// own completion ratio that day (count/targetCount, capped at 1). Drives the
// per-habit 7-day / 30-day bar chart.
export function perHabitDailyRatios(
  habits: Habit[],
  logs: HabitLog[],
  days: number
): DailyHabitPoint[] {
  const activeHabits = habits.filter((h) => !h.archived);
  const points: DailyHabitPoint[] = [];
  let cursor = addDays(todayKey(), -(days - 1));
  for (let i = 0; i < days; i += 1) {
    const habitRatios = activeHabits.map((h) => {
      const count = countOnDate(h.id, logs, cursor);
      return { habitId: h.id, ratio: h.targetCount > 0 ? Math.min(1, count / h.targetCount) : 0 };
    });
    points.push({ date: cursor, habitRatios });
    cursor = addDays(cursor, 1);
  }
  return points;
}

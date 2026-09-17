// A habit's reminders are stored as "HH:mm" (24h) strings, one per time of
// day it should nudge you. A count habit gets one slot per daily target —
// 4x/day means four reminder times — so the list is resized to match
// whenever that target changes.

export const DEFAULT_REMINDER_TIME = '09:00';

// How far apart a freshly added slot lands from the one before it. Spacing
// them beats stacking duplicates at 09:00, and the user can move any of them.
const SLOT_GAP_HOURS = 3;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

export function formatTime12(time: string): string {
  const [h, m] = time.split(':').map(Number);
  const period = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad(m)} ${period}`;
}

function nextSlot(previous: string): string {
  const [h, m] = previous.split(':').map(Number);
  // Clamped rather than wrapped: a reminder that rolled past midnight would
  // fire the following day, which is never what adding a slot meant.
  return `${pad(Math.min(23, h + SLOT_GAP_HOURS))}:${pad(m)}`;
}

// Resizes a reminder list to `count` slots. An empty list means reminders
// are off and stays off — only a list that already has times grows or
// shrinks with the habit's daily target.
export function fitReminderTimes(times: string[], count: number): string[] {
  if (times.length === 0) return [];
  const out = times.slice(0, count);
  while (out.length < count) out.push(nextSlot(out[out.length - 1] ?? DEFAULT_REMINDER_TIME));
  return out;
}

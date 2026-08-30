// Lets the Dev Tools screen simulate "today" being a different date, so
// multi-day challenge logic can be exercised without waiting real days.
let overrideDate: Date | null = null;

export function getNow(): Date {
  return overrideDate ?? new Date();
}

export function getOverrideDate(): Date | null {
  return overrideDate;
}

export function setOverrideDate(date: Date | null): void {
  overrideDate = date;
}

export function advanceDays(delta: number): void {
  const next = new Date(getNow());
  next.setDate(next.getDate() + delta);
  overrideDate = next;
}

export function isOverridden(): boolean {
  return overrideDate !== null;
}

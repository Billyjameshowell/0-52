export const WEEKS_PER_YEAR = 52;

export function weekLabel(week: number) {
  return String(week).padStart(2, "0");
}

/**
 * Get the date range for a given ISO week number in a year.
 * Returns start (Monday) and end (Sunday) as UTC midnights.
 */
export function getWeekDateRange(year: number, week: number): { start: Date; end: Date } {
  // Jan 4 is always in week 1 (ISO 8601)
  const jan4 = new Date(Date.UTC(year, 0, 4));
  const dayOfWeek = jan4.getUTCDay() || 7; // Convert Sunday (0) to 7
  const start = new Date(jan4);
  start.setUTCDate(jan4.getUTCDate() - dayOfWeek + 1 + (week - 1) * 7);

  const end = new Date(start);
  end.setUTCDate(start.getUTCDate() + 6);

  return { start, end };
}

export function formatDateRange(start: Date, end: Date): string {
  const opts: Intl.DateTimeFormatOptions = { month: "short", day: "numeric", timeZone: "UTC" };
  const startStr = start.toLocaleDateString("en-US", opts);
  const endStr = end.toLocaleDateString("en-US", { ...opts, year: "numeric" });
  return `${startStr} – ${endStr}`;
}

export function yearOpensOn(year: number): string {
  return getWeekDateRange(year, 1).start.toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}

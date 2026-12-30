import { appNow } from "@/lib/clock";
import { WEEKS_PER_YEAR } from "@/lib/weeks";

export type IsoWeek = { year: number; week: number };

const DAY = 24 * 60 * 60 * 1000;

export const ANY_WEEK_MODE = process.env.NODE_ENV !== "production" && (
  process.env.NEXT_PUBLIC_ANY_WEEK_PICK === "1" ||
  process.env.NEXT_PUBLIC_ANY_WEEK_PICK === "true"
);

const etFormat = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hourCycle: "h23",
});

// The ET wall-clock time, held in the UTC fields of a Date.
function toEt(date: Date): Date {
  const parts = etFormat.formatToParts(date);
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value);
  return new Date(
    Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")),
  );
}

// ISO week (Monday-based). Week is 1..53, and the year is the one the week belongs to.
export function isoWeek(dateUtcLike: Date): IsoWeek {
  const d = new Date(dateUtcLike.getTime());
  d.setUTCHours(0, 0, 0, 0);

  // Thursday in current week decides the year.
  const day = (d.getUTCDay() + 6) % 7; // Mon=0..Sun=6
  d.setUTCDate(d.getUTCDate() - day + 3);

  const year = d.getUTCFullYear();
  const week = 1 + Math.floor((d.getTime() - Date.UTC(year, 0, 1)) / (7 * DAY));
  return { year, week };
}

/**
 * The week that takes photos now. It changes on Monday at 12:00 ET, not at midnight.
 * Week 53 has no slot: the year is complete until week 1 opens.
 */
export function getOpenWeek(now = appNow()): IsoWeek {
  return isoWeek(new Date(toEt(now).getTime() - DAY / 2));
}

export function isOpen(slot: IsoWeek, open = getOpenWeek()): boolean {
  if (open.week > WEEKS_PER_YEAR || slot.year !== open.year) return false;
  return ANY_WEEK_MODE || slot.week === open.week;
}

/**
 * Get current week of the year (1-52) for display in wordmark.
 * Updates every Sunday at midnight ET (Sunday-start week).
 */
export function getCurrentWeekET(now = appNow()): number {
  const et = toEt(now);
  const jan1 = new Date(Date.UTC(et.getUTCFullYear(), 0, 1));
  const daysSinceYearStart = Math.floor((et.getTime() - jan1.getTime()) / DAY);

  // Add Jan 1's weekday to account for the partial first week
  const weekNum = Math.floor((daysSinceYearStart + jan1.getUTCDay()) / 7) + 1;
  return Math.min(52, weekNum);
}

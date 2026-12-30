import { afterEach, describe, expect, it, vi } from "vitest";
import { calculateStreak } from "@/lib/streak";
import { formatDateRange, getWeekDateRange, weekLabel, yearOpensOn } from "@/lib/weeks";
import { getCurrentWeekET, getOpenWeek, isoWeek } from "@/lib/weekTime";

describe("ISO calendar", () => {
  it.each([
    ["2024-12-30", 2025, 1],
    ["2021-01-03", 2020, 53],
    ["2021-01-04", 2021, 1],
    ["2024-02-29", 2024, 9],
  ] as const)("%s belongs to ISO year %i week %i", (date, year, week) => {
    expect(isoWeek(new Date(date))).toEqual({ year, week });
  });

  it.each([
    [2025, 1, "2024-12-30", "2025-01-05"],
    [2024, 9, "2024-02-26", "2024-03-03"],
    [2026, 52, "2026-12-21", "2026-12-27"],
  ] as const)("returns UTC Monday through Sunday for %i week %i", (year, week, start, end) => {
    expect(getWeekDateRange(year, week)).toEqual({ start: new Date(start), end: new Date(end) });
  });

  it("shows the ending year on a range spanning January 1", () => {
    expect(formatDateRange(new Date("2024-12-30"), new Date("2025-01-05"))).toBe("Dec 30 – Jan 5, 2025");
  });

  it("shows the opening Monday even when it falls in December", () => {
    expect(yearOpensOn(2026)).toBe("Monday, December 29");
  });

  it("uses two digits for week labels", () => {
    expect([1, 10, 52].map(weekLabel)).toEqual(["01", "10", "52"]);
  });
});

describe("Eastern time", () => {
  it.each([
    ["2026-03-09T15:59:59.999Z", 2026, 10],
    ["2026-03-09T16:00:00Z", 2026, 11],
    ["2026-11-02T16:59:59.999Z", 2026, 44],
    ["2026-11-02T17:00:00Z", 2026, 45],
    ["2025-12-29T16:59:59Z", 2025, 52],
    ["2025-12-29T17:00:00Z", 2026, 1],
    ["2026-12-28T17:00:00Z", 2026, 53],
    ["2027-01-04T16:59:59Z", 2026, 53],
    ["2027-01-04T17:00:00Z", 2027, 1],
  ] as const)("applies Monday noon rollover at %s", (instant, year, week) => {
    expect(getOpenWeek(new Date(instant))).toEqual({ year, week });
  });

  it.each([
    ["2026-03-08T04:59:59Z", 10],
    ["2026-03-08T05:00:00Z", 11],
    ["2026-11-01T04:00:00Z", 45],
    ["2027-01-01T04:59:59Z", 52],
    ["2027-01-01T05:00:00Z", 1],
  ] as const)("displays a Sunday-based week capped at 52 at %s", (instant, expected) => {
    expect(getCurrentWeekET(new Date(instant))).toBe(expected);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it.each(["0", "1", "true"])("enforces the season with ANY_WEEK_PICK=%s", async (mode) => {
    vi.stubEnv("NEXT_PUBLIC_ANY_WEEK_PICK", mode);
    vi.resetModules();
    const { isOpen } = await import("@/lib/weekTime");
    const open = { year: 2026, week: 4 };
    expect(isOpen(open, open)).toBe(true);
    expect(isOpen({ year: 2026, week: 3 }, open)).toBe(mode !== "0");
    expect(isOpen({ year: 2025, week: 4 }, open)).toBe(false);
    expect(isOpen(open, { year: 2026, week: 53 })).toBe(false);
  });
});

describe("streaks", () => {
  const slot = (week: number, year = 2026) => ({ year, week });

  it.each([
    { name: "empty grid", filled: [], open: slot(1), count: 0 },
    { name: "open week still empty", filled: [slot(1), slot(2)], open: slot(3), count: 2 },
    { name: "duplicates and future entries", filled: [slot(4), slot(3), slot(2), slot(2)], open: slot(3), count: 2 },
    { name: "missed last week", filled: [slot(1)], open: slot(3), count: 0 },
    { name: "restart after a gap", filled: [slot(1), slot(3)], open: slot(3), count: 1 },
    { name: "week 53 pause", filled: [slot(51), slot(52)], open: slot(53), count: 2 },
    { name: "next season", filled: [slot(52), slot(1, 2027)], open: slot(1, 2027), count: 2 },
  ])("$name", ({ filled, open, count }) => {
    expect(calculateStreak(filled, open)).toBe(count);
  });
});

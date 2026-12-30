import type { IsoWeek } from "@/lib/weekTime";
import { WEEKS_PER_YEAR } from "@/lib/weeks";

// Slots in one unbroken line. Week 53 lands on the next year's week 1, so it never breaks a streak.
const slotNumber = ({ year, week }: IsoWeek) => year * WEEKS_PER_YEAR + week;

// Consecutive filled weeks. The open week extends the streak but, while empty, does not end it.
export function calculateStreak(filled: IsoWeek[], open: IsoWeek): number {
  const slots = new Set(filled.map(slotNumber));
  const current = slotNumber(open);
  const newest = slots.has(current) ? current : current - 1;

  let slot = newest;
  while (slots.has(slot)) slot--;
  return newest - slot;
}

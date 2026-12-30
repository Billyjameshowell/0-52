"use client";

import { useSyncExternalStore } from "react";
import { getCurrentWeekET, getOpenWeek, type IsoWeek } from "@/lib/weekTime";

// An open tab rolls over by itself. Focus events cover a laptop that slept through the change.
function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, 15_000);
  window.addEventListener("focus", onTick);
  window.addEventListener("pageshow", onTick);
  document.addEventListener("visibilitychange", onTick);
  return () => {
    clearInterval(timer);
    window.removeEventListener("focus", onTick);
    window.removeEventListener("pageshow", onTick);
    document.removeEventListener("visibilitychange", onTick);
  };
}

const toKey = ({ year, week }: IsoWeek) => year * 100 + week;

// Both hooks hydrate with the server's value, then follow the client clock.
export function useOpenWeek(server: IsoWeek): IsoWeek {
  const key = useSyncExternalStore(
    subscribe,
    () => toKey(getOpenWeek()),
    () => toKey(server),
  );
  return { year: Math.floor(key / 100), week: key % 100 };
}

export function useWordmarkWeek(server: number): number {
  return useSyncExternalStore(subscribe, getCurrentWeekET, () => server);
}

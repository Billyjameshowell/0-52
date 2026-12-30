import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.resetModules();
});

it("ignores fixture and time overrides in production", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime("2026-12-30T17:00:00Z");
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_SANDBOX", "1");
  vi.stubEnv("NEXT_PUBLIC_DEV_NOW", "2026-04-01T00:00:00Z");
  vi.stubEnv("NEXT_PUBLIC_ANY_WEEK_PICK", "1");
  expect((await import("@/lib/weekTime")).ANY_WEEK_MODE).toBe(false);
  const { appNow, SANDBOX } = await import("@/lib/clock");
  expect(SANDBOX).toBe(false);
  expect(appNow("2026-06-17T16:00:00Z").toISOString()).toBe("2026-12-30T17:00:00.000Z");
  const { replaceSandbox } = await import("@/lib/photoDb");
  await expect(replaceSandbox([])).rejects.toThrow("Sandbox disabled");
});

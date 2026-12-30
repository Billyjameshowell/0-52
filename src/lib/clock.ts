export const SANDBOX =
  process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_SANDBOX === "1";

export const CLOCK_COOKIE = "oneper_sandbox_now";

// Server components supply the request cookie. Browser callbacks read it again
// at save time, so a clock change in another tab also closes the old week.
export function appNow(override?: string): Date {
  if (SANDBOX) {
    if (typeof document !== "undefined") {
      override = document.cookie.split("; ").find((c) => c.startsWith(CLOCK_COOKIE + "="))
        ?.slice(CLOCK_COOKIE.length + 1);
    }
    for (const value of [override, process.env.NEXT_PUBLIC_DEV_NOW]) {
      if (value && /(?:Z|[+-]\d\d:\d\d)$/.test(value) && Number.isFinite(Date.parse(value))) {
        return new Date(value);
      }
    }
  }
  return new Date();
}

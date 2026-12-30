import { test as base, webkit } from "@playwright/test";

export { expect } from "@playwright/test";

export const test = base.extend({
  context: async ({ browserName, context, baseURL }, runTest) => {
    if (browserName !== "webkit") return runTest(context);

    // Private WebKit rejects Blob writes to IndexedDB. An empty path creates
    // a fresh temporary profile per test and removes it when the browser closes.
    const profile = await webkit.launchPersistentContext("", { baseURL });
    try {
      await runTest(profile);
    } finally {
      await profile.close();
    }
  },
});

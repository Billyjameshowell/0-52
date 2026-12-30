import { defineConfig, devices } from "@playwright/test";
import { createHash } from "node:crypto";

const port = Number(process.env.E2E_PORT || 9000 + createHash("sha256").update(process.cwd()).digest().readUInt16BE() % 5000);
const baseURL = "http://127.0.0.1:" + port;

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 180_000,
  expect: { timeout: 30_000 },
  workers: process.env.CI ? 2 : 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: process.env.CI ? "retain-on-failure" : "off",
  },
  projects: [
    { name: "chromium", use: devices["Desktop Chrome"] },
    { name: "webkit", use: devices["Desktop Safari"] },
    { name: "mobile", use: devices["Pixel 7"] },
  ],
  webServer: {
    command: "node node_modules/next/dist/bin/next dev --hostname 127.0.0.1 --port " + port,
    url: baseURL + "/u/alice",
    timeout: 240_000,
    reuseExistingServer: process.env.E2E_REUSE === "1" && !process.env.CI,
    env: {
      ONEPER_E2E: "1",
      DEV_LOGIN: "0",
      NEXT_PUBLIC_SANDBOX: "1",
      NEXT_PUBLIC_ANY_WEEK_PICK: "0",
      NEXT_PUBLIC_DEV_NOW: "2026-06-17T16:00:00Z",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});

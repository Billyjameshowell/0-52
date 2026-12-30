import { existsSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
function check(ok, name, fix) {
  console.log(ok ? "OK" : "FAIL", name, ok ? "" : fix);
  if (!ok) process.exitCode = 1;
}
const [major, minor] = process.versions.node.split(".").map(Number);
check(major === 22 && minor >= 12, process.version, "Use Node 22.12 or newer in the 22.x series.");
for (const name of ["next", "typescript", "eslint", "vitest", "fake-indexeddb", "@playwright/test"]) {
  try { require.resolve(name); check(true, name); }
  catch { check(false, name, "Run npm ci."); }
}
if (!process.exitCode) {
  const { chromium, webkit } = require("@playwright/test");
  for (const browser of [chromium, webkit]) {
    check(existsSync(browser.executablePath()), browser.name(), "Run npx playwright install chromium webkit.");
  }
}

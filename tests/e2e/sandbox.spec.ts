import { expect, test } from "@playwright/test";

test("reset and migration leave the ordinary library alone", async ({ page }) => {
  await page.goto("/u/alice");
  await page.evaluate(async () => {
    localStorage.setItem("oneper_posts_v2", "untouched");
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open("oneper", 1);
      request.onupgradeneeded = () => request.result.createObjectStore("photos").put("untouched", "original");
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
  });
  for (const [name, count] of [["full", 52], ["legacy", 3], ["empty", 0]] as const) {
    await page.goto("/u/alice?fixture=" + name);
    await expect(page).toHaveURL(/\/u\/alice$/);
    await expect(page.getByText(count + "/52 filled", { exact: true })).toBeVisible();
  }
  expect(await page.evaluate(() => localStorage.getItem("oneper_posts_v2"))).toBe("untouched");
  expect(await page.evaluate(() => new Promise<string>((resolve, reject) => {
    const request = indexedDB.open("oneper");
    request.onsuccess = () => {
      const read = request.result.transaction("photos").objectStore("photos").get("original");
      read.onsuccess = () => resolve(read.result);
      read.onerror = () => reject(read.error);
    };
    request.onerror = () => reject(request.error);
  }))).toBe("untouched");
});

test("changing the clock moves the profile into week 53 and back", async ({ page }) => {
  await page.request.post("/api/auth/login", { form: { handle: "alice" }, maxRedirects: 0 });
  await page.goto("/u/alice?fixture=normal");
  await expect(page.getByText("12/52 filled")).toBeVisible();
  await page.locator("summary").click();
  await page.getByLabel("Sandbox time (UTC)").fill("2026-12-30T17:00");
  await page.getByRole("button", { name: "Set UTC" }).click();
  await expect(page.locator("summary")).toContainText("2026-12-30");
  await expect(page.getByText("12/52 filled")).toBeVisible();
  await expect(page.getByText("Year complete", { exact: true })).toBeVisible();
  await page.locator("summary").click();
  await page.getByRole("button", { name: "Use server time" }).click();
  await expect(page.locator("summary")).toContainText("2026-06-17");
  await expect(page.getByRole("list").getByRole("button", { name: "Upload week 25" })).toBeVisible();
});

test("social and broken fixtures reproduce a mixed feed and an import error", async ({ page }) => {
  await page.goto("/feed?fixture=social");
  await expect(page.getByRole("article")).toHaveCount(22);
  for (const handle of ["alice", "bob", "carol"]) {
    await expect(page.getByRole("link", { name: "@" + handle }).first()).toBeVisible();
  }
  await page.goto("/u/alice?fixture=broken");
  await expect(page.getByText("3/52 filled")).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "Nothing was deleted" })).toBeVisible();
});

import { test, expect } from "@playwright/test";
import { login, upload, currentTile, expectPhoto, choosePhoto, photoFile } from "../e2e/photos";

test("standalone app hydrates and persists photos without sandbox overrides", async ({ page, context, baseURL }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => {
    if (message.type() === "error") errors.push(message.text());
  });

  // Pick an editable week even when the actual server date is in week 53.
  await page.clock.setFixedTime(new Date("2026-06-17T16:00:00Z"));
  await context.addCookies([{ name: "oneper_sandbox_now", value: "2026-12-30T17:00:00Z", url: baseURL! }]);
  await login(page);
  await expect(page.getByRole("list").getByRole("button")).toHaveCount(1);
  await upload(page);
  await page.clock.setFixedTime(new Date("2026-06-17T16:01:00Z"));
  const replacement = await photoFile(page, "blue");
  const chooser = await choosePhoto(page.getByRole("button", { name: "Replace week 25" }));
  await chooser.setFiles(replacement);
  await expectPhoto(currentTile(page).locator("img"), "blue");
  await page.goto("/u/alice?fixture=empty");
  await expect(page.getByText("1/52 filled")).toBeVisible();
  await expect(page.getByText(/Sandbox ·/)).toHaveCount(0);
  await currentTile(page).click();
  await expectPhoto(page.getByRole("dialog").getByRole("img"), "blue");
  expect(await page.evaluate(async () => (await indexedDB.databases()).map(db => db.name))).toEqual(["oneper"]);
  expect(errors).toEqual([]);
});

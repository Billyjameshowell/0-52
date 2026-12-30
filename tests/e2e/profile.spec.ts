import { expect, test } from "@playwright/test";
import { choosePhoto, currentTile, expectPhoto, login, photoFile, seed, upload } from "./photos";

test.beforeEach(async ({ page }) => {
  await login(page);
});

test("logout removes edit access even when revisiting the profile", async ({ page }) => {
  await expect(page.getByRole("list").getByRole("button", { name: "Upload week 25" })).toBeVisible();
  await page.getByRole("button", { name: "Logout" }).click();
  await expect(page).toHaveURL("/login");
  await expect(page.getByLabel("Handle")).toBeVisible();
  await page.goto("/u/alice");
  await expect(page.getByText("0/52 filled", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "My profile" })).toHaveAttribute("href", "/login");
  await expect(page.getByRole("button", { name: /upload|replace/i })).toHaveCount(0);
});

test("upload and replace a single week, then reload the saved photo", async ({ page }) => {
  await expect(page.getByRole("listitem")).toHaveCount(52);
  await expect(page.getByRole("list").getByRole("button")).toHaveCount(1);
  await upload(page);
  await currentTile(page).click();
  const dialog = page.getByRole("dialog", { name: "Week 25" });
  const image = dialog.getByRole("img", { name: "Week 25" });
  await expectPhoto(image, "red");
  await expect(image.evaluate((img: HTMLImageElement) => img.naturalWidth / img.naturalHeight)).resolves.toBeCloseTo(16 / 9);
  const replacement = await photoFile(page, "blue");
  const picker = await choosePhoto(dialog.getByRole("button", { name: "Replace" }));
  await picker.setFiles(replacement);
  await expectPhoto(image, "blue");
  await page.reload();
  await expect(page.getByText("1/52 filled", { exact: true })).toBeVisible();
  await expectPhoto(currentTile(page).locator("img"), "blue");
  await currentTile(page).click();
  await expectPhoto(image, "blue");
});

test("locked photos stay in order while another tab adds a week", async ({ page, context }) => {
  await seed(page, "normal");
  const tile = page.getByRole("button", { name: "View week 11" });
  await tile.press("Enter");
  const dialog = page.getByRole("dialog");
  await expect(dialog).toHaveAccessibleName("Week 11");
  await expect(dialog.getByRole("button", { name: "Replace" })).toHaveCount(0);
  await page.keyboard.press("ArrowRight");
  await expect(dialog).toHaveAccessibleName("Week 12");
  const other = await context.newPage();
  await other.goto("/u/alice");
  await upload(other);
  await page.bringToFront();
  await expect(page.getByText("13/52 filled", { exact: true })).toBeAttached();
  await expect(dialog).toHaveAccessibleName("Week 12");
  await expect(dialog.getByRole("button", { name: "Next photo" })).toBeDisabled();
  await page.keyboard.press("ArrowLeft");
  await expect(dialog).toHaveAccessibleName("Week 11");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(tile).toBeFocused();
  await currentTile(page).click();
  await expectPhoto(dialog.getByRole("img", { name: "Week 25" }), "red");
});

test("an older file chooser cannot overwrite another tab’s replacement", async ({ page, context }) => {
  await upload(page);
  const other = await context.newPage();
  await other.goto("/u/alice");
  await expectPhoto(currentTile(other).locator("img"), "red");
  const stale = await photoFile(page, "lime");
  const winner = await photoFile(other, "blue");
  const pending = await choosePhoto(page.getByRole("button", { name: "Replace week 25" }));
  const newer = await choosePhoto(other.getByRole("button", { name: "Replace week 25" }));
  await newer.setFiles(winner);
  await expectPhoto(currentTile(other).locator("img"), "blue");
  await page.bringToFront();
  await expectPhoto(currentTile(page).locator("img"), "blue");
  await pending.setFiles(stale);
  await expect(page.getByRole("status").filter({ hasText: "Another tab" })).toContainText("Choose Replace");
  await page.reload();
  await expectPhoto(currentTile(page).locator("img"), "blue");
});

test("past years show their own photos without editing controls", async ({ page }) => {
  await seed(page, "history");
  const year = page.getByRole("combobox", { name: "Year" });
  const pastYears = (await year.locator("option").allTextContents()).filter((y) => y !== "2026");
  expect(pastYears).toEqual(["2025", "2024"]);
  for (const value of pastYears) {
    await year.selectOption(value);
    await expect(page.getByText(`Viewing ${value}`)).toBeVisible();
    await expect(page.getByRole("button", { name: /upload|replace/i })).toHaveCount(0);
    await page.getByRole("button", { name: /^View week/ }).first().click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText(value);
    await expect(dialog.getByRole("button", { name: "Replace" })).toHaveCount(0);
    await dialog.getByRole("button", { name: "Close" }).click();
    await expect(dialog).toBeHidden();
  }
  await year.selectOption("2026");
  await expect(page.getByRole("button", { name: /^(Upload|Replace) week 25/ }).first()).toBeVisible();
});

test("phone grid fits four columns and keeps lightbox controls in reach", async ({ page }) => {
  test.skip((page.viewportSize()?.width ?? Infinity) >= 640, "Phone viewport only");
  await seed(page, "normal");
  const tiles = page.getByRole("listitem");
  const rows = await tiles.evaluateAll((tiles) => tiles.map((tile) => tile.getBoundingClientRect().top));
  expect(rows.filter((top) => top === rows[0])).toHaveLength(4);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByRole("button", { name: "View week 02" }).click();
  const dialog = page.getByRole("dialog");
  for (const name of ["Close", "Previous photo", "Next photo"]) {
    await expect(dialog.getByRole("button", { name })).toBeInViewport({ ratio: 1 });
  }
  await dialog.getByRole("button", { name: "Next photo" }).click();
  await expect(dialog).toHaveAccessibleName("Week 03");
});

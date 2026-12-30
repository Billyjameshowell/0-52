import { expect, type Locator, type Page } from "@playwright/test";

export async function login(page: Page) {
  await page.goto("/login");
  await page.getByLabel("Handle").fill("alice");
  await page.getByRole("button", { name: "Continue" }).click();
  await expect(page).toHaveURL("/u/alice");
  await expect(page.getByRole("heading", { name: "@alice" })).toBeVisible();
  await expect(page.getByText("0/52 filled", { exact: true })).toBeVisible();
}

export async function seed(page: Page, fixture: "normal" | "history") {
  await page.goto(`/u/alice?fixture=${fixture}`);
  await expect(page).toHaveURL("/u/alice");
  if (fixture === "normal") {
    await expect(page.getByText("12/52 filled", { exact: true })).toBeVisible();
  } else {
    await expect(page.getByRole("combobox", { name: "Year" })).toHaveValue("2026");
  }
}

export async function photoFile(page: Page, color: "red" | "blue" | "lime") {
  const data = await page.evaluate((color) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 100;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, 100, 100);
    return canvas.toDataURL().split(",")[1];
  }, color);
  return { name: `${color}.png`, mimeType: "image/png", buffer: Buffer.from(data, "base64") };
}

export async function choosePhoto(button: Locator) {
  const chooser = button.page().waitForEvent("filechooser");
  await button.click();
  return chooser;
}

export function currentTile(page: Page) {
  return page.getByRole("button", { name: "View week 25" });
}

export async function expectPhoto(image: Locator, color: "red" | "blue") {
  await expect(image).toBeVisible();
  // Allow for JPEG compression and wait for replacement images to decode.
  await expect.poll(() => image.evaluate((img: HTMLImageElement) => {
    if (!img.naturalWidth) return null;
    const ctx = document.createElement("canvas").getContext("2d")!;
    ctx.drawImage(img, 0, 0, 1, 1);
    const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
    if (r > 230 && g < 25 && b < 25) return "red";
    if (b > 230 && g < 25 && r < 25) return "blue";
    return [r, g, b];
  })).toBe(color);
}

export async function upload(page: Page) {
  const file = await photoFile(page, "red");
  const picker = await choosePhoto(page.getByRole("list").getByRole("button", { name: "Upload week 25" }));
  await picker.setFiles(file);
  await expectPhoto(currentTile(page).locator("img"), "red");
}

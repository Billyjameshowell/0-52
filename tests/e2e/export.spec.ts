import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { login, upload } from "./photos";

test("the downloaded PNG places the photo in week 25 and leaves week 26 empty", async ({ page }) => {
  // Exercise the download path even on devices that offer native file sharing.
  await page.addInitScript(() => Object.defineProperty(navigator, "canShare", { value: undefined }));
  await login(page);
  await upload(page);
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download PNG" }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toBe("alice-2026.png");
  const png = await readFile(await download.path());
  expect(png.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");

  const grid = await page.evaluate(async (data) => {
    const image = new Image();
    image.src = "data:image/png;base64," + data;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(image, 0, 0);
    // Sample inside the first two tiles of row four, away from borders and numbers.
    const pixel = (x: number) => Array.from(ctx.getImageData(x, 390, 1, 1).data);
    return { width: canvas.width, height: canvas.height, photo: pixel(60), empty: pixel(226) };
  }, png.toString("base64"));
  expect([grid.width, grid.height]).toEqual([1362, 762]);
  const [red, green, blue, alpha] = grid.photo;
  expect(red).toBeGreaterThan(230);
  expect(Math.max(green, blue)).toBeLessThan(25);
  expect(alpha).toBe(255);
  expect(Math.min(...grid.empty)).toBeGreaterThan(230);
});

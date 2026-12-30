import { SANDBOX } from "@/lib/clock";
import { LEGACY_KEY, replaceSandbox, type StoredPost } from "@/lib/photoDb";
import { postId } from "@/lib/types";
import { getOpenWeek } from "@/lib/weekTime";
import { getWeekDateRange, WEEKS_PER_YEAR } from "@/lib/weeks";

export const FIXTURES = ["normal", "empty", "full", "history", "social", "legacy", "broken"];

function landscape(seed: number, width: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = width * 9 / 16;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(width / 960, width / 960);
  const hue = (seed * 137.5) % 360;
  const sky = ctx.createLinearGradient(0, 0, 0, 470);
  sky.addColorStop(0, `hsl(${hue}, 80%, 56%)`);
  sky.addColorStop(1, `hsl(${hue + 70}, 100%, 87%)`);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 960, 540);
  ctx.fillStyle = "#fff3bd";
  ctx.beginPath();
  ctx.arc(480 + 320 * Math.sin(seed), 165 + 55 * Math.cos(seed), 85, 0, 2 * Math.PI);
  ctx.fill();
  for (let layer = 0; layer < 4; layer++) {
    ctx.fillStyle = `hsl(${hue + 165 + layer * 16}, 55%, ${58 - layer * 13}%)`;
    ctx.beginPath();
    ctx.moveTo(0, 540);
    for (let x = 0; x <= 960; x += 4) {
      ctx.lineTo(x, 270 + layer * 65 + 60 * Math.sin(seed + layer * 2 + x / 180) + 20 * Math.cos(x / 67 + seed));
    }
    ctx.lineTo(960, 540);
    ctx.fill();
  }
  return canvas.toDataURL("image/jpeg", 0.88);
}

async function blob(url: string) {
  return (await fetch(url)).blob();
}

export async function seedFixture(name: string) {
  if (!SANDBOX || !FIXTURES.includes(name)) throw new Error("Unknown sandbox fixture");
  const open = getOpenWeek();
  const rows: { post: StoredPost; photo: Blob }[] = [];
  const legacy: { imageDataUrl: string }[] = [];

  async function add(handle: string, year: number, week: number) {
    const seed = year * 52 + week + handle.charCodeAt(0) * 17;
    const { start } = getWeekDateRange(year, week);
    start.setUTCHours(64); // Wednesday at 16:00 UTC
    const updatedAt = start.toISOString();
    const entry = { id: postId(handle, year, week), handle, year, week, createdAt: updatedAt, updatedAt };
    const imageDataUrl = landscape(seed, 960);
    if (name === "legacy") {
      legacy.push({ ...entry, imageDataUrl });
      return;
    }
    const thumb = await blob(landscape(seed, 320));
    const photo = name === "broken" && week === 1
      ? new Blob(["invalid jpeg"], { type: "image/jpeg" })
      : await blob(imageDataUrl);
    rows.push({ post: { ...entry, thumb }, photo });
  }

  const count = name === "empty" ? 0 : name === "full" ? WEEKS_PER_YEAR
    : name === "legacy" || name === "broken" ? 3 : 12;
  for (let week = 1; week <= count; week++) await add("alice", open.year, week);
  if (name === "history") {
    for (const year of [open.year - 1, open.year - 2]) {
      for (let week = 1; week <= WEEKS_PER_YEAR; week += 3) await add("alice", year, week);
    }
  }
  if (name === "social") {
    for (const handle of ["bob", "carol"]) {
      for (let week = Math.min(open.week, 52); week > Math.max(0, open.week - 5); week--) {
        await add(handle, open.year, week);
      }
    }
  }
  await replaceSandbox(rows);
  localStorage.removeItem(LEGACY_KEY);
  if (name === "legacy") localStorage.setItem(LEGACY_KEY, JSON.stringify(legacy));
  if (name === "broken") localStorage.setItem(LEGACY_KEY, "{invalid");
}

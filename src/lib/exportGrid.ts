import type { Post } from "@/lib/clientStore";
import { WEEKS_PER_YEAR, weekLabel } from "@/lib/weeks";

const FONT = "system-ui, -apple-system, Segoe UI, Roboto";

async function loadImage(src: string): Promise<HTMLImageElement> {
  const img = new Image();
  img.src = src;
  await img.decode();
  return img;
}

export async function exportProfileGridPng({
  handle,
  posts,
  year,
}: {
  handle: string;
  posts: Post[];
  year: number;
}) {
  // Landscape tiles (16:9 aspect ratio)
  const cols = 8;
  const rows = 7; // 52 weeks = 8*6 + 4 = need 7 rows
  const tileW = 160;
  const tileH = 90; // 16:9
  const gap = 6;
  const pad = 20;
  const headerH = 56;

  const width = pad * 2 + cols * tileW + (cols - 1) * gap;
  const height = pad * 2 + headerH + rows * tileH + (rows - 1) * gap;

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Missing canvas context");
  ctx.imageSmoothingQuality = "high";

  // Background
  ctx.fillStyle = "#fafafa";
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = "#18181b";
  ctx.font = `bold 24px ${FONT}`;
  ctx.fillText(`@${handle}`, pad, pad + 28);

  ctx.fillStyle = "#71717a";
  ctx.font = `500 12px ${FONT}`;
  ctx.fillText(`${year} — ${posts.length}/${WEEKS_PER_YEAR}`, pad, pad + 46);

  const byWeek = new Map(posts.map((p) => [p.week, p]));
  const images = await Promise.all(
    Array.from({ length: WEEKS_PER_YEAR }, async (_, i) => {
      const post = byWeek.get(i + 1);
      return post ? loadImage(post.thumbUrl).catch(() => null) : null;
    }),
  );

  images.forEach((img, idx) => {
    const x = pad + (idx % cols) * (tileW + gap);
    const y = pad + headerH + Math.floor(idx / cols) * (tileH + gap);

    if (img) {
      ctx.drawImage(img, x, y, tileW, tileH);
    } else {
      ctx.fillStyle = "#f4f4f5";
      ctx.fillRect(x, y, tileW, tileH);
      ctx.fillStyle = "#6b6b74";
      ctx.font = `600 12px ${FONT}`;
      const label = weekLabel(idx + 1);
      const textW = ctx.measureText(label).width;
      ctx.fillText(label, x + (tileW - textW) / 2, y + tileH / 2 + 4);
    }

    // Border
    ctx.strokeStyle = "#d4d4d8";
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, tileW, tileH);
  });

  // Watermark
  ctx.fillStyle = "#a1a1aa";
  ctx.font = `500 10px ${FONT}`;
  ctx.fillText("0/52", width - pad - 30, height - pad + 4);

  const blob: Blob = await new Promise((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("toBlob failed"))), "image/png");
  });

  const file = new File([blob], `${handle}-${year}.png`, { type: "image/png" });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ title: `@${handle} — ${year}`, files: [file] });
      return;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return; // closed by the person
      // Sharing was refused, so download instead.
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

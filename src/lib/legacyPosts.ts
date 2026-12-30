import { makeThumb } from "@/lib/imageCrop";
import { LEGACY_KEY, readPosts, writePost, type StoredPost } from "@/lib/photoDb";
import { postId } from "@/lib/types";
import { getOpenWeek, isOpen } from "@/lib/weekTime";
import { WEEKS_PER_YEAR } from "@/lib/weeks";

export type LegacyPhoto = { post: StoredPost; photo: Blob };

type LegacyEntry = {
  handle: string;
  year?: number;
  week: number;
  imageDataUrl: string;
  caption?: string;
  createdAt?: string;
  updatedAt?: string;
};

const toIso = (date?: string) => new Date(Date.parse(date ?? "") || 0).toISOString();

async function convert(entry: LegacyEntry): Promise<LegacyPhoto> {
  const { handle, week, imageDataUrl, caption } = entry;
  if (!handle || !Number.isInteger(week) || week < 1 || week > WEEKS_PER_YEAR) {
    throw new Error("Not a weekly post");
  }
  const year = entry.year ?? getOpenWeek().year;
  const photo = await (await fetch(imageDataUrl)).blob();
  // A photo this browser can't draw is still kept, byte for byte.
  const thumb = await createImageBitmap(photo).then(makeThumb).catch(() => photo);
  const updatedAt = toIso(entry.updatedAt);
  const createdAt = toIso(entry.createdAt ?? entry.updatedAt);
  return {
    photo,
    post: { id: postId(handle, year, week), handle, year, week, caption, createdAt, updatedAt, thumb },
  };
}

/**
 * Copies photos from the old localStorage list. Safe to repeat and to run in two tabs:
 * a newer photo replaces a stored one only if its week was open when it was taken. A photo
 * leaves the old list only once it is stored, or once a newer one has taken its week.
 * Returns the photos that could not be stored, so they can still be shown.
 */
export async function importLegacyPosts(): Promise<{ unstored: LegacyPhoto[]; complete: boolean }> {
  const raw = localStorage.getItem(LEGACY_KEY);
  if (!raw) return { unstored: [], complete: true };

  let entries: LegacyEntry[];
  try {
    entries = JSON.parse(raw).filter((entry: LegacyEntry | null) => entry?.imageDataUrl);
  } catch {
    return { unstored: [], complete: false };
  }

  const stored = new Map((await readPosts().catch(() => [])).map((p) => [p.id, p.updatedAt]));
  const unstored: LegacyPhoto[] = [];
  const refused: LegacyEntry[] = [];
  let complete = true;
  for (const entry of entries) {
    const id = postId(entry.handle, entry.year ?? getOpenWeek().year, entry.week);
    if ((stored.get(id) ?? "") >= toIso(entry.updatedAt)) continue;
    let converted: LegacyPhoto | undefined;
    try {
      converted = await convert(entry);
      const { post, photo } = converted;
      const wasOpen = isOpen(post, getOpenWeek(new Date(post.updatedAt)));
      let locked = false;
      await writePost(post, photo, (existing) => {
        if (!existing) return true;
        const newer = existing.updatedAt < post.updatedAt;
        locked = newer && !wasOpen;
        return newer && wasOpen;
      });
      if (locked) refused.push(entry);
    } catch {
      complete = false;
      if (converted) unstored.push(converted);
    }
  }

  // An old tab may have added a photo meanwhile. Its storage event starts another import.
  if (complete && localStorage.getItem(LEGACY_KEY) === raw) {
    if (refused.length) localStorage.setItem(LEGACY_KEY, JSON.stringify(refused));
    else localStorage.removeItem(LEGACY_KEY);
  }
  return { unstored, complete };
}

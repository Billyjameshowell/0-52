import { appNow, SANDBOX } from "@/lib/clock";
import { announceChange } from "@/lib/clientStore";
import { makePhoto } from "@/lib/imageCrop";
import { writePost } from "@/lib/photoDb";
import { postId } from "@/lib/types";
import { isOpen, type IsoWeek } from "@/lib/weekTime";
import { weekLabel } from "@/lib/weeks";

/** An error whose message tells the person what to do. */
export class PhotoError extends Error {}

/**
 * Crops and stores a photo for a week. `seen` is the updatedAt of the photo the person
 * chose to replace, so a newer photo from another tab is never replaced unseen.
 */
export async function savePhoto(input: {
  handle: string;
  slot: IsoWeek;
  file: File;
  seen: string | undefined;
}) {
  const { handle, slot, file, seen } = input;
  const label = weekLabel(slot.week);

  const source = await createImageBitmap(file).catch(() => {
    throw new PhotoError("This browser can’t open that file. Try a JPEG or PNG.");
  });
  const { photo, thumb } = await makePhoto(source).finally(() => source.close());

  const now = appNow().toISOString();
  const post = { id: postId(handle, slot.year, slot.week), handle, ...slot, createdAt: now, updatedAt: now, thumb };
  let closed = false;
  let saved: boolean;
  try {
    saved = await writePost(post, photo, (existing) => {
      closed = !isOpen(slot);
      post.createdAt = existing?.createdAt ?? now;
      // updatedAt doubles as a revision for thumbnails and stale-tab checks.
      if (process.env.NODE_ENV === "development" && SANDBOX && existing && existing.updatedAt >= now) {
        post.updatedAt = new Date(Date.parse(existing.updatedAt) + 1).toISOString();
      }
      return !closed && (!existing || existing.updatedAt === seen);
    });
  } catch (error) {
    const full = error instanceof DOMException && error.name === "QuotaExceededError";
    throw new PhotoError(
      full
        ? "There is no room left in this browser. Free up some space, then try again."
        : "This browser didn’t save the photo. Allow site data or leave private browsing, then try again.",
    );
  }

  await announceChange();
  if (closed) {
    throw new PhotoError(`Week ${label} closed on Monday at 12pm ET, so this photo wasn’t saved.`);
  }
  if (!saved) {
    throw new PhotoError(
      `Another tab just added a photo for week ${label}. It’s shown here now. Choose Replace if you still want yours.`,
    );
  }
  // Asks the browser not to clear the photos when disk space is low.
  navigator.storage?.persist?.().catch(() => {});
}

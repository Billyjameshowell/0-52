"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import type { LegacyPhoto } from "@/lib/legacyPosts";
import { SANDBOX } from "@/lib/clock";
import { LEGACY_KEY, LIBRARY_NAME, readPhoto, readPosts, type StoredPost } from "@/lib/photoDb";
import type { WeeklyPost } from "@/lib/types";

export type Post = WeeklyPost & { thumbUrl: string };

type Library = {
  ready: boolean;
  posts: Post[];
  problem: string | null;
};

const LOADING: Library = { ready: false, posts: [], problem: null };

const BLOCKED =
  "This browser is blocking storage, so photos can’t be saved here. Allow site data or leave private browsing, then reload.";
const NOT_IMPORTED =
  "Some earlier photos couldn’t be moved to the new storage. Nothing was deleted. Reload to try again.";

let library = LOADING;
let stored: StoredPost[] = [];
let unstored: LegacyPhoto[] = [];
let importFailed = false;
let channel: BroadcastChannel | null = null;
const listeners = new Set<() => void>();
const thumbs = new Map<string, { updatedAt: string; url: string }>();

function thumbUrl({ id, updatedAt, thumb }: StoredPost): string {
  const known = thumbs.get(id);
  if (known?.updatedAt === updatedAt) return known.url;
  if (known) URL.revokeObjectURL(known.url);
  const url = URL.createObjectURL(thumb);
  thumbs.set(id, { updatedAt, url });
  return url;
}

async function refresh() {
  let blocked = false;
  try {
    stored = await readPosts();
  } catch {
    blocked = true;
  }
  const ids = new Set(stored.map((p) => p.id));
  unstored = unstored.filter(({ post }) => !ids.has(post.id));

  library = {
    ready: true,
    posts: [...stored, ...unstored.map(({ post }) => post)]
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .map(({ thumb, ...post }) => ({ ...post, thumbUrl: thumbUrl({ ...post, thumb }) })),
    problem: blocked ? BLOCKED : importFailed ? NOT_IMPORTED : null,
  };
  listeners.forEach((notify) => notify());
}

async function importLegacy() {
  try {
    if (!localStorage.getItem(LEGACY_KEY)) return;
    const { importLegacyPosts } = await import("@/lib/legacyPosts");
    const outcome = await importLegacyPosts();
    unstored = outcome.unstored;
    importFailed = !outcome.complete;
  } catch {
    // Storage is blocked. refresh() reports it.
  }
}

async function initialize() {
  if (process.env.NODE_ENV === "development" && SANDBOX) {
    const url = new URL(location.href);
    const fixture = url.searchParams.get("fixture");
    if (fixture) {
      const { FIXTURES, seedFixture } = await import("@/lib/fixtures");
      if (FIXTURES.includes(fixture)) {
        try {
          await seedFixture(fixture);
          url.searchParams.delete("fixture");
          history.replaceState(history.state, "", url);
        } catch (error) {
          console.error("Could not load sandbox fixture", error);
          library = { ready: true, posts: [], problem: "Sandbox fixture failed. Reload to retry." };
          listeners.forEach((notify) => notify());
          return;
        }
        await importLegacy();
        channel?.postMessage("reset");
        await refresh();
        return;
      }
    }
  }
  await importLegacy();
  await refresh();
}

function start() {
  if (channel) return;
  channel = new BroadcastChannel(LIBRARY_NAME);
  channel.onmessage = async (event) => {
    if (process.env.NODE_ENV === "development" && SANDBOX && event.data === "reset") {
      for (const { url } of thumbs.values()) URL.revokeObjectURL(url);
      thumbs.clear();
      unstored = [];
      importFailed = false;
      await importLegacy();
    }
    await refresh();
  };
  window.addEventListener("pageshow", (e) => e.persisted && refresh());
  // A tab still running the old version writes to the old list.
  window.addEventListener("storage", (e) => {
    if (e.key === LEGACY_KEY && e.newValue) importLegacy().then(announceChange);
  });
  void initialize();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  start();
  return () => {
    listeners.delete(listener);
  };
}

/** Shows a new photo here and tells the other tabs. */
export async function announceChange() {
  channel?.postMessage(null);
  await refresh();
}

/** All posts in this browser, newest first. */
export function useLibrary(): Library {
  return useSyncExternalStore(
    subscribe,
    () => library,
    () => LOADING,
  );
}

export function useUserPosts(handle: string) {
  const { posts, ...rest } = useLibrary();
  const userPosts = useMemo(() => posts.filter((p) => p.handle === handle), [posts, handle]);
  return { posts: userPosts, ...rest };
}

/** An object URL for the full-size photo, or null until it is read. */
export function usePhotoUrl({ id, updatedAt }: WeeklyPost): string | null {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    let current: string | null = null;
    let cancelled = false;
    (async () => {
      const photo =
        (await readPhoto(id).catch(() => undefined)) ??
        unstored.find(({ post }) => post.id === id)?.photo;
      if (!photo || cancelled) return;
      current = URL.createObjectURL(photo);
      setUrl(current);
    })();
    return () => {
      cancelled = true;
      if (current) URL.revokeObjectURL(current);
    };
  }, [id, updatedAt]);

  return url;
}

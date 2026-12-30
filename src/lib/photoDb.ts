import { SANDBOX } from "@/lib/clock";
import type { WeeklyPost } from "@/lib/types";

// The grid reads "posts", which carry a small thumbnail. Full photos stay in "photos" until opened.
export type StoredPost = WeeklyPost & { thumb: Blob };

// Where posts lived before IndexedDB: a JSON array with data URLs, in localStorage.
export const LEGACY_KEY = SANDBOX ? "oneper_sandbox_posts_v2" : "oneper_posts_v2";
export const LIBRARY_NAME = SANDBOX ? "oneper_sandbox" : "oneper";

let connection: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (connection) return connection;
  const opening = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(LIBRARY_NAME, 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore("posts", { keyPath: "id" });
      request.result.createObjectStore("photos");
    };
    request.onsuccess = () => {
      request.result.onclose = () => (connection = null);
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
  connection = opening;
  opening.catch(() => (connection = null));
  return opening;
}

function result<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function readPosts(): Promise<StoredPost[]> {
  const db = await open();
  return result(db.transaction("posts").objectStore("posts").getAll());
}

export async function readPhoto(id: string): Promise<Blob | undefined> {
  const db = await open();
  return result(db.transaction("photos").objectStore("photos").get(id));
}

/**
 * Writes a post and its photo together, or neither. `allow` sees the stored post
 * inside the same transaction, so no other tab can write in between.
 * Resolves to false when `allow` refused.
 */
export async function writePost(
  post: StoredPost,
  photo: Blob,
  allow: (existing: StoredPost | undefined) => boolean,
): Promise<boolean> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["posts", "photos"], "readwrite", { durability: "strict" });
    const posts = tx.objectStore("posts");
    const existing = posts.get(post.id);
    let allowed = false;
    existing.onsuccess = () => {
      allowed = allow(existing.result);
      if (!allowed) return;
      posts.put(post);
      tx.objectStore("photos").put(photo, post.id);
    };
    tx.oncomplete = () => resolve(allowed);
    tx.onabort = () => reject(tx.error);
  });
}

// Replace the sandbox in one transaction so other tabs never see a partial grid.
export async function replaceSandbox(rows: { post: StoredPost; photo: Blob }[]) {
  if (!SANDBOX) throw new Error("Sandbox disabled");
  const db = await open();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(["posts", "photos"], "readwrite");
    const posts = tx.objectStore("posts");
    const photos = tx.objectStore("photos");
    posts.clear();
    photos.clear();
    for (const { post, photo } of rows) {
      posts.put(post);
      photos.put(photo, post.id);
    }
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(tx.error);
  });
}

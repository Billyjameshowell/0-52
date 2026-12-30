import { IDBFactory, IDBObjectStore } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/clientStore", () => ({ announceChange: vi.fn() }));
vi.mock("@/lib/imageCrop", () => ({
  makePhoto: async ({ file }: { file: File }) => ({ photo: file, thumb: new Blob(["thumb:", file]) }),
  makeThumb: async () => new Blob(["thumbnail"]),
}));

const slot = { year: 2026, week: 2 };
const id = "ada:2026:2";
const first = "2026-01-06T12:00:00.000Z";
const later = "2026-01-07T12:00:00.000Z";
const decode = vi.fn((file: Blob) => Promise.resolve({ file, close: vi.fn() }));
let db: typeof import("@/lib/photoDb");
let savePhoto: typeof import("@/lib/savePhoto").savePhoto;
let importLegacyPosts: typeof import("@/lib/legacyPosts").importLegacyPosts;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("NEXT_PUBLIC_ANY_WEEK_PICK", "0");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(first);
  vi.stubGlobal("indexedDB", new IDBFactory());
  vi.stubGlobal("navigator", {});
  vi.stubGlobal("createImageBitmap", decode);
  const data = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
    removeItem: (key: string) => data.delete(key),
  });
  db = await import("@/lib/photoDb");
  ({ savePhoto } = await import("@/lib/savePhoto"));
  ({ importLegacyPosts } = await import("@/lib/legacyPosts"));
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  decode.mockReset();
});

function save(bytes: string, seen?: string) {
  return savePhoto({ handle: "ada", slot, file: new File([bytes], "photo.jpg"), seen });
}

async function expectStored(bytes: string, updatedAt = first) {
  const posts = await db.readPosts();
  expect(posts).toMatchObject([{ id, createdAt: first, updatedAt }]);
  expect(await posts[0].thumb.text()).toBe("thumb:" + bytes);
  expect(await (await db.readPhoto(id))?.text()).toBe(bytes);
}

// Simulate browser storage errors after a request succeeds, before commit.
function failWrites(matches: (store: string, value: unknown) => boolean, error: DOMException) {
  const put = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, "put").mockImplementation(function (this: IDBObjectStore, value, key) {
    const request = put.call(this, value, key);
    if (matches(this.name, value)) {
      request.addEventListener("success", () => {
        this.transaction.abort();
        Object.defineProperty(this.transaction, "error", { value: error });
      });
    }
    return request;
  });
}

function exhaustQuota() {
  failWrites((store) => store === "photos", new DOMException("Full", "QuotaExceededError"));
}

describe("photo transactions", () => {
  const thumb = new Blob(["thumb:first"], { type: "image/webp" });
  const photo = new Blob(["first"], { type: "image/jpeg" });
  const post = { id, ...slot, handle: "ada", createdAt: first, updatedAt: first, thumb };

  it.each(["writePost", "replaceSandbox"])("%s keeps images when private WebKit rejects Blob writes", async (method) => {
    vi.resetModules();
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("NEXT_PUBLIC_SANDBOX", "1");
    db = await import("@/lib/photoDb");
    failWrites(
      (_, value) => value instanceof Blob ||
        (typeof value === "object" && value !== null && "thumb" in value && value.thumb instanceof Blob),
      new DOMException("Error preparing Blob/File", "UnknownError"),
    );
    if (method === "replaceSandbox") await db.replaceSandbox([{ post, photo }]);
    else await db.writePost(post, photo, () => true);
    await expectStored("first");
    expect((await db.readPosts())[0].thumb.type).toBe("image/webp");
    expect((await db.readPhoto(id))?.type).toBe("image/jpeg");
  });

  it("reads and replaces existing Blob records", async () => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open(db.LIBRARY_NAME, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore("posts", { keyPath: "id" }).put(post);
        request.result.createObjectStore("photos").put(photo, id);
      };
      request.onsuccess = () => { request.result.close(); resolve(); };
      request.onerror = () => reject(request.error);
    });
    await expectStored("first");
    vi.setSystemTime(later);
    await save("second", first);
    await expectStored("second", later);
  });

  it("starts empty and reads the committed thumbnail and original separately", async () => {
    expect(await db.readPosts()).toEqual([]);
    expect(await db.readPhoto(id)).toBeUndefined();
    await save("first");
    await expectStored("first");
  });

  it("replaces the seen revision and keeps its creation time", async () => {
    await save("first");
    vi.setSystemTime(later);
    await save("second", first);
    await expectStored("second", later);
  });

  it.each([false, true])("allows a single winner when racing saves with an existing post = %s", async (existing) => {
    if (existing) await save("original");
    vi.setSystemTime(later);
    const photos = ["left", "right"];
    const results = await Promise.allSettled(photos.map((photo) => save(photo, existing ? first : undefined)));
    const winner = results.findIndex((result) => result.status === "fulfilled");
    expect(winner).toBeGreaterThanOrEqual(0);
    expect(results[1 - winner]).toMatchObject({ status: "rejected", reason: { message: expect.stringMatching(/Another tab/) } });
    expect(await (await db.readPhoto(id))?.text()).toBe(photos[winner]);
    const posts = await db.readPosts();
    expect(posts).toMatchObject([{ id, createdAt: existing ? first : later, updatedAt: later }]);
    expect(await posts[0].thumb.text()).toBe("thumb:" + photos[winner]);
  });

  it("rolls back both stores on quota exhaustion during replacement", async () => {
    await save("original");
    vi.setSystemTime(later);
    exhaustQuota();
    await expect(save("new", first)).rejects.toThrow(/no room left/);
    await expectStored("original");
  });

  it("checks the deadline again after decoding crosses Monday noon", async () => {
    vi.setSystemTime("2026-01-12T16:59:59Z");
    decode.mockImplementationOnce(async (file) => {
      vi.setSystemTime("2026-01-12T17:00:00Z");
      return { file, close: vi.fn() };
    });
    await expect(save("late")).rejects.toThrow(/Week 02 closed/);
    expect(await db.readPosts()).toEqual([]);
    expect(await db.readPhoto(id)).toBeUndefined();
  });

  it("keeps the original if the replacement cannot be decoded", async () => {
    await save("original");
    decode.mockRejectedValueOnce(new Error("bad image"));
    await expect(save("bad", first)).rejects.toThrow(/JPEG or PNG/);
    await expectStored("original");
  });

  it("can retry after the browser denies database access", async () => {
    vi.spyOn(indexedDB, "open").mockImplementationOnce(() => { throw new DOMException("Denied", "SecurityError"); });
    await expect(save("blocked")).rejects.toThrow(/Allow site data/);
    await save("retry");
    await expectStored("retry");
  });
});

const legacy = { ...slot, handle: "ada", updatedAt: later, imageDataUrl: "data:image/jpeg,legacy", caption: "Snow" };

function seed(entries: unknown[]) {
  const raw = JSON.stringify(entries);
  localStorage.setItem(db.LEGACY_KEY, raw);
  return raw;
}

describe("legacy import", () => {
  it("imports once across concurrent tabs and retries, defaulting to the open ISO year", async () => {
    vi.setSystemTime("2025-12-30T12:00:00Z");
    seed([{ ...legacy, year: undefined }]);
    await Promise.all([importLegacyPosts(), importLegacyPosts()]);
    expect(localStorage.getItem(db.LEGACY_KEY)).toBeNull();
    expect(await importLegacyPosts()).toEqual({ complete: true, unstored: [] });
    expect(await db.readPosts()).toMatchObject([{ id, caption: "Snow", createdAt: later, updatedAt: later }]);
    expect(await (await db.readPhoto(id))?.text()).toBe("legacy");
  });

  it("keeps the newest eligible photo regardless of entry order", async () => {
    const old = { ...legacy, updatedAt: first, imageDataUrl: "data:image/jpeg,old" };
    seed([old, legacy, old]);
    await importLegacyPosts();
    expect(await db.readPosts()).toMatchObject([{ id, updatedAt: later }]);
    expect(await (await db.readPhoto(id))?.text()).toBe("legacy");
    expect(localStorage.getItem(db.LEGACY_KEY)).toBeNull();
  });

  it("preserves a locked replacement in localStorage and imports other weeks", async () => {
    await save("original");
    const locked = { ...legacy, updatedAt: "2026-01-12T17:00:00Z" };
    seed([locked, { ...legacy, week: 1 }]);
    await importLegacyPosts();
    expect(localStorage.getItem(db.LEGACY_KEY)).toBe(JSON.stringify([locked]));
    expect(await (await db.readPhoto(id))?.text()).toBe("original");
    expect(await (await db.readPhoto("ada:2026:1"))?.text()).toBe("legacy");
  });

  it("retains the original bytes for an undrawable thumbnail", async () => {
    seed([legacy]);
    decode.mockRejectedValueOnce(new Error("unsupported"));
    await importLegacyPosts();
    const [post] = await db.readPosts();
    expect(await post.thumb.text()).toBe("legacy");
    expect(await (await db.readPhoto(id))?.text()).toBe("legacy");
  });

  it("returns a displayable fallback on quota failure and keeps the source for retry", async () => {
    const raw = seed([legacy]);
    exhaustQuota();
    const result = await importLegacyPosts();
    expect(result).toMatchObject({ complete: false, unstored: [{ post: { id } }] });
    expect(await result.unstored[0].photo.text()).toBe("legacy");
    expect(localStorage.getItem(db.LEGACY_KEY)).toBe(raw);
    expect(await db.readPosts()).toEqual([]);
    expect(await db.readPhoto(id)).toBeUndefined();
  });

  it("leaves malformed data intact", async () => {
    localStorage.setItem(db.LEGACY_KEY, "[");
    expect(await importLegacyPosts()).toEqual({ complete: false, unstored: [] });
    expect(localStorage.getItem(db.LEGACY_KEY)).toBe("[");
  });

  it("does not clear edits made by another tab during conversion", async () => {
    seed([legacy]);
    const changed = JSON.stringify([legacy, { ...legacy, week: 3 }]);
    decode.mockImplementationOnce(async (file) => {
      localStorage.setItem(db.LEGACY_KEY, changed);
      return { file, close: vi.fn() };
    });
    await importLegacyPosts();
    expect(localStorage.getItem(db.LEGACY_KEY)).toBe(changed);
    expect(await (await db.readPhoto(id))?.text()).toBe("legacy");
  });
});

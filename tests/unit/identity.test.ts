import { afterEach, expect, it, vi } from "vitest";
import { decodeUserCookie, devLoginHandleFromEnv, encodeUserCookie, normalizeHandle } from "@/lib/auth";
import { postId } from "@/lib/types";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));

it("keeps handles, ISO years and weeks distinct in storage", () => {
  expect(postId("a-b", 2026, 1)).toBe("a-b:2026:1");
  expect(new Set([
    postId("a", 2026, 1), postId("b", 2026, 1), postId("a", 2025, 1), postId("a", 2026, 2),
  ]).size).toBe(4);
});

it.each([
  ["  @Ada_L-2! ", "ada_l-2"],
  ["Some.One@example.org", "someone"],
  ["ABCDEFGHIJKLMNOPQRSTUVWXYZ", "abcdefghijklmnopqrstuvwx"],
  ["@!?", ""],
])("normalizes %s", (input, expected) => {
  expect(normalizeHandle(input)).toBe(expected);
});

afterEach(() => vi.unstubAllEnvs());

it.each([
  ["FALSE", null],
  ["1", "dev"],
  ["@Demo.User", "demouser"],
] as const)("resolves DEV_LOGIN=%s", (value, expected) => {
  vi.stubEnv("DEV_LOGIN", value);
  expect(devLoginHandleFromEnv()).toBe(expected);
});

it("round-trips Unicode names and normalizes cookie values", () => {
  const cookie = encodeUserCookie({ handle: "@ZoE", displayName: "  Zoë 🌻 " });
  expect(decodeUserCookie(cookie)).toEqual({ handle: "zoe", displayName: "Zoë 🌻" });
});

it("falls back to the normalized handle for blank display names", () => {
  expect(decodeUserCookie(encodeUserCookie({ handle: "A", displayName: " " })))
    .toEqual({ handle: "a", displayName: "a" });
});

it("rejects malformed cookies and unusable handles", () => {
  expect(decodeUserCookie("broken")).toBeNull();
  expect(decodeUserCookie(Buffer.from('{"handle":42}').toString("base64url"))).toBeNull();
  expect(decodeUserCookie(encodeUserCookie({ handle: "!", displayName: "Ada" }))).toBeNull();
});

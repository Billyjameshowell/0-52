import { NextResponse } from "next/server";
import { headers } from "next/headers";
import {
  AUTH_COOKIE_NAME,
  encodeUserCookie,
  makeDevUser,
  normalizeHandle,
} from "@/lib/auth";

export async function POST(req: Request) {
  const form = await req.formData();
  const handle = normalizeHandle(String(form.get("handle") ?? ""));

  // Build redirect URL from headers (Fly proxy sets these correctly)
  const headersList = await headers();
  const host = headersList.get("host") ?? headersList.get("x-forwarded-host") ?? "oneper.fly.dev";
  const proto = headersList.get("x-forwarded-proto") ?? "https";
  const origin = `${proto}://${host}`;

  if (!handle) return NextResponse.redirect(`${origin}/login?error=handle`, 303);

  const res = NextResponse.redirect(`${origin}/u/${handle}`, 303);
  res.cookies.set({
    name: AUTH_COOKIE_NAME,
    value: encodeUserCookie(makeDevUser(handle)),
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return res;
}

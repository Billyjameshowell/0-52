import { cookies } from "next/headers";
import { appNow, CLOCK_COOKIE, SANDBOX } from "@/lib/clock";

export async function serverNow() {
  return appNow(SANDBOX ? (await cookies()).get(CLOCK_COOKIE)?.value : undefined);
}

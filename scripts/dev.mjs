import { spawn } from "node:child_process";
import { createHash } from "node:crypto";

const [mode = "normal", ...args] = process.argv.slice(2);
const dates = {
  normal: "2026-06-17T16:00:00Z",
  monday: "2026-06-22T15:59:00Z",
  "year-end": "2026-12-27T17:00:00Z",
  week53: "2026-12-30T17:00:00Z",
};
const port = process.env.PORT || 4000 + createHash("sha256").update(process.cwd()).digest().readUInt16BE() % 4000;
const env = {
  ...process.env,
  DEV_LOGIN: "alice",
  NEXT_PUBLIC_SANDBOX: "1",
  NEXT_PUBLIC_ANY_WEEK_PICK: "0",
  NEXT_PUBLIC_DEV_NOW: process.env.NEXT_PUBLIC_DEV_NOW || dates[mode] || dates.normal,
};
if (!/(?:Z|[+-]\d\d:\d\d)$/.test(env.NEXT_PUBLIC_DEV_NOW) || !Number.isFinite(Date.parse(env.NEXT_PUBLIC_DEV_NOW))) {
  throw new Error("NEXT_PUBLIC_DEV_NOW needs an ISO timestamp with a timezone.");
}
const fixture = mode === "demo" ? "?fixture=normal" : mode === "reset" ? "?fixture=empty" : "";
console.log("Open http://localhost:" + port + "/u/alice" + fixture);
const child = spawn("next", ["dev", "--port", String(port), ...args], { env, stdio: "inherit" });
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
child.on("exit", code => { process.exitCode = code ?? 0; });

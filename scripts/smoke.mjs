import { spawn, execFileSync } from "node:child_process";
import { cpSync } from "node:fs";
import { createServer } from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import assert from "node:assert/strict";

const local = process.argv[2] === "--build";
let origin = process.argv[2] || process.env.SMOKE_URL;
let server;
if (local) {
  const dir = ".next/standalone";
  cpSync("public", dir + "/public", { recursive: true });
  cpSync(".next/static", dir + "/.next/static", { recursive: true });
  const probe = createServer();
  await new Promise(resolve => probe.listen(0, "127.0.0.1", resolve));
  const port = String(probe.address().port);
  await new Promise(resolve => probe.close(resolve));
  origin = "http://127.0.0.1:" + port;
  server = spawn(process.execPath, ["server.js"], {
    cwd: dir, stdio: "inherit",
    env: { ...process.env, HOSTNAME: "127.0.0.1", PORT: port, DEV_LOGIN: "0" },
  });
}
if (!origin) throw new Error("Supply a deployed URL or use npm run smoke:build");
const get = path => fetch(new URL(path, origin), { redirect: "manual", signal: AbortSignal.timeout(8000) });
try {
  for (let i = 0; i < 30; i++) {
    if (server && server.exitCode !== null) throw new Error("Standalone server exited");
    const health = await get("/api/health").catch(() => null);
    if (health?.ok && (await health.json()).status === "ok") break;
    if (i === 29) throw new Error("Health check failed at " + origin);
    await delay(500);
  }
  const home = await get("/");
  assert.ok([307, 308].includes(home.status));
  assert.equal(new URL(home.headers.get("location"), origin).pathname, "/feed");
  for (const [path, marker] of [["/feed", "Global feed"], ["/login", 'name="handle"'], ["/u/alice", "alice"]]) {
    const response = await get(path);
    assert.equal(response.status, 200, path);
    const html = await response.text();
    assert.ok(html.includes(marker), path + " missing " + marker);
    if (path === "/feed") {
      const css = html.match(/href="([^"]+\.css[^"]*)"/)?.[1];
      assert.ok(css && (await get(css)).ok, "Missing stylesheet");
    }
    console.log("OK", path);
  }
  if (local && process.argv.includes("--browser")) {
    execFileSync("playwright", ["test", "--project=chromium"], {
      stdio: "inherit",
      env: { ...process.env, ONEPER_STANDALONE_PORT: new URL(origin).port },
    });
  }
} finally {
  server?.kill();
}

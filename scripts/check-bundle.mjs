import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const sandbox = /SandboxControls|Sandbox time \(UTC\)|Replace sandbox photos|oneper_sandbox|seedFixture|[Ss]andbox fixture|NEXT_PUBLIC_DEV_NOW/;
for (const root of [".next/static", ".next/server"]) {
  const files = readdirSync(root, { recursive: true }).filter(file => file.endsWith(".js"));
  if (!files.length) throw new Error("No production JavaScript in " + root);
  for (const file of files) {
    const path = join(root, file);
    const match = readFileSync(path, "utf8").match(sandbox);
    if (match) {
      console.error("Development code in production:", path, match[0]);
      process.exitCode = 1;
    }
  }
}
if (!process.exitCode) console.log("Checked client and server JavaScript for sandbox code");

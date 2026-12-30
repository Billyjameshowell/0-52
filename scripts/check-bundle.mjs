import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const root = ".next/static";
const files = readdirSync(root, { recursive: true }).filter(file => file.endsWith(".js"));
if (!files.length) throw new Error("No production JavaScript found");
const sandbox = /Sandbox time \(UTC\)|Replace sandbox photos|oneper_sandbox|seedFixture|[Ss]andbox fixture|NEXT_PUBLIC_DEV_NOW/;
for (const file of files) {
  const match = readFileSync(join(root, file), "utf8").match(sandbox);
  if (match) {
    console.error("Development code in production:", file, match[0]);
    process.exitCode = 1;
  }
}
if (!process.exitCode) console.log("Checked production JavaScript for sandbox code");

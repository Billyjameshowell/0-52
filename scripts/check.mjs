import { spawn, execFileSync } from "node:child_process";
import { existsSync } from "node:fs";

const fast = process.argv.includes("--fast");
function changes(...args) {
  return execFileSync("git", [...args, "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
}
const files = fast ? [...new Set([
  ...changes("diff", "--name-only", "HEAD"),
  ...changes("ls-files", "--others", "--exclude-standard"),
])] : [];
const focused = files.length && files.every(file =>
  /^(src|tests\/unit)\/.*\.tsx?$/.test(file) && existsSync(file)
);

function run(command, args) {
  return new Promise(resolve => {
    const child = spawn(command, args, { stdio: "inherit" });
    child.on("error", error => { console.error(error.message); resolve(false); });
    child.on("exit", code => resolve(code === 0));
  });
}

const results = await Promise.all([
  run("tsc", ["--noEmit"]),
  run("eslint", ["--cache", "--cache-location", ".cache/eslint", "--max-warnings=0", "--", ...(focused ? files : ["."])]),
  run("vitest", focused ? ["run", "--changed", "HEAD", "--passWithNoTests"] : ["run"]),
]);
if (results.includes(false)) process.exitCode = 1;

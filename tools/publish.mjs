import { spawnSync } from "node:child_process";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

function run(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    stdio: "inherit",
    env: process.env
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
}

run("npm", ["run", "sync"]);
run("npx", ["hexo", "clean"]);
run("npx", ["hexo", "generate"]);
run("git", ["add", "--all"]);

const diff = spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: root });
if (diff.status === 0) {
  console.log("No published-note changes to push.");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
run("git", ["commit", "-m", `publish: sync Wells' digital garden ${stamp}`]);
run("git", ["push", "origin", "HEAD"]);

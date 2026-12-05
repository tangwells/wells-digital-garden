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

function output(command, args) {
  const result = spawnSync(command, args, {
    cwd: root,
    encoding: "utf8",
    env: process.env
  });
  if (result.status !== 0) process.exit(result.status ?? 1);
  return result.stdout.trim().split("\n").filter(Boolean);
}

const publishRoots = ["source/_posts/", "source/images/"];
const publishFiles = new Set(["source/_data/site.json", "source/site.json"]);
const isPublishPath = (file) =>
  publishFiles.has(file) || publishRoots.some((prefix) => file.startsWith(prefix));
const dirtyPaths = [
  ...output("git", ["diff", "--name-only"]),
  ...output("git", ["diff", "--cached", "--name-only"]),
  ...output("git", ["ls-files", "--others", "--exclude-standard"])
];
const unexpectedPaths = [...new Set(dirtyPaths)].filter((file) => !isPublishPath(file));
if (unexpectedPaths.length) {
  console.error("Refusing to publish with non-publish changes in the worktree:");
  for (const file of unexpectedPaths) console.error(`  ${file}`);
  process.exit(1);
}

run("npm", ["run", "sync"]);
run("npm", ["run", "check"]);
run("git", [
  "add",
  "--",
  "source/_posts",
  "source/_data/site.json",
  "source/site.json",
  "source/images"
]);

const diff = spawnSync("git", ["diff", "--cached", "--quiet"], { cwd: root });
if (diff.status === 0) {
  console.log("No published-note changes to push.");
  process.exit(0);
}

const stamp = new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
run("git", ["commit", "-m", `publish: sync Wells' digital garden ${stamp}`]);
run("git", ["push", "origin", "HEAD"]);

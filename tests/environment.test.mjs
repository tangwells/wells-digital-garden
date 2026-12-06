import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const packageJson = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const workflow = readFileSync(join(root, ".github/workflows/pages.yml"), "utf8");
const publishScript = readFileSync(join(root, "tools/publish.mjs"), "utf8");
const verifyScript = readFileSync(join(root, "tools/verify-deployed-site.sh"), "utf8");

test("CI runs checks, browser tests, and a deployed-site smoke check", () => {
  assert.match(workflow, /run: npm run check/);
  assert.match(workflow, /run: npm run test:browser/);
  assert.match(workflow, /run: npm run verify:deployed/);
});

test("publish runs checks before staging an explicit path allowlist", () => {
  assert.equal(packageJson.scripts.publish, "node tools/publish.mjs");
  assert.match(publishScript, /run\("npm", \["run", "check"\]\)/);
  assert.doesNotMatch(publishScript, /git", \["add", "--all"\]/);
  assert.match(publishScript, /Refusing to publish with non-publish changes/);
  assert.match(publishScript, /isPublishPath/);
  assert.match(publishScript, /"source\/_posts"/);
  assert.match(publishScript, /"source\/_data\/site\.json"/);
  assert.match(publishScript, /"source\/site\.json"/);
  assert.match(publishScript, /"source\/images"/);
});

test("check script validates deployed-site smoke script without pipefail grep -q", () => {
  assert.match(packageJson.scripts.check, /bash -n tools\/verify-deployed-site\.sh/);
  assert.doesNotMatch(verifyScript, /\|\s*grep\s+-q\b/);
});

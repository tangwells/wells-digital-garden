import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const layout = readFileSync(
  join(root, "themes/wells-garden/layout/layout.ejs"),
  "utf8"
);
const siteScript = readFileSync(
  join(root, "themes/wells-garden/source/js/site.js"),
  "utf8"
);

test("shows the profile on home and article pages", () => {
  assert.match(layout, /if \(is_home\(\) \|\| page\.layout === "post"\)/);
});

test("keeps navigation groups collapsed by default and persists toggles", () => {
  assert.doesNotMatch(layout, /<details open>/);
  assert.match(layout, /data-nav-group=/);
  assert.match(siteScript, /sessionStorage/);
  assert.match(siteScript, /initNavigationState\(\)/);
});

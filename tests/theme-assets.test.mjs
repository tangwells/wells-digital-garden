import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const layout = readFileSync(join(root, "themes/wells-garden/layout/layout.ejs"), "utf8");
const helper = readFileSync(
  join(root, "themes/wells-garden/scripts/asset-version.js"),
  "utf8"
);

test("versions generated theme assets by content", () => {
  assert.match(helper, /register\("asset_version"/);
  assert.match(helper, /createHash\("sha256"\)/);
  assert.match(layout, /style\.css'\) %>\?v=<%= asset_version\('css\/style\.css'\) %>/);
  assert.match(layout, /site\.js'\) %>\?v=<%= asset_version\('js\/site\.js'\) %>/);
});

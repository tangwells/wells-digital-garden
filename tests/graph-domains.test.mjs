import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const siteScript = readFileSync(
  join(root, "themes/wells-garden/source/js/site.js"),
  "utf8"
);
const setMode = siteScript.slice(
  siteScript.indexOf("setMode(mode)"),
  siteScript.indexOf("function initGraph()")
);

test("adds domain aggregates to the global graph only", () => {
  assert.match(setMode, /data\.navigation\.domains/);
  assert.match(setMode, /kind: "domain"/);
  assert.match(setMode, /group\.posts/);
  assert.doesNotMatch(setMode, /data\.navigation\.projects/);
});

test("renders domain aggregates as circular nodes with hover-only labels", () => {
  assert.match(siteScript, /circle\.setAttribute\("class", "graph-domain-shape"\)/);
  assert.match(siteScript, /text\.setAttribute\("class", "graph-label"\)/);
  assert.doesNotMatch(siteScript, /graph-domain-label/);
});

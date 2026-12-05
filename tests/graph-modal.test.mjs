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
const layout = readFileSync(
  join(root, "themes/wells-garden/layout/layout.ejs"),
  "utf8"
);
const initGraph = siteScript.slice(
  siteScript.indexOf("function initGraph()"),
  siteScript.indexOf("async function main()")
);

test("binds the global graph modal without requiring a local graph", () => {
  assert.doesNotMatch(initGraph, /const svg = document\.querySelector\("#graph-svg"\);\s*if \(!svg\) return;/);
  assert.match(initGraph, /querySelectorAll\("\[data-open-global\]"\)/);
  assert.match(initGraph, /querySelector\("#graph-modal-svg"\)/);
  assert.match(initGraph, /open\("local"\)/);
  assert.match(initGraph, /open\("global"\)/);
});

test("keeps the global graph switch out of article pages", () => {
  assert.doesNotMatch(layout, /data-graph-mode=/);
  assert.match(layout, /data-open-global/);
});

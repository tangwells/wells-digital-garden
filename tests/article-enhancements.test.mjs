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

test("loads TeX rendering on article pages", () => {
  assert.match(layout, /window\.MathJax/);
  assert.match(layout, /tex-chtml\.js/);
});

test("centers footnote returns and highlights the source line", () => {
  assert.match(siteScript, /initFootnoteReturns\(\)/);
  assert.match(siteScript, /scrollIntoView\(\{\s*block: "center"/);
  assert.match(siteScript, /footnote-return-highlight/);
});

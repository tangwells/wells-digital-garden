import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTargetIndex,
  extractWikiLinks,
  headingSlug,
  normalizeTag,
  parseWikiTarget,
  transformMarkdown
} from "../tools/lib/site.mjs";

const records = [
  { id: "S26Q4_001", relativePath: "S26Q4_001.md", data: { aliases: ["过拟合", "Overfitting"] } },
  { id: "S26Q4_002", relativePath: "S26Q4_002.md", data: { aliases: ["正则化"] } }
];

test("normalizes Obsidian tags", () => {
  assert.equal(normalizeTag('"#Project/PMP考试"'), "Project/PMP考试");
});

test("parses piped wikilinks with headings", () => {
  assert.deepEqual(parseWikiTarget("S26Q4_001#缓解过拟合|模型缓解"), {
    target: "S26Q4_001",
    basename: "S26Q4_001",
    heading: "缓解过拟合",
    label: "模型缓解"
  });
});

test("resolves aliases in extracted links", () => {
  assert.equal(extractWikiLinks("[[过拟合|目标]]").length, 1);
  const index = buildTargetIndex(records);
  assert.equal(index.get("过拟合"), "S26Q4_001");
});

test("rewrites published links and drops unpublished targets to text", () => {
  const transformed = transformMarkdown({
    markdown: "# 标题\n\n[[S26Q4_001#缓解过拟合|模型缓解]]、[[S25Q1_099|未发布]]",
    sourceDir: "S26Q4_002.md",
    publishedIds: new Set(["S26Q4_001", "S26Q4_002"]),
    targetIndex: buildTargetIndex(records),
    siteRoot: "/wells-digital-garden/"
  });
  assert.match(
    transformed,
    new RegExp(`\\[模型缓解\\]\\(/wells-digital-garden/S26Q4_001/#${headingSlug("缓解过拟合")}\\)`)
  );
  assert.match(transformed, /未发布/);
  assert.doesNotMatch(transformed, /S25Q1_099/);
});

test("removes MarginNote entry blocks but retains footnote labels", () => {
  const transformed = transformMarkdown({
    markdown:
      "# 标题\n\n> **MarginNote 入口**：[原文](marginnote4app://note/ABC)\n\n正文[^1]\n\n[^1]: 原文索引，[MN 原子卡](marginnote4app://note/DEF)",
    sourceDir: "S26Q4_001.md",
    publishedIds: new Set(["S26Q4_001"]),
    targetIndex: new Map([["S26Q4_001", "S26Q4_001"]]),
    siteRoot: "/wells-digital-garden/"
  });
  assert.doesNotMatch(transformed, /MarginNote 入口/);
  assert.doesNotMatch(transformed, /marginnote4app/);
  assert.match(transformed, /原文索引，MN 原子卡/);
  assert.match(transformed, /<section class="footnotes"/);
  assert.match(transformed, /<sup class="footnote-ref"/);
});

test("demotes additional H1 headings for the table of contents", () => {
  const transformed = transformMarkdown({
    markdown: "# 页面标题\n\n正文\n\n# 第一节\n\n## 小节",
    sourceDir: "S25Q1_001.md",
    publishedIds: new Set(["S25Q1_001"]),
    targetIndex: new Map([["S25Q1_001", "S25Q1_001"]]),
    siteRoot: "/wells-digital-garden/"
  });
  assert.match(transformed, /^## 第一节/m);
  assert.match(transformed, /^## 小节/m);
});

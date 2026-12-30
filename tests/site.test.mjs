import test from "node:test";
import assert from "node:assert/strict";
import {
  buildTargetIndex,
  extractWikiLinks,
  headingSlug,
  isImageTarget,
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

test("renders SVG and raster wikilink embeds as markdown images without double-wrapping", () => {
  const calls = [];
  const prepareAttachment = ({ target, alt, sourceDir }) => {
    calls.push({ target, alt, sourceDir });
    if (target.includes("missing")) return null;
    const filename = target.split("/").pop();
    return `/wells-digital-garden/images/${filename}`;
  };

  const transformed = transformMarkdown({
    markdown: [
      "# 标题",
      "",
      "![[diagram_sample_v1.svg]]",
      "![[diagram.SVG]]",
      "![[foo.svg|架构图]]",
      "![[foo.svg|600]]",
      "![[assets/sub/flow.svg]]",
      "![[raster.png]]",
      "![[photo.JPG]]",
      "![[pic.jpeg]]",
      "![[card.webp]]",
      "![[anim.gif]]",
      "![[hero.avif]]",
      "![[missing.svg|缺失图]]",
      "![[missing.svg]]"
    ].join("\n"),
    sourceDir: "S26Q4_001.md",
    publishedIds: new Set(["S26Q4_001"]),
    targetIndex: new Map([["S26Q4_001", "S26Q4_001"]]),
    siteRoot: "/wells-digital-garden/",
    prepareAttachment
  });

  assert.match(
    transformed,
    /^!\[diagram_sample_v1\.svg\]\(\/wells-digital-garden\/images\/diagram_sample_v1\.svg\)$/m
  );
  assert.match(transformed, /^!\[diagram\.SVG\]\(\/wells-digital-garden\/images\/diagram\.SVG\)$/m);
  assert.match(transformed, /^!\[架构图\]\(\/wells-digital-garden\/images\/foo\.svg\)$/m);
  assert.match(transformed, /^!\[600\]\(\/wells-digital-garden\/images\/foo\.svg\)$/m);
  assert.match(transformed, /^!\[flow\.svg\]\(\/wells-digital-garden\/images\/flow\.svg\)$/m);
  assert.match(transformed, /^!\[raster\.png\]\(\/wells-digital-garden\/images\/raster\.png\)$/m);
  assert.match(transformed, /^!\[photo\.JPG\]\(\/wells-digital-garden\/images\/photo\.JPG\)$/m);
  assert.match(transformed, /^!\[pic\.jpeg\]\(\/wells-digital-garden\/images\/pic\.jpeg\)$/m);
  assert.match(transformed, /^!\[card\.webp\]\(\/wells-digital-garden\/images\/card\.webp\)$/m);
  assert.match(transformed, /^!\[anim\.gif\]\(\/wells-digital-garden\/images\/anim\.gif\)$/m);
  assert.match(transformed, /^!\[hero\.avif\]\(\/wells-digital-garden\/images\/hero\.avif\)$/m);
  assert.match(transformed, /^缺失图$/m);
  assert.match(transformed, /^missing\.svg$/m);
  assert.equal(calls.length, 13);
  assert.equal(calls[4].target, "assets/sub/flow.svg");
});

test("leaves non-image embeds, plain wikilinks, remote urls, and existing markdown links intact", () => {
  const calls = [];
  const prepareAttachment = ({ target }) => {
    calls.push(target);
    return `/wells-digital-garden/images/${target.split("/").pop()}`;
  };

  const transformed = transformMarkdown({
    markdown: [
      "# 标题",
      "",
      "![[note.md]]",
      "[[foo.svg]]",
      "![alt](existing.svg)",
      "![remote](https://example.com/chart.svg)",
      "[说明](other.md)"
    ].join("\n"),
    sourceDir: "S26Q4_001.md",
    publishedIds: new Set(["S26Q4_001"]),
    targetIndex: new Map([["S26Q4_001", "S26Q4_001"]]),
    siteRoot: "/wells-digital-garden/",
    prepareAttachment
  });

  assert.match(transformed, /^note$/m);
  assert.match(transformed, /^foo\.svg$/m);
  assert.match(transformed, /^!\[alt\]\(\/wells-digital-garden\/images\/existing\.svg\)$/m);
  assert.match(transformed, /^!\[remote\]\(https:\/\/example\.com\/chart\.svg\)$/m);
  assert.match(transformed, /^\[说明\]\(other\.md\)$/m);
  assert.deepEqual(calls, ["existing.svg"]);
});

test("isolates stage-1 pre-wrapped embeds and falls back to alt on blank prepareAttachment output", () => {
  const calls = [];
  const prepareAttachment = ({ target }) => {
    calls.push(target);
    if (target === "wrapped.svg") return "![custom](/wells-digital-garden/images/wrapped.svg)";
    if (target === "empty.svg") return "";
    if (target === "spaces.svg") return "   ";
    return `/wells-digital-garden/images/${target}`;
  };

  const transformed = transformMarkdown({
    markdown: [
      "# 标题",
      "",
      "![[wrapped.svg|自定义]]",
      "![[empty.svg|空图]]",
      "![[spaces.svg|空白图]]",
      "![[plain.svg|普通图]]"
    ].join("\n"),
    sourceDir: "S26Q4_001.md",
    publishedIds: new Set(["S26Q4_001"]),
    targetIndex: new Map([["S26Q4_001", "S26Q4_001"]]),
    siteRoot: "/wells-digital-garden/",
    prepareAttachment
  });

  assert.match(transformed, /^!\[custom\]\(\/wells-digital-garden\/images\/wrapped\.svg\)$/m);
  assert.match(transformed, /^空图$/m);
  assert.match(transformed, /^空白图$/m);
  assert.match(transformed, /^!\[普通图\]\(\/wells-digital-garden\/images\/plain\.svg\)$/m);
  assert.deepEqual(calls, ["wrapped.svg", "empty.svg", "spaces.svg", "plain.svg"]);
});

test("preserves markdown link semantics and guards angle-bracketed remote or non-image targets", () => {
  const calls = [];
  const prepareAttachment = ({ target }) => {
    calls.push(target);
    if (target === "wrapped-link.svg") {
      return "![ignored](/wells-digital-garden/images/wrapped-link.svg)";
    }
    if (target === "empty-link.svg") return "   ";
    if (target === "empty-image.svg") return "";
    return `/wells-digital-garden/images/${target.split("/").pop()}`;
  };

  const transformed = transformMarkdown({
    markdown: [
      "# 标题",
      "",
      "[下载原图](foo.svg)",
      "[预包装链接](wrapped-link.svg)",
      "[空白回退链接](empty-link.svg)",
      "![空回退图片](empty-image.svg)",
      "![note](other.md)",
      "![alt](<https://example.com/a.svg>)"
    ].join("\n"),
    sourceDir: "S26Q4_001.md",
    publishedIds: new Set(["S26Q4_001"]),
    targetIndex: new Map([["S26Q4_001", "S26Q4_001"]]),
    siteRoot: "/wells-digital-garden/",
    prepareAttachment
  });

  assert.match(transformed, /^\[下载原图\]\(\/wells-digital-garden\/images\/foo\.svg\)$/m);
  assert.match(transformed, /^\[预包装链接\]\(\/wells-digital-garden\/images\/wrapped-link\.svg\)$/m);
  assert.match(transformed, /^\[空白回退链接\]\(empty-link\.svg\)$/m);
  assert.match(transformed, /^!\[空回退图片\]\(empty-image\.svg\)$/m);
  assert.match(transformed, /^!\[note\]\(other\.md\)$/m);
  assert.match(transformed, /^!\[alt\]\(<https:\/\/example\.com\/a\.svg>\)$/m);
  assert.deepEqual(calls, ["foo.svg", "wrapped-link.svg", "empty-link.svg", "empty-image.svg"]);
});

test("isImageTarget handles angle brackets, queries, hashes, whitespace, casing, and empty values", () => {
  assert.equal(isImageTarget("<foo.svg>"), true);
  assert.equal(isImageTarget("<foo.svg#top>"), true);
  assert.equal(isImageTarget("foo.svg?v=1#top"), true);
  assert.equal(isImageTarget("foo.svg ?v=1"), true);
  assert.equal(isImageTarget("FOO.SVG"), true);
  assert.equal(isImageTarget("note.md"), false);
  assert.equal(isImageTarget(""), false);
  assert.equal(isImageTarget(null), false);
  assert.equal(isImageTarget(undefined), false);
});

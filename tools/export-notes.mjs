import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import yaml from "js-yaml";
import {
  buildTargetIndex,
  createSitePayload,
  dateValue,
  displayTitle,
  excerpt,
  extractWikiLinks,
  isPublished,
  normalizeTags,
  plainText,
  publicTags,
  readRecords,
  transformMarkdown
} from "./lib/site.mjs";

const projectRoot = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const config = JSON.parse(fs.readFileSync(path.join(projectRoot, "blog.config.json"), "utf8"));
const includeAll = process.argv.includes("--all");
const postsDir = path.join(projectRoot, "source", "_posts");
const dataDir = path.join(projectRoot, "source", "_data");
const imagesDir = path.join(projectRoot, "source", "images");
const allRecords = readRecords(config.vaultRoot, config.sourceDir);
const selected = allRecords.filter((record) => isPublished(record.data, includeAll));
const targetIndex = buildTargetIndex(allRecords);
const selectedIds = new Set(selected.map((record) => record.id));
const siteRoot = config.siteRoot || "/";
const attachmentNames = new Map();

fs.mkdirSync(postsDir, { recursive: true });
fs.mkdirSync(dataDir, { recursive: true });
fs.mkdirSync(imagesDir, { recursive: true });
for (const target of [postsDir, dataDir, imagesDir]) {
  for (const entry of fs.readdirSync(target)) {
    if (entry === ".gitkeep") continue;
    fs.rmSync(path.join(target, entry), { recursive: true, force: true });
  }
}

function findVaultFile(rawTarget, sourceDir) {
  const cleaned = decodeURIComponent(String(rawTarget).replace(/^<|>$/g, "").split(/[?#]/)[0]);
  if (!cleaned || /^[a-z]+:/i.test(cleaned)) return null;
  const candidates = [
    path.resolve(config.vaultRoot, cleaned),
    path.resolve(path.dirname(sourceDir), cleaned),
    path.resolve(config.vaultRoot, config.sourceDir, cleaned),
    path.resolve(config.vaultRoot, "01_附件", "image", cleaned),
    path.resolve(config.vaultRoot, "01_附件", cleaned),
    path.resolve(config.vaultRoot, "99_attachments", cleaned),
    path.resolve(config.vaultRoot, "attachments", cleaned)
  ];
  for (const candidate of candidates) {
    if (!candidate.startsWith(config.vaultRoot)) continue;
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return candidate;
  }
  return null;
}

function copyAttachment({ target, alt, sourceDir }) {
  const source = findVaultFile(target, sourceDir);
  if (!source) return null;
  const base = path.basename(source);
  const existing = attachmentNames.get(base);
  let outputName = base;
  if (existing && existing !== source) {
    const ext = path.extname(base);
    outputName = `${path.basename(base, ext)}-${attachmentNames.size + 1}${ext}`;
  }
  attachmentNames.set(outputName, source);
  fs.copyFileSync(source, path.join(imagesDir, outputName));
  return `${String(siteRoot).replace(/\/$/, "")}/images/${encodeURIComponent(outputName)}`;
}

const posts = [];
for (const record of selected) {
  const title = displayTitle(record.data, record.body, record.id);
  const originalLinks = extractWikiLinks(record.body);
  const outgoingIds = [
    ...new Set(
      originalLinks
        .map((link) =>
          targetIndex.get(link.target.toLocaleLowerCase("zh-CN")) ||
          targetIndex.get(link.basename.toLocaleLowerCase("zh-CN"))
        )
        .filter(Boolean)
    )
  ];
  const content = transformMarkdown({
    markdown: record.body,
    sourceDir: record.absolutePath,
    publishedIds: selectedIds,
    targetIndex,
    siteRoot,
    prepareAttachment: copyAttachment
  });
  const date = dateValue(
    record.data["创建"] || record.data["开始时间"],
    record.stats.birthtime.toISOString().slice(0, 10)
  );
  const updated = dateValue(
    record.data["更新"] || record.data["结束时间"],
    record.stats.mtime.toISOString().slice(0, 10)
  );
  const tags = normalizeTags(record.data.tags);
  const displayTags = publicTags(tags, record.data);
  posts.push({
    id: record.id,
    title,
    date,
    updated,
    tags: displayTags,
    url: `${String(siteRoot).replace(/\/$/, "")}/${record.id}/`,
    excerpt: excerpt(content),
    searchText: plainText(`${title}\n${content}`),
    outgoingIds,
    content
  });
}

posts.sort((a, b) => String(b.date).localeCompare(String(a.date)) || a.id.localeCompare(b.id, "zh-CN"));

for (const post of posts) {
  const frontMatter = yaml.dump(
    {
      title: post.title,
      date: post.date,
      updated: post.updated,
      permalink: `${post.id}/`,
      source_id: post.id,
      tags: post.tags,
      description: post.excerpt
    },
    { noRefs: true, lineWidth: -1, quotingType: '"' }
  );
  const output = `---\n${frontMatter}---\n\n${post.content}\n`;
  fs.writeFileSync(path.join(postsDir, `${post.id}.md`), output);
}

const payload = createSitePayload({ records: allRecords, posts, includeAll });
fs.writeFileSync(path.join(dataDir, "site.json"), `${JSON.stringify(payload, null, 2)}\n`);
fs.writeFileSync(path.join(projectRoot, "source", "site.json"), `${JSON.stringify(payload, null, 2)}\n`);

const unpublished = allRecords.length - selected.length;
console.log(
  `Exported ${posts.length} Wells' digital garden notes${includeAll ? " (preview all)" : ""}; ` +
    `${unpublished} unpublished note${unpublished === 1 ? "" : "s"} skipped.`
);

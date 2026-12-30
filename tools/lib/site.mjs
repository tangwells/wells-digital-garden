import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";

const PUBLISH_KEY = "publish";
const STATUS_TAGS = new Set(["doing", "done", "cancel", "canceled", "cancelled"]);
const NAV_PREFIXES = ["Area/", "Project/"];
const IMAGE_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".gif", ".avif", ".svg"]);

export function isImageTarget(target) {
  const cleaned = String(target ?? "")
    .trim()
    .replace(/^<|>$/g, "")
    .split(/[?#]/)[0]
    .trim();
  return IMAGE_EXTENSIONS.has(path.extname(cleaned).toLowerCase());
}

function formatMarkdownImage(alt, destination) {
  const trimmed = String(destination ?? "").trim();
  if (!trimmed) return "";
  if (/^!\[[^\]]*\]\([^)]+\)$/.test(trimmed)) return trimmed;
  return `![${alt}](${trimmed})`;
}

function extractMarkdownImageUrl(value) {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return "";
  const match = trimmed.match(/^!\[[^\]]*\]\(([^)]+)\)$/);
  return match ? match[1].trim() : trimmed;
}

export function normalizeTag(tag) {
  return String(tag ?? "")
    .trim()
    .replace(/^['"]|['"]$/g, "")
    .replace(/^#+/, "");
}

export function normalizeTags(tags) {
  const values = Array.isArray(tags) ? tags : tags ? [tags] : [];
  return [...new Set(values.map(normalizeTag).filter(Boolean))];
}

export function isPublished(data, includeAll = false) {
  if (includeAll) return true;
  return data?.[PUBLISH_KEY] === true || String(data?.[PUBLISH_KEY]).toLowerCase() === "true";
}

export function displayTitle(data, body, id) {
  const heading = firstHeading(body);
  if (heading) return stripInlineMarkdown(heading);
  const aliases = Array.isArray(data.aliases) ? data.aliases : data.aliases ? [data.aliases] : [];
  return aliases.map(String).find(Boolean) || id;
}

export function firstHeading(markdown) {
  let fenced = false;
  for (const line of String(markdown).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (fenced) continue;
    const match = line.match(/^\s*#\s+(.+?)\s*#*\s*$/);
    if (match) return match[1].trim();
  }
  return "";
}

function removeFirstHeading(markdown) {
  let fenced = false;
  let removed = false;
  const output = [];
  for (const line of String(markdown).split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (!removed && !fenced && /^\s*#\s+.+?\s*#*\s*$/.test(line)) {
      removed = true;
      continue;
    }
    output.push(line);
  }
  return output.join("\n").replace(/^\s*\n/, "");
}

function demoteRemainingH1(markdown) {
  let fenced = false;
  return String(markdown)
    .split(/\r?\n/)
    .map((line) => {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
      if (!fenced && /^\s*#\s+/.test(line)) return line.replace(/^\s*#\s+/, "## ");
      return line;
    })
    .join("\n");
}

export function headingSlug(text) {
  return stripInlineMarkdown(text)
    .toLocaleLowerCase("zh-CN")
    .trim()
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-");
}

function stripInlineMarkdown(text) {
  return String(text)
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(
      /\[\[([^\]|#]+)(?:#[^\]|]+)?(?:\|([^\]]+))?\]\]/g,
      (full, target, label) => label || target
    )
    .replace(/(\*\*|__|~~|`)/g, "")
    .replace(/<[^>]+>/g, "")
    .trim();
}

export function plainText(markdown) {
  return stripInlineMarkdown(
    String(markdown)
      .replace(/^---[\s\S]*?---\s*/, "")
      .replace(/<sup\s+class="footnote-ref"[\s\S]*?<\/sup>/gi, "")
      .replace(/^```.*$/gm, "")
      .replace(/^#{1,6}\s+/gm, "")
      .replace(/\[[ xX]\]\s*/g, "")
      .replace(/[⏳✅]\s*/g, "")
      .replace(/#(?:Area|Project)\/[^\s，。；、）)]+/g, "")
      .replace(/#(?:doing|done|cancel)\b/gi, "")
      .replace(/\^[\p{Letter}\p{Number}_-]+/gu, "")
      .replace(/^\s*[-*>+]\s+/gm, "")
      .replace(/^\s*\d+[.)]\s+/gm, "")
      .replace(/\[\^[^\]]+\]:?/g, "")
      .replace(/%%[\s\S]*?%%/g, "")
  )
    .replace(/\s+/g, " ")
    .trim();
}

export function excerpt(markdown, length = 180) {
  const text = plainText(markdown);
  return text.length > length ? `${text.slice(0, length).trim()}…` : text;
}

export function parseWikiTarget(value) {
  const raw = String(value ?? "").trim();
  const [targetPart, ...aliasParts] = raw.split("|");
  const [targetWithPath, ...headingParts] = targetPart.split("#");
  const target = targetWithPath.trim().replace(/\\/g, "/");
  return {
    target,
    basename: path.basename(target).replace(/\.md$/i, ""),
    heading: headingParts.join("#").trim(),
    label: aliasParts.join("|").trim()
  };
}

export function extractWikiLinks(markdown) {
  const links = [];
  const pattern = /(?<!!)\[\[([^\]]+)\]\]/g;
  for (const match of String(markdown).matchAll(pattern)) {
    links.push(parseWikiTarget(match[1]));
  }
  return links;
}

export function buildTargetIndex(records) {
  const index = new Map();
  const add = (key, id) => {
    const normalized = String(key ?? "").trim().toLocaleLowerCase("zh-CN");
    if (normalized && !index.has(normalized)) index.set(normalized, id);
  };
  for (const record of records) {
    add(record.id, record.id);
    add(path.basename(record.relativePath, ".md"), record.id);
    const aliases = Array.isArray(record.data.aliases)
      ? record.data.aliases
      : record.data.aliases
        ? [record.data.aliases]
        : [];
    for (const alias of aliases) add(alias, record.id);
  }
  return index;
}

function resolveWikiId(parsed, targetIndex) {
  return (
    targetIndex.get(parsed.target.toLocaleLowerCase("zh-CN")) ||
    targetIndex.get(parsed.basename.toLocaleLowerCase("zh-CN")) ||
    null
  );
}

export function transformMarkdown({
  markdown,
  sourceDir,
  publishedIds,
  targetIndex,
  siteRoot = "/",
  prepareAttachment
}) {
  let output = removeFirstHeading(String(markdown));
  output = output.replace(/^>\s*\*\*MarginNote\s*入口\*\*.*(?:\r?\n)?/gim, "");
  output = output.replace(/\[([^\]]+)\]\(marginnote4app:\/\/[^)]+\)/gi, "$1");
  output = output.replace(/marginnote4app:\/\/[^\s)>\]]+/gi, "");
  output = output.replace(/%%[\s\S]*?%%/g, "");

  const protectedEmbeds = new Map();
  let embedIndex = 0;
  const makePlaceholder = () => {
    let token = `\u0000GARDEN_EMBED_${embedIndex++}\u0000`;
    while (output.includes(token) || protectedEmbeds.has(token)) {
      token = `\u0000GARDEN_EMBED_${embedIndex++}\u0000`;
    }
    return token;
  };

  output = output.replace(/!\[\[([^\]]+)\]\]/g, (full, value) => {
    const parsed = parseWikiTarget(value);
    const alt = parsed.label || parsed.basename;
    if (!isImageTarget(parsed.target)) return alt;
    const result = prepareAttachment?.({
      target: parsed.target,
      alt,
      sourceDir
    });
    const markdownImage = formatMarkdownImage(alt, result);
    if (!markdownImage) return alt;
    const placeholder = makePlaceholder();
    protectedEmbeds.set(placeholder, markdownImage);
    return placeholder;
  });

  output = output.replace(/(?<!!)\[\[([^\]]+)\]\]/g, (full, value) => {
    const parsed = parseWikiTarget(value);
    const id = resolveWikiId(parsed, targetIndex);
    const label = parsed.label || parsed.heading || parsed.basename || parsed.target;
    if (!id || !publishedIds.has(id)) return label;
    const anchor = parsed.heading ? `#${headingSlug(parsed.heading)}` : "";
    return `[${label}](${localUrl(siteRoot, `${id}/`)}${anchor})`;
  });

  output = output.replace(/(!?)\[([^\]]*)\]\(([^)]+)\)/g, (full, bang, label, destination) => {
    const unwrappedDest = String(destination ?? "")
      .trim()
      .replace(/^<|>$/g, "")
      .trim();
    if (/^(?:https?:|mailto:|data:|#)/i.test(unwrappedDest)) return full;
    if (/^marginnote4app:\/\//i.test(unwrappedDest)) return label;
    if (!isImageTarget(unwrappedDest)) return full;
    const result = prepareAttachment?.({
      target: unwrappedDest,
      alt: label,
      sourceDir
    });
    if (bang) {
      const markdownImage = formatMarkdownImage(label, result);
      return markdownImage || full;
    }
    const resolvedUrl = extractMarkdownImageUrl(result);
    return resolvedUrl ? `[${label}](${resolvedUrl})` : full;
  });

  for (const [placeholder, value] of protectedEmbeds) {
    output = output.replace(placeholder, () => value);
  }

  const footnoteDefinitions = new Map();
  const footnoteOrder = [];
  output = output.replace(/^\[\^([^\]]+)\]:\s*(.+?)\s*$/gm, (full, id, definition) => {
    if (!footnoteDefinitions.has(id)) footnoteOrder.push(id);
    footnoteDefinitions.set(id, definition);
    return "";
  });
  const usedFootnoteRefs = new Set();
  output = output.replace(/\[\^([^\]]+)\]/g, (full, id) => {
    if (!footnoteDefinitions.has(id)) return full;
    const safeId = footnoteAnchorId(id);
    const refId = usedFootnoteRefs.has(safeId) ? `${safeId}-${usedFootnoteRefs.size + 1}` : safeId;
    usedFootnoteRefs.add(safeId);
    return `<sup class="footnote-ref" id="fnref-${refId}"><a href="#fn-${safeId}">${escapeHtml(id)}</a></sup>`;
  });
  if (footnoteOrder.length) {
    const items = footnoteOrder
      .map((id) => {
        const safeId = footnoteAnchorId(id);
        return `<li id="fn-${safeId}"><p>${renderFootnoteDefinition(
          footnoteDefinitions.get(id)
        )} <a class="footnote-backref" href="#fnref-${safeId}" aria-label="返回正文">↩</a></p></li>`;
      })
      .join("");
    output = `${output.trim()}\n\n<section class="footnotes" aria-label="脚注"><ol>${items}</ol></section>`;
  }

  return demoteRemainingH1(output).trim();
}

function footnoteAnchorId(value) {
  return String(value).replace(/[^\p{Letter}\p{Number}_-]/gu, "-");
}

function renderFootnoteDefinition(value) {
  return escapeHtml(value)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(
      /\[([^\]]+)\]\(([^)]+)\)/g,
      '<a href="$2" rel="noreferrer">$1</a>'
    );
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function localUrl(root, relative) {
  const cleanRoot = `/${String(root).replace(/^\/+|\/+$/g, "")}/`.replace(/^\/\/$/, "/");
  return `${cleanRoot}${String(relative).replace(/^\/+/, "")}`;
}

export function buildNavigation(posts) {
  const groups = new Map(NAV_PREFIXES.map((prefix) => [prefix, new Map()]));
  for (const post of posts) {
    for (const tag of post.tags) {
      for (const [prefix, items] of groups) {
        if (!tag.startsWith(prefix)) continue;
        if (!items.has(tag)) items.set(tag, []);
        items.get(tag).push({ id: post.id, title: post.title, url: post.url });
      }
    }
  }
  return {
    domains: [...groups.get("Area/").entries()]
      .sort(([a], [b]) => a.localeCompare(b, "zh-CN"))
      .map(([tag, posts]) => ({
        name: tag.slice("Area/".length),
        tag,
        posts: posts.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"))
      })),
    projects: [...groups.get("Project/").entries()]
      .sort(([a], [b]) => a.localeCompare(b, "zh-CN"))
      .map(([tag, posts]) => ({
        name: tag.slice("Project/".length),
        tag,
        posts: posts.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"))
      }))
  };
}

export function buildRelationshipData(posts) {
  const ids = new Set(posts.map((post) => post.id));
  const edgeKeys = new Set();
  const edges = [];
  const backlinks = Object.fromEntries(posts.map((post) => [post.id, []]));
  for (const post of posts) {
    for (const targetId of post.outgoingIds || []) {
      if (!ids.has(targetId) || targetId === post.id) continue;
      const key = `${post.id}->${targetId}`;
      if (edgeKeys.has(key)) continue;
      edgeKeys.add(key);
      edges.push({ source: post.id, target: targetId });
      backlinks[targetId].push({ id: post.id, title: post.title, url: post.url });
    }
  }
  for (const values of Object.values(backlinks)) {
    values.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"));
  }
  return { edges, backlinks };
}

export function dateValue(value, fallback) {
  if (!value) return fallback;
  if (value instanceof Date && !Number.isNaN(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value).trim();
  if (!text) return fallback;
  const normalized = text.replace(/^(\d{4})[./](\d{1,2})[./](\d{1,2})$/, "$1-$2-$3");
  return normalized;
}

export function publicTags(tags, data = {}) {
  const all = normalizeTags(tags);
  const filtered = all.filter(
    (tag) =>
      !STATUS_TAGS.has(tag.toLocaleLowerCase("en-US")) &&
      (tag.startsWith("Area/") || tag.startsWith("Project/"))
  );
  if (filtered.length) return filtered;
  const aliases = Array.isArray(data.aliases) ? data.aliases : data.aliases ? [data.aliases] : [];
  return aliases.length ? [] : [];
}

export function readRecords(vaultRoot, sourceDir) {
  const root = path.join(vaultRoot, sourceDir);
  if (!fs.existsSync(root)) throw new Error(`Note directory not found: ${root}`);
  return fs
    .readdirSync(root, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith(".md"))
    .map((entry) => {
      const absolutePath = path.join(root, entry.name);
      const raw = fs.readFileSync(absolutePath, "utf8");
      const parsed = matter(raw);
      const stats = fs.statSync(absolutePath);
      return {
        id: path.basename(entry.name, ".md"),
        relativePath: entry.name,
        absolutePath,
        raw,
        data: parsed.data,
        body: parsed.content,
        stats
      };
    })
    .sort((a, b) => a.id.localeCompare(b.id, "zh-CN"));
}

export function createSitePayload({ posts, includeAll }) {
  const { edges, backlinks } = buildRelationshipData(posts);
  return {
    includeAll,
    navigation: buildNavigation(posts),
    posts: posts.map((post) => ({
      id: post.id,
      title: post.title,
      url: post.url,
      date: post.date,
      updated: post.updated,
      excerpt: post.excerpt,
      tags: post.tags,
      text: post.searchText
    })),
    edges,
    backlinks
  };
}

export { PUBLISH_KEY };

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const dataFile = join(root, "source/_data/site.json");
const publicDataFile = join(root, "source/site.json");

test("keeps both generated site data files identical", () => {
  assert.equal(readFileSync(dataFile, "utf8"), readFileSync(publicDataFile, "utf8"));
});

test("keeps generated graph data deterministic and internally valid", () => {
  const payload = JSON.parse(readFileSync(dataFile, "utf8"));
  assert.equal("generatedAt" in payload, false);
  const postIds = new Set(payload.posts.map((post) => post.id));
  for (const edge of payload.edges) {
    assert.ok(postIds.has(edge.source), `unknown edge source: ${edge.source}`);
    assert.ok(postIds.has(edge.target), `unknown edge target: ${edge.target}`);
  }
  assert.ok(payload.posts.length > 0, "expected at least one exported post");
  assert.ok(payload.navigation.domains.length > 0, "expected at least one domain group");

  const expectedByTag = new Map();
  for (const post of payload.posts) {
    for (const tag of post.tags || []) {
      if (!tag.startsWith("Area/")) continue;
      if (!expectedByTag.has(tag)) expectedByTag.set(tag, []);
      expectedByTag.get(tag).push({ id: post.id, title: post.title, url: post.url });
    }
  }
  const expectedDomains = [...expectedByTag.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "zh-CN"))
    .map(([tag, posts]) => ({
      name: tag.slice("Area/".length),
      tag,
      posts: posts.sort((a, b) => a.title.localeCompare(b.title, "zh-CN"))
    }));

  assert.deepEqual(payload.navigation.domains, expectedDomains);
});

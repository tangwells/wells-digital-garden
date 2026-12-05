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
  assert.deepEqual(
    payload.navigation.domains.map((domain) => [domain.name, domain.posts.length]),
    [
      ["工作研究", 4],
      ["人工智能", 7],
      ["设施规划", 3],
      ["生产系统与仿真", 1],
      ["知识管理", 2]
    ]
  );
});

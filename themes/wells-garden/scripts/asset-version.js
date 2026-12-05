"use strict";

const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

const versions = new Map();

hexo.extend.helper.register("asset_version", (relativePath) => {
  if (!versions.has(relativePath)) {
    const content = fs.readFileSync(path.join(hexo.theme_dir, "source", relativePath));
    const hash = crypto.createHash("sha256").update(content).digest("hex").slice(0, 12);
    versions.set(relativePath, hash);
  }
  return versions.get(relativePath);
});

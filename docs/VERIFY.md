# 洁净环境验收规程（VERIFY.md）

本规程用于在不触碰公网发布通道的前提下，在洁净工作区验证 `wells-digital-garden` 的只读构建、单测与静态产物完整性。

> **禁令**：本规程严禁执行 `npm run publish`、`hexo deploy` 或任何远端推送/部署命令。

## 1. 洁净安装与基础验收

要求：Node.js `>= 20`。

```bash
npm ci
bash tools/scripts/check.sh
```

`tools/scripts/check.sh` 会自动定位仓库根目录（支持任意目录调用），置于 `tools/scripts/` 以避开 Hexo 将根目录 `scripts/` 视为 JS 插件目录自动加载。脚本依次执行：
1. `npm run check`（`site.js` 语法检查、`tools/verify-deployed-site.sh` 语法检查、Node 单测、`hexo clean && hexo generate`）；
2. `TZ=UTC npm test` 与 `TZ=America/New_York npm test` 跨时区单测；
3. 核验 `public/index.html`、`public/site.json`、`public/css/style.css`、`public/js/site.js` 均非空生成。

## 2. 产物完整性与脱敏核查

在 `bash tools/scripts/check.sh` 通过后执行只读检查（确认不残留本机绝对路径或本地 URI，且不污染已跟踪文件）：

```bash
git status --porcelain
test -s public/index.html && test -s public/site.json
grep -rnE '/Users/|/home/[a-zA-Z0-9._-]+/|marginnote[0-9]*app://' public/ && exit 1 || echo "no leaked local paths"
```

如需验证浏览器渲染（可选，需提前安装 Chromium）：

```bash
npx playwright install chromium
npm run test:browser
```

## 3. 负向必败验证路径

在临时副本或本地暂改后**立即恢复**，确认 `tools/scripts/check.sh` 能可靠阻断失败：

```bash
cp tests/site.test.mjs tests/site.test.mjs.bak
printf '\nimport assert from "node:assert/strict";\nimport test from "node:test";\ntest("negative smoke", () => { assert.fail("expected failure"); });\n' >> tests/site.test.mjs
if bash tools/scripts/check.sh; then
  mv tests/site.test.mjs.bak tests/site.test.mjs
  echo "ERROR: expected non-zero exit" >&2
  exit 1
else
  echo "OK: check.sh exited non-zero as expected"
fi
mv tests/site.test.mjs.bak tests/site.test.mjs
git status --porcelain
```

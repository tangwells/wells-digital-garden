# Wells' digital garden

这是 Obsidian `05_Study/` 笔记的公开 Hexo 视图。仓库不复制整个库，只保存通过发布门槛导出的内容。

## 发布规则

- 只有 frontmatter 中 `publish: true` 的笔记会被导出。
- 标题取正文第一个一级标题；没有一级标题时使用别名或笔记编号。
- 日期取 `创建`（兼容 `开始时间`），更新时间取 `更新`（兼容 `结束时间`）。
- 已发布笔记间的 Obsidian 双链转换成站内链接；指向未发布笔记的双链只保留文字。
- MarginNote 本地 URI 被移除，脚注中的来源描述保留。
- 左栏导航只使用 `Area/…` 与 `Project/…` 标签。
- 站点自动生成搜索索引、反向链接、当前笔记图谱与全站图谱。

## 本地使用

```bash
npm install
npm run dev
```

生成构建：

```bash
npm run build
npm run check
```

浏览器冒烟测试：

```bash
npx playwright install chromium
npm run test:browser
```

验证已部署站点：

```bash
PAGE_URL="https://tangwells.github.io/wells-digital-garden/" npm run verify:deployed
```

不修改笔记、把全部笔记临时视为已发布的预览：

```bash
npm run build:preview
```

发布并推送：

```bash
npm run publish
```

`publish` 会重新扫描 `05_Study/`、运行检查、提交生成结果并推送到 GitHub。它只暂存 `source/_posts`、两份站点数据和附件；工作区存在其他未提交改动时会拒绝发布。GitHub Actions 随后执行浏览器冒烟测试、部署 GitHub Pages，并验证线上页面。

# wells-digital-garden Agent 入口

> **强制继承**：本仓属于 `~/Developer/` 硬资产，开工前必读 `~/Developer/AGENTS.md`；盲审基线见 `REVIEW.md`，验收规程见 `docs/VERIFY.md`。

- **仓库类型**：常驻基础设施/工具仓（个人知识库 `05_Study/` 的公开 Hexo 视图）
- **知识库锚点**：`area_id: A01`
- **术语库目标**：`glossary_target: A01`
- **运行时与环境**：Node `>=20`，安装命令 `npm install`
- **验收命令**：`bash tools/scripts/check.sh`（浏览器冒烟：`npm run test:browser`）
- **本仓专属红线**：仅导出 frontmatter 含 `publish: true` 的笔记；`source/_posts` 仅经 `garden_content_publish` 加密桥接写入；严禁提交个人知识库全文、未发布笔记正文、MarginNote 本地 URI 或本机绝对路径。

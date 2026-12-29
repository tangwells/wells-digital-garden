# REVIEW.md — wells-digital-garden 盲审基线

> 本仓为 Obsidian 公开数字花园（Hexo 静态站）与双体系加密桥接终点，仅供 `工程质检官` 以主干只读基线执行盲审。

## 1. 最致命故障（Blocking，必阻断）

未脱敏个人隐私/内网信息或未获 `knowledge-qa` 签章的内容泄露至公网仓库，或绕过 `garden_content_publish` 路径白名单混入非白名单代码/符号链接，**一律判 Blocking 必阻断**。

## 2. 高发雷区 Checklist

- **发布通道与工程代码隔离**：近 15 笔提交以 `publish: sync` 内容同步为主（`tools/publish.mjs` 仅放行 `source/_posts/`、`source/images/`、`source/_data/site.json`、`source/site.json`）；检查内容发布提交是否夹带脚本、主题、配置改动或符号链接，且未触碰 `main` 裸推。
- **公网脱敏与发布门槛**：确认仅导出 frontmatter 含 `publish: true` 的笔记，MarginNote 本地 URI 已剥离、未发布双链仅留纯文本，严禁新增任何本机绝对路径（宿主用户目录路径）、隐私数据或真实凭据。
- **双份站点数据与静态资源一致性**：`source/_data/site.json` 与 `source/site.json` 必须成对同步更新；附件拷贝不得越界出库（`tools/export-notes.mjs` `findVaultFile`），静态资源与主题 JS 不混入未审查产物。
- **跨时区日期渲染**：`_config.yml` 配置 `timezone: Asia/Shanghai`，而 `tools/export-notes.mjs` 与 `tools/publish.mjs` 使用 `toISOString()` UTC 日期；检查 `创建`/`更新` 回退与日期比较在 UTC 与负时区下是否退日。

## 3. 证据与同类联查

- 每条行为缺陷必须附精确 `file:line` 证据与触发条件；禁止无证据推断。
- 若属同类模式问题（如路径白名单绕过、URI/绝对路径残留、时区截断、双份 JSON 失同步），必须指出全仓同模式文件一并排查。

## 4. 跳过项与 Nit 上限

- **跳过 L0 已检项**：跳过 `package-lock.json`、构建产物（`public/`、`db.json`、`test-results/`），以及 L0（`npm run check`、`check-secrets-and-paths`、`eng_test_audit` 与后续 `scripts/check.sh`）已自动校验的机械项。
- **Nit 封顶**：纯风格、措辞与命名建议归为 Nit，单次盲审最多报告 **5 条**，且不阻塞放行。

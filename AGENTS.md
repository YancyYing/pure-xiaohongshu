# AGENTS.md

本文件适用于在 Pure Xiaohongshu 仓库中工作的 Codex、Claude Code、Workbuddy 及其他自动化协作 Agent。

## 开始前必读

每次任务开始前：

1. 读取本文件。
2. 读取 <code>docs/context/README.md</code>。
3. 读取以下三本 ledger 顶部的 <code>## 顶部摘要</code>：
   - <code>docs/context/PRODUCT_LEDGER.md</code>
   - <code>docs/context/AGENT_LEDGER.md</code>
   - <code>docs/context/HUMAN_DECISION_LEDGER.md</code>
4. 默认只读顶部摘要；当任务边界、历史来源、决策状态、术语解释或 ledger 之间关系不清楚时，再阅读全文。

## 产品硬边界

- 项目名称：中文“纯净书：干净的小红书”，英文“Pure Xiaohongshu”。
- 当前版本：1.0.0。
- 独立 MIT 项目，不得写成官方产品或暗示隶属、赞助、授权、背书。
- Manifest V3；使用 <code>chrome.storage.sync</code> 保存偏好。扩展自身无服务器且不向开发者或第三方传输数据；Chrome 可能按用户的浏览器账号与同步设置同步偏好。
- 只通过清单静态匹配小红书网页版。
- 不收集或传输数据，不使用远程代码、分析、广告或外部 API。
- 运行功能为 3 组、11 个实时开关；popup 使用地球按钮切换中文 / English 层级，并使用月亮 / 太阳按钮切换和保存浅色 / 深色主题。
- 关闭首页清理时必须恢复原始排布；账号开关只能隐藏头像，并保留“我”入口、原始位置与点击能力。

## 开发与验证

- 验证与构建需要 Node.js 20+；打包另需 PowerShell 7.6.1+。
- 验证、构建和打包没有 npm 依赖，不运行 <code>npm install</code>；仅重新生成图标或商店素材时需要 Python 3 与 Pillow，具体版本与哈希规则见 <code>docs/ASSETS.md</code>。
- 普通变更至少运行 <code>npm run verify</code>。
- 涉及构建时运行 <code>npm run build</code>。
- 发布候选运行 <code>npm run verify</code> 和 <code>npm run package</code>。
- Chrome Web Store 本地物料包在正式 ZIP 生成后运行 <code>npm run store-kit</code>；该命令只组装本地材料，不上传或提交。
- 发布附件必须命名为 <code>pure-xiaohongshu-vX.Y.Z.zip</code>，ZIP 根目录必须直接包含 <code>manifest.json</code>。
- 交付发布候选时报告 ZIP 的 SHA-256。

## 长期项目 Ledger 规则

- 维护三本中文 ledger：<code>PRODUCT_LEDGER.md</code>、<code>AGENT_LEDGER.md</code>、<code>HUMAN_DECISION_LEDGER.md</code>。
- 每次任务完成后，根据实际操作更新相关 ledger，并同步维护对应 <code>## 顶部摘要</code>。
- 顶部摘要必须保持格式化信息与本 ledger 的目录结构；正文结构变化时同步更新目录。
- 技术名词、文件名、字段名、命令和代码标识可保留英文。
- 不写入 secrets、raw API key、raw <code>.env</code>、完整 prompt、原始模型回复或个人浏览数据。

## Git 与发布安全

- 不提交 <code>dist/</code>、<code>release/</code>、<code>outputs/</code>、<code>node_modules/</code>、ZIP、CRX、PEM、key、<code>.env</code>、日志、编辑器缓存、<code>.codex/</code>、<code>.agents/</code>、<code>.impeccable/</code> 或备份目录。
- 本地 <code>docs/context/AGENT_LEDGER.md</code> 与 <code>HUMAN_DECISION_LEDGER.md</code> 保留完整维护历史，但绝不直接进入公开 Git 历史；公开候选必须运行 <code>npm run public:snapshot</code>，用 <code>scripts/public-ledger-templates/</code> 中的公开安全版本替换两本 ledger。这些公开版本只记录已公开的工程事实、人工决定与授权边界，不得包含本地目录、迁移与备份过程、账号信息、发布凭据、完整 prompt 或其他私有执行历史。替换后必须在隔离候选内运行 <code>npm run audit:public</code>。
- 私有工作仓库保持无 remote；公开 push 只允许从经过审计、历史边界清晰的隔离候选仓库使用显式 refspec 执行。禁止 <code>git push --all</code>、<code>--tags</code>、<code>--mirror</code> 或 <code>--follow-tags</code>。
- 不在没有明确人工确认时 push、创建标签、创建或发布 GitHub Release、提交 Chrome Web Store。
- 标签工作流只创建 Draft Release；人工检查后才可公开。
- Chrome Web Store 必须上传该 Draft Release 中的同一个正式 ZIP，不重新构建。
- Chrome Web Store 默认延迟发布。

## 文档与文案

- 用户安装顺序固定为：Chrome Web Store、GitHub Releases/latest 正式附件、源码构建。
- 商店尚未提交或上线时写“即将提交 / coming soon”，不使用占位链接。
- 明确提醒用户不要下载自动生成的 “Source code”。
- 所有对外表述保持非官方、无隶属、无赞助、无授权、无背书。
- 如果完成后存在可访问的网页预览或本地服务地址，最终回复末尾必须全部列出。

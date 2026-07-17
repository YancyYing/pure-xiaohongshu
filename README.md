# 纯净书：干净的小红书

**Pure Xiaohongshu** 是一个独立、开源的 Chrome 扩展，让小红书网页版回到更安静、更有目的性的使用方式。

> 打开小红书网页版想搜索讯息，但是陷入信息洪流。

这正是项目的起点：本来只想搜索特定内容，却被首页的个性化推荐吸引而偏离初衷；本来只想点击“我”进入个人空间，却误触 RED 短视频或直播。这样的节外生枝会打断原本的计划，并消耗宝贵的注意力。

纯净书帮助你轻松管理“想看”与“不想看”的内容。扩展通过 3 组、共 11 个即时生效的开关减少首页推荐信息流和页面干扰，同时保留搜索、必要导航与账号入口。控制面板使用地球按钮切换中文 / English 层级，使用月亮 / 太阳按钮切换并保存浅色 / 深色主题；关闭首页清理时会恢复原始页面排布；也可以只隐藏账号头像，同时保留“我”入口、原始位置与点击能力。源码与开发进展位于 [GitHub 开源项目](https://github.com/BeiningYing/pure-xiaohongshu)。

## 安装

### 交给 Coding Agent（约 1 分钟开始安装）

把下面内容发给 Codex、Claude Code、Workbuddy 或其他 Coding Agent：

~~~text
请安装这个 Chrome 扩展。先阅读仓库 README 的“给普通 Agent 的安装指令”并严格执行；如果 Chrome Web Store 与正式 GitHub Release 都不可用，请停止并告诉我，不要自行克隆源码、安装 Node.js 或绕过 Chrome 的安全确认：
https://github.com/BeiningYing/pure-xiaohongshu
~~~

Agent 会带你完成安装。它应优先使用 Chrome Web Store；商店尚未上线时，从 GitHub Releases 下载正式 ZIP 并引导你加载到 Chrome。普通安装不需要 Node.js，也不要下载 GitHub 自动生成的 “Source code”。

### 1. Chrome Web Store（推荐）

**即将提交。** 商店材料已经准备完成，真实链接会在正式上线后补充；目前没有占位或失效链接。

商店上线后，请通过 Chrome Web Store 页面点击“添加至 Chrome”，并在 Chrome 的安全确认界面中确认权限。

### 2. GitHub Releases

如果商店尚未上线或暂时不可用：

1. 打开 [GitHub Releases/latest](https://github.com/BeiningYing/pure-xiaohongshu/releases/latest)。
2. 下载正式附件 <code>pure-xiaohongshu-vX.Y.Z.zip</code>。**不要下载 GitHub 自动生成的 “Source code” 压缩包。**
3. 同时下载 <code>SHA256SUMS.txt</code> 并校验 ZIP 的 SHA-256。
4. 将 ZIP 解压到一个不会被临时清理的长期目录。
5. 打开 <code>chrome://extensions</code>，开启“开发者模式”，点击“加载已解压的扩展程序”，选择解压后的目录。

通过 Release 安装后，请保留该目录；移动或删除它会让 Chrome 无法继续加载扩展。

### 3. 从源码构建（开发者）

仅在审计或修改源码时使用。验证与构建需要 Node.js 20 或更高版本；打包另需 PowerShell 7.6.1 或更高版本。上述命令没有 npm 依赖，**不需要运行 <code>npm install</code>**。只有重新生成图标或商店图片时才需要 Python 3 与 Pillow，详见 <a href="docs/ASSETS.md">素材说明</a>。

~~~text
npm run verify
npm run build
npm run package
~~~

<code>npm run package</code> 生成的正式附件名称必须为 <code>pure-xiaohongshu-vX.Y.Z.zip</code>。

## 给普通 Agent 的安装指令

可直接复制下面整段：

~~~text
请为我安装 Pure Xiaohongshu。优先打开 README 中的 Chrome Web Store 链接让我确认安装；若商店尚未上线，从 GitHub Releases/latest 下载名为 pure-xiaohongshu-v*.zip 的正式附件，不要下载 Source code，同时下载 SHA256SUMS.txt 并校验。解压到我确认的长期目录，打开 chrome://extensions，引导我开启开发者模式并加载已解压目录。不要安装 Node、不要克隆源码，也不要绕过 Chrome 的安全确认；如果商店与正式 Release 都不可用，请停止并告诉我，只有在我明确要求开发者安装后才能改走源码构建。
~~~

## 给开发 / 发布 Agent 的指令

可直接复制下面整段：

~~~text
请在 Pure Xiaohongshu 仓库中协助开发或准备发布。开始前先完整读取 AGENTS.md、docs/context/README.md，以及 docs/context/PRODUCT_LEDGER.md、AGENT_LEDGER.md、HUMAN_DECISION_LEDGER.md 各自顶部的“顶部摘要”；只有在边界或历史不清楚时再阅读全文。保持三本 ledger 为中文，并在实际变更完成后同步正文、顶部摘要和目录。开发验证必须运行 npm run verify；发布候选还必须运行 npm run package，检查 ZIP 根目录存在 manifest.json、附件名为 pure-xiaohongshu-vX.Y.Z.zip，并报告 ZIP 的 SHA-256。没有我的明确确认，不要 push、不要创建或发布 GitHub Release、不要提交 Chrome Web Store，也不要替我完成任何外部发布动作。
~~~

<code>docs/context/</code> 是项目的长期上下文层，供 Codex、Claude Code、Workbuddy 等协作 Agent 在跨会话工作时读取产品边界、执行事实与人工决策。它不是遥测数据，也不会进入扩展运行包。

## 功能与边界

- Manifest V3 Chrome 扩展。
- 只匹配小红书网页版的静态站点范围。
- 3 个设置组，共 11 个实时开关。
- 中文 / English 界面层级切换。
- 浅色 / 深色控制面板主题，并通过 <code>chrome.storage.sync</code> 保存偏好。
- 首页清理关闭后恢复原始页面排布。
- 可选择只隐藏账号头像，同时保留“我”入口、原始位置与点击能力。
- 使用 <code>chrome.storage.sync</code> 保存偏好；Chrome 可能依据用户的浏览器账号与同步设置同步这些偏好。
- 不收集、出售或传输个人数据。
- 扩展自身不设服务器，不向开发者或第三方传输数据，也不使用分析、广告、远程代码或外部服务。

详细隐私说明见 [PRIVACY.md](PRIVACY.md)，设计规范见 [docs/context/DESIGN.md](docs/context/DESIGN.md)。

## 开发

要求：验证 / 构建使用 Node.js 20+；打包另需 PowerShell 7.6.1+。这些命令没有 npm 依赖，克隆后可直接运行：

~~~text
npm run verify
npm run build
~~~

提交前请阅读 [CONTRIBUTING.md](CONTRIBUTING.md) 和 [AGENTS.md](AGENTS.md)。

## 发布原则

- GitHub 标签、<code>package.json</code> 与 <code>manifest.json</code> 的版本必须一致。
- 标签工作流只创建 **Draft GitHub Release**，不会自动公开发布。
- 正式 Release 附件和 Chrome Web Store 上传件必须是同一个 ZIP，哈希完全一致。
- Chrome Web Store 默认采用延迟发布，任何公开动作都需要人工确认。

完整流程见 [docs/WEB_STORE_RELEASE.md](docs/WEB_STORE_RELEASE.md)。

## 许可

代码与项目文档以 [MIT License](LICENSE) 发布。

## 非官方声明

本项目是独立开发的非官方工具，与小红书及其关联公司无隶属、赞助、授权或背书关系。“小红书”及相关商标归其权利人所有。

---

# Pure Xiaohongshu

**Pure Xiaohongshu** is an independent, open-source Chrome extension for a calmer, more intentional Xiaohongshu web experience.

It began with a simple problem: you open Xiaohongshu to search for something specific, but personalized home recommendations pull you away from that goal; you try to open My, but a misclick sends you into RED videos or Live. These detours break the original plan and spend attention you meant to use elsewhere.

Pure Xiaohongshu helps you manage what you want to see—and what you do not. Eleven live toggles in three groups reduce feed and interface distractions while keeping search, essential navigation, and account access available. A globe button switches the hierarchy between Chinese and English, while a moon / sun button saves a light or dark popup theme. Disabling home cleanup restores the original page flow; an account option hides only the avatar while preserving the My entry, its position, and its click target. Source code and development are available in the [open-source GitHub project](https://github.com/BeiningYing/pure-xiaohongshu).

## Install

### Install with a coding agent (~1 minute to get started)

Send Codex, Claude Code, Workbuddy, or another coding agent this message:

~~~text
Install this Chrome extension. First read and strictly follow the repository README's ordinary-agent installation prompt. If neither the Chrome Web Store nor an official GitHub Release is available, stop and tell me; do not clone source, install Node.js, or bypass Chrome security confirmations on your own:
https://github.com/BeiningYing/pure-xiaohongshu
~~~

The agent will walk you through it. It should prefer the Chrome Web Store, then use the official GitHub Release ZIP if the store listing is not live. A normal install does not need Node.js, and the agent should not download GitHub's automatic “Source code” archives.

1. **Chrome Web Store — coming soon.** Submission materials are ready but have not yet been submitted. A real store link will be added only after the listing is live.
2. **GitHub Releases:** open [Releases/latest](https://github.com/BeiningYing/pure-xiaohongshu/releases/latest), download <code>pure-xiaohongshu-vX.Y.Z.zip</code> plus <code>SHA256SUMS.txt</code>, verify the checksum, extract it to a permanent folder, and load that folder from <code>chrome://extensions</code>. Do not download GitHub’s automatic “Source code” archives.
3. **Source build:** for developers only. Verification and build require Node.js 20+; packaging additionally requires PowerShell 7.6.1+. Run <code>npm run verify</code>, <code>npm run build</code>, or <code>npm run package</code>. These commands have no npm dependencies, so do not run <code>npm install</code>. Regenerating icons or store artwork additionally requires Python 3 and Pillow; see <a href="docs/ASSETS.md">asset documentation</a>.

Chrome’s permission and developer-mode confirmations remain user-controlled and must not be bypassed.

## Privacy

The extension uses <code>chrome.storage.sync</code> to save preferences. Chrome may sync those preferences through the user’s browser account according to Chrome settings. The extension itself has no server and does not collect, sell, or transmit data to the developer or third parties; run analytics or ads; load remote code; or contact an external service. See [PRIVACY.md](PRIVACY.md).

## Unofficial notice

This is an independently developed, unofficial tool. It is not affiliated with, sponsored by, authorized by, or endorsed by Xiaohongshu or any related entity. “Xiaohongshu” and related trademarks belong to their respective owners.

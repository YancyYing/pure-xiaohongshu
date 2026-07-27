# 纯净书：干净的小红书

**Pure Xiaohongshu**

让小红书网页版更安静，也更接近你打开它时真正想做的事。

你也许只是想搜索一个问题，却被首页推荐带入信息流；只是想进入个人空间，却误触 RED 短视频或直播。纯净书让“想看”和“不想看”重新由你决定。

没有服务器，没有账号系统，没有分析或广告，也不会向开发者或第三方传输数据。只有一个本地运行的 Chrome 扩展。

## 使用 Coding Agent 安装

把这个仓库发给 Codex、Claude Code、Workbuddy 或其他 Coding Agent，然后说“安装这个”：

https://github.com/BeiningYing/pure-xiaohongshu

也可以直接复制：

```text
请为我安装 Pure Xiaohongshu：
https://github.com/BeiningYing/pure-xiaohongshu

优先打开 README 中的 Chrome Web Store 页面，让我亲自确认安装。若商店尚未上线，请从 GitHub Releases/latest 下载正式附件 pure-xiaohongshu-v*.zip 和 SHA256SUMS.txt，不要下载 GitHub 自动生成的 Source code。使用 SHA-256 校验 ZIP；只有校验通过后才可以解压到我确认的长期目录，并引导我在 chrome://extensions 中开启开发者模式、加载已解压的扩展程序。

普通安装不要克隆源码、不要安装 Node.js，也不要绕过 Chrome 的权限或安全确认。如果商店和正式 Release 都不可用，停止并告诉我。
```

Agent 会带你完成整个流程。普通安装不需要 Node.js，通常约 1 分钟即可开始。

## 安装

1. **Chrome Web Store（推荐）**
   即将提交。上线后会在这里提供真实链接。

2. **GitHub Release**
   从 [Releases/latest](https://github.com/BeiningYing/pure-xiaohongshu/releases/latest) 下载 `pure-xiaohongshu-vX.Y.Z.zip` 和 `SHA256SUMS.txt`。不要下载 GitHub 自动生成的 “Source code”。

3. **从源码构建（开发者）**
   需要 Node.js 20+；打包另需 PowerShell 7.6.1+。项目没有 npm 依赖，不需要运行 `npm install`。

## 功能

- 隐藏首页推荐内容，关闭后无需刷新即可恢复原始排布
- 可选隐藏页面全部图片
- 隐藏点点 AI、RED 短视频、直播、消息入口
- 只隐藏账号头像，保留“我”的位置与点击能力
- 隐藏搜索发现、猜你想看、历史搜索和“问点点 AI”
- 11 个开关即时生效，并通过 `chrome.storage.sync` 保存偏好
- 中文 / English 界面切换
- 浅色 / 深色主题与圆形扩散切换动画

## 手动安装 Release

1. 下载正式 ZIP 和 `SHA256SUMS.txt`。
2. 校验 ZIP 的 SHA-256，确认与校验文件一致。
3. 校验通过后，把 ZIP 解压到不会被清理或移动的长期目录。
4. 打开 `chrome://extensions`，开启“开发者模式”，点击“加载已解压的扩展程序”，选择解压目录。

通过这种方式安装后请保留该目录；移动或删除它会使 Chrome 无法继续加载扩展。

## 如何工作

```text
打开小红书网页版
  → 纯净书按你的开关隐藏干扰内容
  → 搜索、必要导航和账号入口仍然可用
  → 修改开关后页面立即响应
```

扩展只在小红书网页版运行。偏好保存在 `chrome.storage.sync`；Chrome 可能根据你的浏览器账号与同步设置同步这些偏好。扩展本身不收集、出售或传输个人数据，不使用远程代码、外部 API、分析或广告。详见 [PRIVACY.md](PRIVACY.md)。

## 技术栈

| 项目 | 实现 |
| --- | --- |
| 扩展 | Chrome Manifest V3 |
| 运行代码 | 原生 HTML、CSS、JavaScript |
| 设置存储 | `chrome.storage.sync` |
| 构建依赖 | 无 npm 依赖 |
| 许可 | MIT |

开发者可直接运行：

```text
npm run verify
npm run build
npm run package
```

协作 Agent 开始开发前请阅读 [AGENTS.md](AGENTS.md) 与 [docs/context/README.md](docs/context/README.md)。`docs/context/` 保存跨会话的产品合同、执行证据和人工决策；它不会进入扩展运行包。

## 非官方声明

本项目是独立开发的非官方工具，与小红书及其关联公司无隶属、赞助、授权或背书关系。“小红书”及相关商标归其权利人所有。

## License

[MIT](LICENSE)

<details>
<summary><strong>English</strong></summary>

# Pure Xiaohongshu

A quieter, more intentional Xiaohongshu web experience.

You may open Xiaohongshu to search for one specific thing, only to be pulled into the home feed. You may try to open your profile, only to land in RED videos or Live. Pure Xiaohongshu puts what you want—and do not want to see—back under your control.

No server. No account. No analytics, ads, remote code, or external API calls. Just a local Chrome extension.

## Install with a coding agent

Send your coding agent (Claude Code, Codex, Workbuddy, etc.) this repository and say “install this”:

https://github.com/BeiningYing/pure-xiaohongshu

The agent must prefer the Chrome Web Store. If the store is not live, it should download the official `pure-xiaohongshu-v*.zip` and `SHA256SUMS.txt` from [Releases/latest](https://github.com/BeiningYing/pure-xiaohongshu/releases/latest), verify the ZIP with SHA-256, and extract it only after verification succeeds. It must not download GitHub’s automatic “Source code” archives, install Node.js for an ordinary installation, or bypass Chrome security confirmations.

## Features

- Hide home recommendations and restore the original layout without refreshing
- Optionally hide all page images
- Hide Diandian AI, RED videos, Live, Messages, or only the account avatar
- Hide Search Discovery, Guess You Like, search history, and Ask Diandian AI
- Eleven live settings saved with `chrome.storage.sync`
- Chinese / English interface and light / dark popup themes

## Manual Release setup

1. Download the official ZIP and `SHA256SUMS.txt`.
2. Verify the ZIP with SHA-256.
3. Only after verification succeeds, extract it to a permanent folder.
4. Open `chrome://extensions`, enable Developer mode, choose **Load unpacked**, and select the extracted folder.

The extension itself does not collect, sell, or transmit personal data to the developer or third parties. See [PRIVACY.md](PRIVACY.md).

This is an independently developed, unofficial tool. It is not affiliated with, sponsored by, authorized by, or endorsed by Xiaohongshu or any related entity. “Xiaohongshu” and related trademarks belong to their respective owners.

</details>

# Agent 执行 Ledger

> 本文件记录 Pure Xiaohongshu 公开的工程执行事实，供 Codex、Claude Code 等开发 Agent 及贡献者了解当前状态。
>
> 不应记录维护者的本地工作目录、迁移与备份过程、账号信息、发布凭据、完整 prompt 或其他私有执行历史。

## 顶部摘要

| 项目 | 当前事实 |
| --- | --- |
| 更新日期 | 2026-07-27 |
| 当前版本 | v1.0.0 |
| 最近公开任务 | 简化 README 安装指引、更新项目简介、公开 v1.0.0 Release |
| 当前验证状态 | `npm run verify`：17/17 通过；发布包审计通过 |
| GitHub 状态 | `main` 已公开；最近一次公开 CI 运行成功 |
| Release 状态 | v1.0.0 已公开，并标记为 Latest |
| Chrome Web Store | 尚未提交 |
| 当前风险 | 小红书网页 DOM 变化可能导致部分屏蔽规则需要维护 |

**本 ledger 目录结构**

1. [记录规则](#记录规则)
2. [当前公开实现](#当前公开实现)
3. [公开执行记录](#公开执行记录)
4. [验证清单](#验证清单)
5. [遗留风险](#遗留风险)

## 记录规则

- 只记录已经发生并且可以公开核验的操作。
- 计划、建议与待办不得写成已完成事实。
- 验证记录应包含命令、结果和必要的公开证据。
- 不应记录个人目录、账号数据、凭据、私有仓库历史或内部迁移流程。
- Push、Tag、Release 和 Chrome Web Store 提交是相互独立的外部操作，必须分别获得人工授权。

## 当前公开实现

- Chrome Manifest V3 扩展。
- 中文名称：`纯净书：干净的小红书`。
- 英文名称：`Pure Xiaohongshu`。
- 工程名称：`pure-xiaohongshu`。
- 提供主页、边栏和搜索框三组共 11 项屏蔽控制。
- 设置保存在 `chrome.storage.sync`；Chrome 可按用户的浏览器账号与同步设置同步这些偏好。
- 支持中文与英文界面切换。
- 支持明暗主题切换。
- 设置变更可以实时作用于已打开的小红书页面。
- 不使用服务器、远程代码、分析工具、广告或外部 API。
- 不采集或上传用户浏览数据。
- 本项目采用 MIT License。
- 本项目不是小红书官方产品，与小红书不存在隶属、授权或背书关系。

## 公开执行记录

### 2026-07-18：建立首个公开版本

- 建立公开仓库：[`BeiningYing/pure-xiaohongshu`](https://github.com/BeiningYing/pure-xiaohongshu)。
- 创建公开 `main` 分支和 `v1.0.0` 标签。
- 对公开文件树执行隐私与身份字段审计。
- 确认扩展包不包含 `key`、`update_url`、`_metadata`、本机路径或发布凭据。
- GitHub Actions 验证成功。

### 2026-07-27：完善安装说明并公开 Release

- 将 README 调整为面向普通用户和 Agent 的简洁安装流程。
- Agent 安装流程明确要求：
  1. 下载正式 ZIP 和 `SHA256SUMS.txt`；
  2. 校验 SHA-256；
  3. 只有校验成功后才解压；
  4. 引导用户通过 Chrome“加载已解压的扩展程序”。
- 更新 GitHub About 简介：

  > Reduce home-feed, RED video, and Live detours so searching and opening your profile stay aligned with your plan.

- 将 README 更新提交 [`e813e43`](https://github.com/BeiningYing/pure-xiaohongshu/commit/e813e4378d37037c662f823123a0ceb2c1e01462) 推送至 `main`。
- GitHub Actions [运行 `30244968547`](https://github.com/BeiningYing/pure-xiaohongshu/actions/runs/30244968547) 成功。
- 将 [v1.0.0 Release](https://github.com/BeiningYing/pure-xiaohongshu/releases/tag/v1.0.0) 从 Draft 转为公开版本。
- 已验证正式附件可以在匿名状态下下载。

## 验证清单

| 验证项目 | 公开结果 |
| --- | --- |
| 自动化验证 | `npm run verify`，17/17 通过 |
| Manifest 身份审计 | 通过 |
| 敏感信息扫描 | 通过 |
| 公开文件树审计 | 通过 |
| ZIP 根目录 | `manifest.json` 位于根目录 |
| ZIP 运行文件 | 14 个允许发布的运行文件 |
| ZIP SHA-256 | `6118d656472fbbb3293084637f9963755fd06903fe7c6ee346b5df66a0341c12` |
| Release 匿名下载 | 已验证 |
| Chrome Web Store | 尚未提交验证 |

## 遗留风险

- 小红书可能修改网页结构、类名或导航入口，需要持续维护选择器。
- GitHub Release 安装需要开启 Chrome 开发者模式，并且不会自动获得商店更新。
- Chrome Web Store 文案、截图、商店链接和最终提交状态仍待后续确认。
- 未来的 Push、Tag、Release 或商店操作不得从既有记录中推定为持续授权。

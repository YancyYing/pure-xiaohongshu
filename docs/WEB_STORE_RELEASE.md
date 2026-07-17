# Chrome Web Store 发布手册

本手册用于 Pure Xiaohongshu v1.0.0。它描述准备、提交与人工发布门槛，不构成任何外部发布授权。

## 1. 固定发布模型

- 普通用户首选 Chrome Web Store。
- 商店材料已就绪但尚未提交；正式 URL 只能在商店上线后补充，不使用占位或失效链接。
- GitHub 标签工作流只创建 Draft GitHub Release。
- Chrome Web Store 必须上传该 Draft Release 附带的同一个 <code>pure-xiaohongshu-vX.Y.Z.zip</code>。
- 不重新构建商店 ZIP，不使用 GitHub 自动生成的 “Source code”。
- GitHub Release 是否公开、商店是否提交、何时上线都需要人工明确确认。

## 2. 提交前提

### 代码与版本

- [ ] 验证 / 构建使用 Node.js 20+；打包另有 PowerShell 7.6.1+。
- [ ] <code>package.json</code>、<code>manifest.json</code> 与标签 <code>vX.Y.Z</code> 版本一致。
- [ ] <code>npm run verify</code> 通过。
- [ ] <code>npm run build</code> 通过。
- [ ] <code>npm run package</code> 通过。
- [ ] 没有运行 <code>npm install</code>；验证、构建和打包没有 npm 依赖。只有重新生成图标或商店素材时才需要 Python 3 与 Pillow。

### ZIP 完整性

- [ ] 正式附件名精确为 <code>pure-xiaohongshu-vX.Y.Z.zip</code>。
- [ ] ZIP 根目录直接包含 <code>manifest.json</code>，没有外层目录。
- [ ] 清单不含 <code>key</code>、<code>update_url</code> 等发行身份字段。
- [ ] ZIP 不含 <code>_metadata</code>、<code>.git</code>、<code>node_modules</code>、<code>.env</code>、PEM、key、CRX 或本机 Agent 状态。
- [ ] <code>SHA256SUMS.txt</code> 中的附件名与 SHA-256 正确。

### 运行回归

- [ ] 在干净的 Chrome 配置中加载解压目录。
- [ ] 打开 <code>https://www.xiaohongshu.com/</code>。
- [ ] 3 个设置组与 11 个开关均可见且即时生效。
- [ ] 中文 / English 层级切换正常。
- [ ] 关闭首页清理后原始排布恢复，无残留空白或位移。
- [ ] 账号头像开关只隐藏头像，并保留“我”入口、原始位置与点击能力。
- [ ] 扩展不发起外部请求，不加载远程代码。
- [ ] 使用 <code>chrome.storage.sync</code> 保存偏好；Chrome 可按审核员的浏览器账号与同步设置同步，扩展自身不向开发者或第三方传输。

## 3. 创建候选 Draft Release

1. 获得人工允许 push 标签的明确确认。
2. 创建并 push 与版本一致的 <code>vX.Y.Z</code> 标签。
3. 等待 <code>.github/workflows/release.yml</code> 完成。
4. 打开新建的 Draft GitHub Release。
5. 核对附件只包含正式 ZIP 与 <code>SHA256SUMS.txt</code>。
6. 本地重新计算 ZIP SHA-256，与哈希文件和工作流摘要比对。
7. 不要在此阶段公开 Release。

## 4. Chrome Web Store 默认配置

| 字段 | 固定值 |
| --- | --- |
| Visibility | Public |
| Regions | All regions |
| Pricing | Free |
| In-app purchases | No |
| Mature content | No |
| Publishing | Deferred publishing |
| Category | Social Media & Networking |
| Primary language | zh_CN |
| Additional localization | English |

若控制台字段名称变化，保持语义一致，并在提交前保存截图或审计记录。

## 5. 上传与填写

### 上传包

1. 从 Draft GitHub Release 下载 <code>pure-xiaohongshu-vX.Y.Z.zip</code>。
2. 下载 <code>SHA256SUMS.txt</code> 并校验。
3. 将这个经过校验的 ZIP 直接上传 Chrome Web Store。
4. 记录商店上传件的本地 SHA-256，并确认与 Draft Release 完全一致。

不得重新压缩、改名后重建、从源码临时再打包或使用自动 “Source code”。

### Listing

- 中文名称、短描述和长描述：<code>docs/store/LISTING_ZH_CN.md</code>。
- 英文名称、短描述和长描述：<code>docs/store/LISTING_EN.md</code>。
- 单一用途、权限与数据披露：<code>docs/store/PRIVACY_DISCLOSURE.md</code>。
- 审核员步骤：<code>docs/store/REVIEW_NOTES.md</code>。
- 分发选项：<code>docs/store/DISTRIBUTION.md</code>。
- 图片与尺寸：<code>docs/store/ASSET_CHECKLIST.md</code>。

复制时不要临时润色，以免中英文和隐私口径漂移。需要改文案时，先改仓库文件并走复核。

## 6. 提交前人工复核

- [ ] 名称固定为“纯净书：干净的小红书” / “Pure Xiaohongshu”。
- [ ] 不出现官方、合作、授权、赞助或背书暗示。
- [ ] 隐私政策 URL 指向公开可访问的仓库文件。
- [ ] 截图和宣传图没有账号名、通知、搜索历史或其他个人数据。
- [ ] 图像不复制平台官方 logo，不制造官方应用印象。
- [ ] 中英文截图各 1–5 张，尺寸均为 1280×800。
- [ ] 440×280 小型宣传图、1400×560 Marquee 和 128×128 图标齐全。
- [ ] 审核说明不需要测试账号，并清楚解释静态站点访问和 storage 权限。
- [ ] 发布方式为 deferred publishing。
- [ ] 已获得人工“允许提交商店审核”的明确确认。

## 7. 审核与发布

1. 提交审核后记录版本、提交时间与控制台状态，不公开敏感账号信息。
2. 审核提问应按仓库事实答复；不要扩大功能、数据或兼容性承诺。
3. 审核通过后仍保持 deferred 状态。
4. 获得人工“允许公开”的明确确认后，先按决定公开 GitHub Release 或商店版本。
5. 商店正式上线后，将真实 Chrome Web Store URL 补入 README；再次验证链接可访问。
6. 将结果写入 <code>AGENT_LEDGER.md</code>，将人工授权写入 <code>HUMAN_DECISION_LEDGER.md</code>。

## 8. 驳回、撤回与紧急处理

- 审核驳回：保存具体理由，先更新文档或代码并重新完成全部验证，不在控制台临时制造第二套事实。
- 哈希不一致：停止提交并撤下候选，重新查明构建链，不以重新压缩“修复”。
- 安全问题：保持 Release 草稿或撤回商店提交，按 <code>SECURITY.md</code> 处理。
- 站点兼容问题：优先安全失效，不扩大权限或引入远程代码。

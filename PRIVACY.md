# 隐私政策 / Privacy Policy

生效日期 / Effective date: 2026-07-17

## 中文

### 摘要

纯净书：干净的小红书不会收集、出售或向开发者及第三方传输个人数据。扩展使用 <code>chrome.storage.sync</code> 保存用户选择的偏好；Chrome 可能依据用户的浏览器账号与同步设置同步这些偏好。扩展自身不设服务器、不使用分析或广告，也不加载远程代码。

### 扩展处理什么

扩展使用 <code>chrome.storage.sync</code> 保存以下偏好：

- 11 个页面清理开关的开 / 关状态；
- 中文 / English 界面选择；
- popup 浅色 / 深色主题选择。

这些设置仅用于让扩展在浏览器重启后保持用户选择。Chrome 可能把这些偏好作为浏览器同步功能的一部分，在用户已登录并启用同步的 Chrome 实例之间同步；该过程由 Chrome 及用户的同步设置管理，不经过本项目服务器。项目不要求姓名、电子邮箱、账号凭据、浏览记录、搜索内容或页面内容。

### 站点访问

扩展的内容脚本通过清单中的静态匹配范围运行于 <code>https://www.xiaohongshu.com/*</code>，目的是在该站点上执行用户启用的界面整理功能。扩展不会把页面内容发送到任何服务器。

### 数据共享、出售与保留

- 扩展自身不向开发者或第三方服务器发送数据；
- Chrome 可能依据用户的浏览器账号与同步设置同步扩展偏好；
- 不出售或共享用户数据；
- 不使用数据进行广告、画像、信用评估或其他用途；
- 偏好的保留、同步与删除由 Chrome 扩展存储和用户的 Chrome 同步设置管理。

### 远程代码与外部服务

扩展不执行远程代码，不动态下载脚本，不包含分析 SDK，不调用外部 API。所有运行代码随扩展包提供。

### 权限

扩展只申请实现单一用途所需的权限：通过 <code>chrome.storage.sync</code> 保存偏好，并在清单声明的小红书网页范围内运行静态内容脚本。Chrome 可能按用户的同步设置跨浏览器实例同步这些偏好。

### 变更与联系

政策如有实质变化，将在此文件和项目变更记录中说明。隐私问题可通过 [GitHub Issues](https://github.com/BeiningYing/pure-xiaohongshu/issues) 提交；安全漏洞请按 [SECURITY.md](SECURITY.md) 私下报告。

### 非官方声明

本项目是独立开发的非官方工具，与小红书及其关联公司无隶属、赞助、授权或背书关系。“小红书”及相关商标归其权利人所有。

## English

### Summary

Pure Xiaohongshu does not collect, sell, or transmit personal data to the developer or third parties. It uses <code>chrome.storage.sync</code> for user-selected preferences. Chrome may sync those preferences through the user’s browser account according to Chrome settings. The extension itself has no server, analytics, advertising, or remote code.

### What the extension handles

<code>chrome.storage.sync</code> keeps:

- the on/off state of the 11 page-cleanup toggles;
- the Chinese / English interface choice; and
- the light / dark popup theme choice.

These settings only preserve the user’s choices across browser sessions. If the user is signed in to Chrome and has synchronization enabled, Chrome may sync the preferences between browser instances as a Chrome platform feature. That process is governed by Chrome and the user’s sync settings, not a project server. The project does not request a name, email address, account credentials, browsing history, search terms, or page content.

### Site access

The content script runs through the manifest’s static match on <code>https://www.xiaohongshu.com/*</code> solely to apply the interface changes selected by the user. Page content is never sent to a server.

### Sharing, sale, and retention

- The extension itself sends no data to the developer or a third-party server.
- Chrome may sync extension preferences according to the user’s browser-account and sync settings.
- User data is not sold or shared.
- Data is not used for advertising, profiling, credit decisions, or unrelated purposes.
- Preference retention, synchronization, and deletion are managed by Chrome extension storage and the user’s Chrome sync settings.

### Remote code and external services

The extension does not execute remote code, dynamically download scripts, include analytics SDKs, or call external APIs. All executable code ships in the extension package.

### Permissions

The extension requests only what its single purpose needs: <code>storage</code>, implemented with <code>chrome.storage.sync</code>, for preferences and a manifest-declared static content-script match for Xiaohongshu pages. Chrome may sync preferences according to the user’s sync settings.

### Changes and contact

Material changes will be described here and in the changelog. Privacy questions may be filed through [GitHub Issues](https://github.com/BeiningYing/pure-xiaohongshu/issues). Report vulnerabilities privately as described in [SECURITY.md](SECURITY.md).

### Unofficial notice

This is an independently developed, unofficial tool. It is not affiliated with, sponsored by, authorized by, or endorsed by Xiaohongshu or any related entity. “Xiaohongshu” and related trademarks belong to their respective owners.

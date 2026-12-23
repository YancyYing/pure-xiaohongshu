# 隐私政策 / Privacy Policy

适用版本 / Applies to v1.1.0

## 中文

### 纯净书如何工作

纯净书：干净的小红书在你的浏览器里调整小红书网页版的显示方式。扩展没有自己的服务器，不向开发者或第三方发送个人数据、网页内容或浏览记录。扩展不出售数据，不做用户画像，不投放广告，不使用分析工具或远程代码。

### 在网页上处理的信息

扩展的内容脚本仅在 `https://www.xiaohongshu.com/*` 运行。它在当前页面检查网址变化、界面元素及其可见性，用来识别首页、定位原有搜索框、调整笔记列表，以及在换页时结束「仅此页」暂停。它只在页面内存里比较当前网址，不保存网址列表、搜索词、笔记内容、账号资料或登录凭据。

打开面板时，扩展通过当前标签页的编号向自己的内容脚本查询暂停状态。只有你主动启动新手教程时，扩展才会向同一窗口内的小红书页面询问是否有登录迹象、是否适合原地练习。内容脚本在浏览器内检查个人主页入口、登录按钮等界面元素，只回复与登录迹象和页面适用性有关的判断结果。它不读取 Cookie、账号内容或搜索历史，也不保存登录状态。

当前小红书首页适合练习且有登录迹象时，教程直接在该页展示。否则，如果同一窗口内检测到登录迹象，扩展会另开小红书首页，保留原标签页。未登录或无法判断时，教程使用自带的本地示例。你也可以在本地示例第一步选择「打开小红书」。扩展按需启动后台服务来衔接新标签页和工具栏面板。标签页编号仅用于临时通信，不写入存储。

你在面板里依次练习边栏、搜索和首页布局。页面用灰色遮罩和高亮提示当前区域。扩展只在内存中计算页面元素、面板和控件的位置及尺寸，不保存或外传。搜索下拉使用虚构记录，不主动展开真实历史或提交搜索。练习不改写偏好。完成、退出或关闭面板，页面会恢复原设置。

### 浏览器保存的设置

扩展只申请 `storage` 权限。

| 位置 | 保存内容和用途 |
| --- | --- |
| `chrome.storage.sync` | 首页布局、笔记列表模式、11 个开关、面板语言、明暗主题和设置格式版本。首页布局沿用原有的推荐显示和只搜不逛偏好。Chrome 可能按你的账号和同步设置在设备间同步这些偏好。 |
| `chrome.storage.local` | 本机的教程提示标记和定时暂停的截止时间。前者用来避免反复提示，后者让同一 Chrome 个人资料中的小红书标签页按时恢复净化。这两项不参与 Chrome 偏好同步。 |
| 当前页面内存 | 「仅此页」暂停状态。刷新、换页或关闭页面后结束。 |

你可以在面板中随时调整偏好或提前结束暂停。提前结束定时暂停会移除截止时间。自然到期后，失效的时间值可能保留到下次设置计时，但不会继续暂停。Chrome 管理扩展存储和同步。你可以在 Chrome 设置中管理同步，或移除扩展以清除其本机存储。

### 你主动使用的服务

当教程另开小红书首页，或你选择打开小红书时，浏览器会正常访问该网站。实际搜索仍由小红书原有的搜索框提交给小红书。隐藏搜索历史只改变网页显示，不会删除小红书保存的记录。如果你主动点击评价或开源项目链接，浏览器会打开 Chrome 应用商店或 GitHub。相应网站按各自的隐私政策处理你的访问。

### 政策变更与联系

实质变更会在本文件和项目变更记录中说明。隐私问题可通过 [GitHub Issues](https://github.com/YancyYing/pure-xiaohongshu/issues) 提交。请勿在公开问题里附上个人信息。安全漏洞请按 [安全政策](https://github.com/YancyYing/pure-xiaohongshu/blob/main/SECURITY.md) 私下报告。

纯净书是独立开发的非官方扩展，与小红书及其关联公司无隶属、赞助、授权或背书关系。相关商标归各自权利人所有。

## English

### How Pure Xiaohongshu works

Pure Xiaohongshu changes how the Xiaohongshu website looks in your browser. The extension has no server and sends no personal data, page content or browsing history to its developer or third parties. It does not sell data, build user profiles, show ads, use analytics or run remote code.

### Information handled on the page

The content script runs only on `https://www.xiaohongshu.com/*`. It checks the current page address for changes and examines interface elements and their visibility. This lets it identify the home page, focus the original search box, adjust note lists and end a page-only pause on navigation. It compares the current address in memory. It does not keep a list of URLs or save search terms, notes, account details or credentials.

Opening the popup lets the extension ask its own content script about the pause state using the active tab ID. Only when you start the tour does the extension ask its content scripts in Xiaohongshu tabs in this window to check for a profile shortcut, sign-in button and other interface elements. They report only whether the page appears signed in and whether it can host the tour. The extension does not read cookies, account details or search history, or store sign-in status.

If the current home page appears signed in and can host the tour, the preview runs there. Otherwise, if a Xiaohongshu tab in this window shows signs of a signed-in session, the extension opens a fresh Xiaohongshu home tab and leaves the original tab intact. If you are signed out or the check is inconclusive, the tour uses a bundled example. You can also choose Open Xiaohongshu in the first step of the local example. An on-demand service worker coordinates opening the page and the toolbar popup. Tab IDs are used temporarily and never saved to storage.

The popup guides you through Sidebar, Search and Home page. The tour dims the page and highlights each area. It calculates element and popup positions and sizes in memory without saving or transmitting them. The dropdown uses fictional examples. The tour never opens your real search history, submits a search or changes saved preferences. Finishing, exiting or closing the popup restores the original settings.

### Settings stored by the browser

The extension requests only the `storage` permission.

| Location | What it keeps and why |
| --- | --- |
| `chrome.storage.sync` | Home page layout, note list mode, 11 switches, popup language, theme and settings format version. The home layout uses your existing feed and search-only preferences. Chrome may sync these preferences across devices according to your account and sync settings. |
| `chrome.storage.local` | A flag that prevents repeated tour invitations and the end time of a timed pause. This lets Xiaohongshu tabs in the same Chrome profile resume cleanup together. These values stay on this device. |
| Current page memory | A pause for This page ends when you reload, navigate away or close the page. |

Use the popup to change your preferences or resume cleanup early. Ending a timed pause early removes its deadline. An expired deadline may remain until you set another timer, but it has no effect after expiry. Chrome manages extension storage and sync. You can manage sync in Chrome settings or remove the extension to clear its local storage.

### Services you choose to use

When the tour opens a Xiaohongshu home tab or you choose to open Xiaohongshu, Chrome visits the website as usual. Real searches go through Xiaohongshu’s own search box. Hiding search history changes its visibility without deleting records held by Xiaohongshu. If you follow the review or project link, your browser opens the Chrome Web Store or GitHub. Each website handles your visit under its own privacy policy.

### Changes and contact

Material changes will appear here and in the changelog. You can ask privacy questions through [GitHub Issues](https://github.com/YancyYing/pure-xiaohongshu/issues). Please keep personal information out of public reports. Report vulnerabilities privately as described in the [security policy](https://github.com/YancyYing/pure-xiaohongshu/blob/main/SECURITY.md).

Pure Xiaohongshu is an independent, unofficial extension. It has no affiliation with, sponsorship from, authorization from or endorsement by Xiaohongshu or its related entities. All trademarks belong to their respective owners.

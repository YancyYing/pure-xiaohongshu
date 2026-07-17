# Chrome Web Store Reviewer Notes

Paste the English section into reviewer notes. The Chinese section is an internal cross-check.

## Copy-ready reviewer notes

~~~text
Pure Xiaohongshu is a Manifest V3 interface-cleanup extension with one purpose: giving users browser-side, reversible controls that reduce recommendation-feed and interface distractions on https://www.xiaohongshu.com/ while keeping search, essential navigation, and account access available. It addresses concrete attention detours: a user who came to search can be pulled into personalized home recommendations, while a user trying to open My can misclick into RED videos or Live. The extension lets the user decide what to see and what to hide without replacing page content.

Open-source project: https://github.com/BeiningYing/pure-xiaohongshu

No test account is required. Most behavior can be reviewed while signed out. The optional avatar-hiding treatment is visible only when the reviewer’s own browser session is already signed in; it hides only the avatar while preserving the My entry, its original position, and its click target. The extension never requests or receives account credentials.

Review steps:
1. Install the submitted ZIP and open https://www.xiaohongshu.com/.
2. Pin or open the Pure Xiaohongshu extension popup.
3. Confirm that the popup shows 3 settings groups and 11 live toggles.
4. Change several toggles and observe that the current page updates immediately.
5. Toggle the home cleanup option off and confirm that the original home-page flow and spacing return without a blank gap.
6. Use the globe button and confirm that the popup hierarchy switches between Chinese and English.
7. Use the moon / sun button and confirm that the popup switches between light and dark themes.
8. If the browser session is already signed in, enable the account-avatar option and confirm that only the avatar is hidden while the My entry, its original position, and its click target remain. No reviewer credentials should be shared with us.
9. Reload the page or reopen the popup and confirm that the selected settings persist through chrome.storage.sync. Chrome may sync them according to the reviewer’s browser-account settings.

The extension uses chrome.storage.sync to preserve preferences. Chrome may sync those preferences through the reviewer’s browser account according to Chrome settings. The extension itself has no server and does not send preferences to the developer or third parties. Its packaged content script uses the manifest’s static match for https://www.xiaohongshu.com/* to apply the selected interface changes. It has no analytics, advertising, external API called by the extension, dynamic script download, or remote code. It does not collect, transmit, sell, or share personal data or page content for the developer or third parties.

This is an independently developed, unofficial tool. It is not affiliated with, sponsored by, authorized by, or endorsed by Xiaohongshu or any related entity.
~~~

## 中文内部核对

1. 安装提交 ZIP，打开 <code>https://www.xiaohongshu.com/</code>。
2. 打开扩展弹窗，确认 3 组、11 个实时开关。
3. 切换多个开关并观察当前页即时变化。
4. 关闭首页清理，确认原始排布与间距恢复。
5. 点击地球按钮，确认中文 / English 界面层级往返切换。
6. 点击月亮 / 太阳按钮，确认 popup 浅色 / 深色主题切换。
7. 如果审核员自己的会话已登录，启用账号头像选项，确认只隐藏头像，“我”入口、原始位置与点击区域仍保留；不提供或索取测试账号。
8. 刷新页面，确认设置通过 <code>chrome.storage.sync</code> 保持；Chrome 可能按审核员的浏览器账号与同步设置同步偏好。
9. 通过 DevTools 网络面板确认扩展内容脚本不主动请求外部 API 或项目服务。

## Expected permission surface

| Surface | Reason |
| --- | --- |
| <code>storage</code> | Save toggle, language, and popup theme preferences with <code>chrome.storage.sync</code>; Chrome may sync them according to user settings |
| Static <code>https://www.xiaohongshu.com/*</code> content-script match | Apply selected UI changes only on the intended site |

Any permission or host expansion requires a new review of this file and the privacy disclosure.

# Chrome Web Store Privacy Disclosure

This document contains copy-ready answers for the Chrome Web Store privacy questionnaire. Reconfirm the current console wording on submission day without changing the underlying facts.

## Single purpose

### English

~~~text
Pure Xiaohongshu gives users browser-side, reversible controls that reduce recommendation-feed and interface distractions on the Xiaohongshu website while keeping search, essential navigation, and account access clear.
~~~

### 中文

~~~text
纯净书通过浏览器端、可逆的页面开关，减少小红书网页版的推荐信息流和界面干扰，同时保留清晰的搜索、必要导航与账号入口。
~~~

## Permission justification

### storage

~~~text
The storage permission uses chrome.storage.sync to save the user’s 11 toggle states, Chinese/English interface choice, and light/dark popup theme choice. Chrome may sync these preferences through the user’s browser account according to Chrome settings. The extension itself has no server and does not send the preferences to the developer or third parties.
~~~

### Static site access

~~~text
The manifest statically matches https://www.xiaohongshu.com/* so the packaged content script can apply only the page-cleanup changes selected by the user. The extension does not read page content for profiling, send page content to a server, or request access to unrelated sites.
~~~

## Remote code

**Answer: No.**

~~~text
All executable JavaScript and CSS ship inside the extension package. The extension does not download, evaluate, or execute remote code and does not use an external API, analytics SDK, or advertising SDK.
~~~

## Data collection and use

For every user-data category in the store questionnaire, answer **No**:

- personally identifiable information;
- health information;
- financial and payment information;
- authentication information;
- personal communications;
- location;
- web history;
- user activity;
- website content.

Explanation:

~~~text
The extension does not collect, transmit, sell, share, or remotely process user data for the developer or third parties. It stores preferences with chrome.storage.sync; Chrome may sync those preferences through the user’s browser account according to Chrome settings. The extension itself has no server. Page changes happen browser-side in the active Xiaohongshu page.
~~~

## Required certifications

The submission can certify that:

- data is not sold to third parties;
- data is not used or transferred for purposes unrelated to the extension’s single purpose;
- data is not used or transferred to determine creditworthiness or for lending;
- the extension does not use user data for personalized advertising;
- human reviewers do not read user data because no user data is collected or transmitted.

## Privacy policy URL

Use the public repository URL after confirming it loads without authentication:

<https://github.com/BeiningYing/pure-xiaohongshu/blob/main/PRIVACY.md>

Do not submit a local path, draft URL, or inaccessible preview.

## Open-source project URL

Use the public project URL in the store listing and reviewer materials after confirming it loads without authentication:

<https://github.com/BeiningYing/pure-xiaohongshu>

## Unofficial notice

### 中文

本项目是独立开发的非官方工具，与小红书及其关联公司无隶属、赞助、授权或背书关系。“小红书”及相关商标归其权利人所有。

### English

This is an independently developed, unofficial tool. It is not affiliated with, sponsored by, authorized by, or endorsed by Xiaohongshu or any related entity. “Xiaohongshu” and related trademarks belong to their respective owners.

# Chrome Web Store Asset Checklist

The v1.0.0 raster kit combines deterministic artwork from <code>python scripts/build-store-assets.py</code> with one tracked, signed-out actual-page screenshot selected for the first zh_CN slot. The script verifies that real-page file but never overwrites it. No asset contains account identifiers, ratings, approval dialogs, or fabricated store status. A platform mark appears only inside the actual webpage screenshot as contextual site UI; it is never reused as project branding.

## Generated release set

| Asset | Repository path | Dimensions | Mode | Bytes | SHA-256 |
| --- | --- | --- | --- | ---: | --- |
| Store icon | <code>store-assets/icon-128.png</code> | 128×128 | RGBA | 5,382 | <code>21cfcd0da3ad5197dae0aa05d16418d2b6fc8f77bde6b5a01e2b463b0d1f1707</code> |
| Chinese actual-page screenshot | <code>store-assets/screenshots/zh-CN/01-clean-xiaohongshu-default-1280x800.png</code> | 1280×800 | RGB | 17,365 | <code>2874ea5a6f2349092194d4cea365cce68aa10212c40f840c7d8ad51bd4df85c6</code> |
| Chinese control-panel screenshot | <code>store-assets/screenshots/zh-CN/02-control-panel-zh-1280x800.png</code> | 1280×800 | RGB | 102,246 | <code>aefe60d8a39c4c8d8bc1e7ae007a1bd2c316e154310379e5db7d3c17dd6a11ee</code> |
| English control-panel screenshot | <code>store-assets/screenshots/en/01-control-panel-en-1280x800.png</code> | 1280×800 | RGB | 78,145 | <code>57f22d661ed60be10e76985c6697c9c6a2d4360e2981df841c937cd0c7baac46</code> |
| Cleanup-boundary screenshot | <code>store-assets/screenshots/zh-CN/03-cleanup-boundaries-1280x800.png</code> | 1280×800 | RGB | 66,642 | <code>a700c2d02d872a4b347a5e655a01acf14a32abda32cc5347ac43b1eae2be0b15</code> |
| Small promo tile | <code>store-assets/promotional/promo-small-440x280.png</code> | 440×280 | RGB | 22,945 | <code>66532fb768f044b4f64e952b16ec780d4d3ff3cf3f651fa1bda3a89fd0f984fb</code> |
| Marquee promo tile | <code>store-assets/promotional/promo-marquee-1400x560.png</code> | 1400×560 | RGB | 96,742 | <code>77206f623297afcab3b7f987e2e8a889c49481e80de207d7aff98db55a9d8f74</code> |

The Chinese kit contains three screenshots and the English kit contains one screenshot. Together they show the real cleaned page, search intent versus the personalized feed, profile intent versus RED video / Live detours, and reversible cleanup boundaries. Every generated introduction screenshot and promotional tile displays <code>github.com/BeiningYing/pure-xiaohongshu</code>; the preserved actual-page screenshot remains unmodified, while the copy-ready listing and reviewer materials contain the full clickable project URL.

## Chrome Web Store requirements

| Asset | Exact size | Format | Locale count | Suggested filename |
| --- | --- | --- | --- | --- |
| Store icon | 128×128 | PNG | Shared | <code>store-assets/icon-128.png</code> |
| Screenshot | 1280×800 | PNG or JPEG | 1–5 for zh_CN | <code>store-assets/screenshots/zh-CN/*.png</code> |
| Screenshot | 1280×800 | PNG or JPEG | 1–5 for en | <code>store-assets/screenshots/en/*.png</code> |
| Small promo tile | 440×280 | PNG or JPEG | Shared | <code>store-assets/promotional/promo-small-440x280.png</code> |
| Marquee promo tile | 1400×560 | PNG or JPEG | Shared | <code>store-assets/promotional/promo-marquee-1400x560.png</code> |

Each locale kit must contain at least 1 and no more than 5 localized 1280×800 screenshots. Prefer 3–4 only when each image demonstrates a distinct benefit.

## Implemented screenshot story

### zh_CN

1. <code>01-clean-xiaohongshu-default-1280x800.png</code>：用户指定的真实已清理页面，作为中文素材第一张；不由生成脚本改写。
2. <code>02-control-panel-zh-1280x800.png</code>：380×540 中文弹窗、3 张独立圆角设置卡片，以及彼此独立的月亮 / 地球按钮；左侧说明搜索被推荐流带走、进入个人空间时误入 RED 短视频 / 直播的注意力场景。
3. <code>03-cleanup-boundaries-1280x800.png</code>：受控页面演示同时展示首页清理开启 / 关闭；搜索与“我”入口保留，关闭后原始排布恢复。

### English

1. <code>01-control-panel-en-1280x800.png</code>: the 380×540 English popup scrolled to the bottom, showing Search blocking, status/version, the disabled pre-launch review prompt, and the single full-width “Star on GitHub” action beside the concrete attention-detour story.

## Visual requirements

- Follow <code>docs/context/DESIGN.md</code>: calm red-white system, generous whitespace, no heavy gradients.
- Use the logo base red <code>#FF2442</code> consistently for steady brand accents, display the horizontal capsule logo without a second decorative frame, and use two independent compact moon / globe actions instead of a joined or segmented selector.
- Use the primary project logo for project branding; do not extract, reuse, or imitate the official Xiaohongshu logo. A site mark may appear only as part of the preserved actual-page screenshot.
- Make the independent, unofficial identity clear through original branding.
- Keep screenshot text genuinely localized; do not place translated captions over a mismatched UI.
- Do not show passwords, cookies, email addresses, usernames, notifications, search history, private messages, or identifiable personal content.
- Use controlled demo content or crop / blur content when necessary.
- Do not fabricate browser approval dialogs, ratings, reviews, press quotes, or official endorsement.
- Do not claim “blocks everything,” “official,” or “guaranteed compatible.”
- Keep key text and logo inside a generous safe area; verify at store-thumbnail scale.

## Icon processing

- Begin from the project’s primary logo source described in <code>docs/ASSETS.md</code>.
- Resize deterministically with a high-quality fixed algorithm.
- Preserve transparency and a consistent transparent safe area.
- Confirm the visible mark remains centered and legible at 128×128.
- Also verify packaged extension icon sizes defined by the manifest, but the store upload item here is 128×128.
- Do not add a platform badge, browser badge, or unofficial trademark treatment.

## Deterministic build contract

- Run <code>npm run store-assets</code> or <code>python scripts/build-store-assets.py</code> from the repository root.
- Reference build: Python 3.12.8, Pillow 11.1.0, Microsoft YaHei / Microsoft YaHei Bold from the standard Windows font directory.
- Source marks: <code>icons/icon128.png</code> for square brand placements and <code>assets/brand/logo-popup.png</code> for the high-density horizontal popup wordmark, both generated from the image-2 master documented in <code>docs/ASSETS.md</code>.
- PNG output uses a fixed canvas, fixed colors, fixed coordinates, fixed text, Lanczos image resampling, and compression level 9.
- The script validates every pixel dimension, opens each generated output after writing, checks the icon's four transparent corners, verifies the preserved actual-page screenshot without writing it, and prints byte size plus SHA-256.
- Rebuilds on the reference environment must reproduce the exact hashes recorded above. Different font files on another operating system can change text rasterization; use the committed PNGs for submission.

## QA checklist

- [x] Pixel dimensions match the table exactly.
- [x] Files open without color-profile or alpha corruption.
- [x] 128 icon has transparent safe area and no clipped pixels.
- [x] zh_CN has 1–5 screenshots, all 1280×800.
- [x] English has 1–5 screenshots, all 1280×800.
- [x] Small promo is exactly 440×280.
- [x] Marquee is exactly 1400×560.
- [x] Text remains readable in Chrome Web Store thumbnails.
- [x] Screenshots reflect v1.0.0 behavior and the same 11-toggle hierarchy.
- [x] No personal data or account identifiers are visible.
- [x] No official affiliation or endorsement is implied.
- [x] Final filenames, dimensions, byte sizes, and SHA-256 values are recorded above.

The files are ready for human listing review. They have not been uploaded to Chrome Web Store, and this checklist does not imply review, approval, or publication.

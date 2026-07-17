# Asset Provenance and Processing

## Primary logo

The primary Pure Xiaohongshu logo was created specifically for this independent project with **OpenAI image-2** on 2026-07-17. The generated master is tracked at <code>assets/brand/logo-image2-master.png</code>. It uses an original horizontal capsule silhouette with the exact wording “纯净书”. <code>scripts/build-icons.py</code> normalizes it to the exact <code>#ff2442</code> / white palette, applies transparent safe areas, and exports every public derivative.

The processing contract is:

1. preserve the selected original composition and project-specific identity;
2. remove unintended background pixels without altering the visible mark;
3. place the mark inside a fixed 896×512 maximum artwork box on a transparent 1024×1024 icon canvas;
4. export a separate 512×192 high-density popup wordmark from the same normalized master;
5. resize from the same cleaned master with one fixed, high-quality algorithm;
6. avoid repeated resizing from smaller derivatives;
7. verify centering, alpha edges, dimensions, and file hashes.

Run <code>npm run icons</code> only when intentionally regenerating tracked brand outputs. It requires Python 3 and Pillow; ordinary users and source builders do not need it because the exported icons are committed.

## Brand boundaries

- The logo is original project branding, not an official Xiaohongshu asset.
- It must not be presented as affiliated with, sponsored by, authorized by, or endorsed by Xiaohongshu.
- Do not combine it with platform marks, verified badges, or language that suggests an official relationship.
- “Xiaohongshu” and related trademarks belong to their respective owners.

## Derivatives

The current deterministic derivatives are:

| Output | Dimensions | SHA-256 |
| --- | --- | --- |
| <code>assets/brand/logo-image2-master.png</code> | 1881×836 | <code>c51cb46b98aec7d23823e7d8833dffc3f82416219dc1e8b49c3cada744d1ffc1</code> |
| <code>assets/brand/logo.png</code> | 1024×1024 | <code>22b317720678c427cb1cd4d92c46a361c8b2a56b7c7cfe109882087dc95612f8</code> |
| <code>assets/brand/logo-popup.png</code> | 512×192 | <code>5c8be356fecf4a5e0b02523958a7d99460afe119e15553c8a1391b5486dd0642</code> |
| <code>icons/icon16.png</code> | 16×16 | <code>a9bb773b697ec8aaddbae2ce3353fe8717de37eb826e80c5a46ed0e2672fd36a</code> |
| <code>icons/icon32.png</code> | 32×32 | <code>13ea2fff3df3e4e0361853baafe17bc7a2e0dcfc02351a94b14cf7ab5e8536b9</code> |
| <code>icons/icon48.png</code> | 48×48 | <code>7ad213d331f07a3f98ce066df59a65ac8b187473ea8b2995df923af208c73d07</code> |
| <code>icons/icon128.png</code> | 128×128 | <code>21cfcd0da3ad5197dae0aa05d16418d2b6fc8f77bde6b5a01e2b463b0d1f1707</code> |

All normalized outputs use Pillow 11.1.0 with Lanczos resampling. Square icon canvases use a 896×512 maximum artwork box; the popup asset uses a 480×160 maximum artwork box within a 512×192 canvas. Transparent-corner checks pass. Store screenshots and promo tiles reuse the normalized brand mark while following <code>docs/context/DESIGN.md</code> and <code>docs/store/ASSET_CHECKLIST.md</code>.

## Chrome Web Store derivatives

<code>scripts/build-store-assets.py</code> composes the committed logo with controlled, non-personal demo content and never claims store approval. It also verifies—but never overwrites—the tracked actual-page screenshot <code>01-clean-xiaohongshu-default-1280x800.png</code>. That screenshot contains only the visible signed-out site interface needed to demonstrate the cleaned result; any platform mark appears solely as part of the page context and is not reused as project branding. The generated reference outputs use Python 3.12.8, Pillow 11.1.0, and the standard Windows Microsoft YaHei font files.

| Output | Dimensions / mode | SHA-256 |
| --- | --- | --- |
| <code>store-assets/icon-128.png</code> | 128×128 / RGBA | <code>21cfcd0da3ad5197dae0aa05d16418d2b6fc8f77bde6b5a01e2b463b0d1f1707</code> |
| <code>store-assets/screenshots/zh-CN/01-clean-xiaohongshu-default-1280x800.png</code> | 1280×800 / RGB | <code>2874ea5a6f2349092194d4cea365cce68aa10212c40f840c7d8ad51bd4df85c6</code> |
| <code>store-assets/screenshots/zh-CN/02-control-panel-zh-1280x800.png</code> | 1280×800 / RGB | <code>aefe60d8a39c4c8d8bc1e7ae007a1bd2c316e154310379e5db7d3c17dd6a11ee</code> |
| <code>store-assets/screenshots/en/01-control-panel-en-1280x800.png</code> | 1280×800 / RGB | <code>57f22d661ed60be10e76985c6697c9c6a2d4360e2981df841c937cd0c7baac46</code> |
| <code>store-assets/screenshots/zh-CN/03-cleanup-boundaries-1280x800.png</code> | 1280×800 / RGB | <code>a700c2d02d872a4b347a5e655a01acf14a32abda32cc5347ac43b1eae2be0b15</code> |
| <code>store-assets/promotional/promo-small-440x280.png</code> | 440×280 / RGB | <code>66532fb768f044b4f64e952b16ec780d4d3ff3cf3f651fa1bda3a89fd0f984fb</code> |
| <code>store-assets/promotional/promo-marquee-1400x560.png</code> | 1400×560 / RGB | <code>77206f623297afcab3b7f987e2e8a889c49481e80de207d7aff98db55a9d8f74</code> |

The script uses fixed coordinates, palette values, text, Lanczos resampling, and PNG compression level 9. It verifies every output dimension, the icon's transparent corners, and the preserved actual-page screenshot hash input without rewriting that screenshot. On the reference Windows toolchain, repeated generated assets reproduce the hashes above; committed PNGs remain the submission source when another environment has different font files.

For every final raster derivative, record:

| Field | Required record |
| --- | --- |
| Source master | Repository-relative approved master path |
| Output file | Repository-relative asset path |
| Dimensions | Exact width × height |
| Resize method | Fixed algorithm and tool version |
| Safe area | Fixed percentage or pixel inset |
| Alpha check | Pass / fail |
| SHA-256 | 64 lowercase hexadecimal characters |

The image-2 source master and deterministic raster outputs are intentionally tracked; temporary generation backgrounds and intermediate previews are not.

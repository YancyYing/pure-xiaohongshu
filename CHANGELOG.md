# Changelog

All notable changes to Pure Xiaohongshu are documented here.

The project follows semantic versioning. Dates use ISO 8601.

## [1.0.0] - 2026-07-18

### Added

- Initial independent public release under the MIT License.
- Manifest V3 extension behavior with 3 groups and 11 live cleanup toggles.
- Chinese / English popup hierarchy switching.
- Preference storage through <code>chrome.storage.sync</code>, with no project server, data collection by the extension, remote code, analytics, or ads.
- Home-page layout recovery when cleanup is disabled.
- Optional account cleanup that hides only the avatar while preserving the My entry, its position, and its click target.
- Reproducible verification, packaging, checksum, and draft-release documentation.
- Bilingual privacy policy and complete Chrome Web Store submission kit.
- Saved light / dark popup themes with compact moon / sun controls.
- Popup footer metadata with the local version and project GitHub link.
- A circular light / dark theme reveal that expands from the moon / sun button; browsers without View Transition support use the same cloned-panel mask, while reduced-motion users switch immediately.
- Full-width Chrome Web Store review and GitHub Star actions at the end of the scrolling panel; the review action remains disabled until a real store URL exists.

### Changed

- Aligned the popup with the original project artwork: removed the extra decorative logo frame and unified steady brand accents to <code>#FF2442</code>.
- Replaced the square logo with an original image-2 horizontal red-and-white “纯净书” capsule and a dedicated 512×192 high-density popup asset.
- Replaced the segmented “中 / EN” selector with one globe button that toggles languages in both directions.
- Updated the Chinese public name to “纯净书：干净的小红书” while preserving the English and engineering names.
- Kept the whole popup in one scrolling document while presenting the header, three semantic setting groups, footer, and support actions as independent rounded surfaces.
- Increased horizontal and vertical breathing room, separated the compact theme and language controls, and made footer metadata easier to read.

### Security

- Static Xiaohongshu site match and minimal <code>storage</code> permission.
- Draft GitHub Release workflow validates version alignment and inspects the ZIP before attaching it.

[1.0.0]: https://github.com/BeiningYing/pure-xiaohongshu/releases/tag/v1.0.0

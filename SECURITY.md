# Security Policy

## Supported versions

Security fixes are provided for the latest published release line. Users should update to the newest Chrome Web Store version or the newest published GitHub Release asset.

| Version | Supported |
| --- | --- |
| 1.0.x | Yes |
| Earlier versions | No |

## Report a vulnerability

Please do not open a public issue for a suspected vulnerability.

1. Open a [private GitHub security advisory](https://github.com/BeiningYing/pure-xiaohongshu/security/advisories/new).
2. Include the affected version, impact, reproduction steps, and any proof of concept.
3. Remove personal data, account credentials, cookies, and private page content from the report.

The maintainers will acknowledge a complete report as soon as practical, assess severity, and coordinate disclosure after a fix is available. Do not test against accounts or systems you do not own or have permission to use.

## Security posture

Pure Xiaohongshu is a Manifest V3 extension with no remote code, external API, analytics, or advertising. It uses <code>chrome.storage.sync</code> for preferences; Chrome may sync them according to the user’s browser settings, while the extension itself has no server and sends no data to the developer or third parties. Content-script execution is limited to the manifest-declared Xiaohongshu site match. Release artifacts are accompanied by <code>SHA256SUMS.txt</code>.

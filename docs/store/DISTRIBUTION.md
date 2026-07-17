# Distribution Defaults

## Chrome Web Store

| Setting | Required value |
| --- | --- |
| Visibility | Public |
| Regions | All regions |
| Price | Free |
| In-app purchases | No |
| Mature content | No |
| Publishing mode | Deferred publishing |
| Category | Social Media & Networking |
| Primary locale | zh_CN |
| Additional locale | English |

The listing remains unofficial and independent in every locale. Approval does not grant permission to publish immediately; deferred publishing remains in place until explicit human confirmation.

Public open-source project link for the listing and reviewer materials: <https://github.com/BeiningYing/pure-xiaohongshu>

## Channel order

1. **Chrome Web Store** — preferred for ordinary users; submission materials are ready but not yet submitted, with no URL published until the listing is live.
2. **GitHub Releases/latest** — fallback official artifact: <code>pure-xiaohongshu-vX.Y.Z.zip</code> plus <code>SHA256SUMS.txt</code>.
3. **Source build** — developer-only fallback requiring Node.js 20+; no <code>npm install</code>.

Never direct ordinary users to:

- GitHub’s automatic “Source code” archives;
- a repository <code>dist/</code> directory;
- a transient local build;
- CRX, PEM, key, or unsigned mirror files;
- a third-party download host.

## Artifact identity

The GitHub Draft Release and Chrome Web Store submission must use the exact same ZIP bytes. Record:

| Field | Value to capture |
| --- | --- |
| Version | <code>X.Y.Z</code> |
| Git tag | <code>vX.Y.Z</code> |
| Asset | <code>pure-xiaohongshu-vX.Y.Z.zip</code> |
| SHA-256 | 64 lowercase hexadecimal characters |
| Draft Release URL | Internal release review URL |
| Store upload time | ISO 8601 timestamp |

If the SHA-256 differs at any point, stop. Do not repair the discrepancy by recompressing or renaming another archive.

## Update sequence

1. Obtain approval for the tag push.
2. Let the tag workflow create a Draft GitHub Release.
3. Verify the draft ZIP and checksum.
4. Obtain approval to submit the store listing.
5. Upload the same draft ZIP with deferred publishing.
6. Address review feedback in the repository, then rebuild a new version if bytes change.
7. Obtain separate approval before making a Release public or publishing the approved store version.

# Contributing

Thank you for helping make Pure Xiaohongshu calmer, safer, and easier to understand.

## Before starting

1. Read [AGENTS.md](AGENTS.md).
2. Read [docs/context/README.md](docs/context/README.md) and the <code>## 顶部摘要</code> section in each of the three ledgers.
3. Search existing issues before opening a new one.
4. Keep the product’s single purpose, privacy boundary, and bilingual experience intact.

## Development setup

Use Node.js 20 or newer for verification and build; packaging additionally requires PowerShell 7.6.1 or newer. These commands have no npm dependencies, so **do not run <code>npm install</code>**. Python 3 and Pillow are only required when regenerating icons or Chrome Web Store artwork; see <a href="docs/ASSETS.md">docs/ASSETS.md</a>.

~~~text
npm run verify
npm run build
~~~

For a release candidate:

~~~text
npm run verify
npm run package
~~~

## Pull requests

- Keep each pull request focused and explain the user-visible outcome.
- Add or update tests when behavior changes.
- Preserve Manifest V3, <code>chrome.storage.sync</code> preference storage, static site matching, the no-project-server boundary, and the no-remote-code rule.
- Update public documentation and the relevant Chinese ledger when facts or decisions change.
- Include verification commands and results.
- For UI work, include screenshots that do not reveal personal data.
- Do not commit <code>dist/</code>, <code>release/</code>, ZIP files, keys, environment files, or local agent state.

## Release boundary

A merged change is not permission to push a tag, publish a GitHub Release, or submit the Chrome Web Store listing. Those actions require explicit maintainer confirmation.

## Conduct

Participation is governed by [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

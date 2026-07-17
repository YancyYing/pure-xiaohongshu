## Outcome

Describe the user-visible or maintenance outcome.

## Scope

- What changed:
- What intentionally did not change:

## Verification

- [ ] <code>npm run verify</code>
- [ ] <code>npm run build</code> when build output can change
- [ ] <code>npm run package</code> for a release candidate
- [ ] Manual Chrome check for user-visible behavior

Paste concise command results and, for a release candidate, the ZIP SHA-256.

## Product and privacy checks

- [ ] Manifest V3 and the static Xiaohongshu match remain intact.
- [ ] No remote code, analytics, advertising, external API, or data collection was added.
- [ ] The change remains browser-side and reversible.
- [ ] Chinese and English hierarchy were both checked when UI text changed.
- [ ] No official affiliation, sponsorship, authorization, or endorsement is implied.

## Long-term context

- [ ] I read <code>AGENTS.md</code>, <code>docs/context/README.md</code>, and the three ledger top summaries.
- [ ] I updated the relevant ledger body, <code>## 顶部摘要</code>, and directory when facts or decisions changed.
- [ ] I did not include secrets, raw environment data, model output, or personal browsing data.

## Release boundary

- [ ] This pull request does not itself authorize a push, tag, GitHub Release, or Chrome Web Store submission.

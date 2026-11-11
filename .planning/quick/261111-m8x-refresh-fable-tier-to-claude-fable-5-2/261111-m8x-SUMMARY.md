# Quick 261111-m8x: Refresh fable tier to claude-fable-5-2 Summary

The `fable` tier now resolves to `claude-fable-5-2` on claude, copilot, opencode and hermes, and the bm twin is regenerated.

## Commits
- 8413c9e: feat: refresh fable tier to claude-fable-5-2 (catalog, test, settings-advanced, settings, README, CHANGELOG)
- ee1d11d: build: regenerate bm twin for fable 5.2 refresh

## Changes
- sdk/shared/model-catalog.json: 4 fable entries refreshed (anthropic/ prefix kept). Aliases and null entries untouched.
- tests/fable-tier.test.cjs: header and four assertions updated.
- workflows/settings-advanced.md: prose "Claude Fable 5.2" and 4 table cells (padding preserved).
- workflows/settings.md: removed dead `fable.mode` / `fable.until` bullets.
- README.md: features row reworded, no version claimed.
- CHANGELOG.md: `[Unreleased]` intro sentence plus `### Changed` (before `### Fixed`) with two bullets.

## Verification (observed)
- `node --test tests/fable-tier.test.cjs`: pass 1, fail 0 (run after the source commit and again after the build commit).
- Stale-ref scan (python3, excluding dist/.planning/.git/node_modules): only CHANGELOG.md matches `claude-fable-5-1` (the new entry's own history mention).
- Added-line dash scan: none.
- `fable.mode|fable.until` count in workflows/settings.md: 0.
- Clean tree, then `node bin/build-bm.cjs --check`: PASS, exit 0.
- dist/bm model-catalog.json contains `claude-fable-5-2` (4 occurrences).

## Deviations from Plan
None. No version bump, no tag, no sdk/dist change.

## Self-Check: PASSED
Commits 8413c9e and ee1d11d exist; the tree was clean after the build commit.

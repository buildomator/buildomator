---
status: complete
---

# Quick 261222-tf7: Release 5.2.0

Cut and published plugin release 5.2.0, superseding 5.1.1 of 2026-12-10.

## What shipped

| Item | Origin | State before this release |
|---|---|---|
| Build vs adopt verdict gate, all three verdicts logged to PROJECT.md Key Decisions | quick 261212-x0u | pushed at 71fcd2c, never released |
| Research fan-out cap behind `workflow.research_concurrency` | quick 261221-1ol | unpushed |
| Stage-banner brand token GSD to BM | quick 261222-ot0, then 261222-t78 | unpushed |

Minor rather than patch: a new config key and a new interactive gate are added
behaviour, and nothing breaks.

## Version surfaces

Three fields moved, all single-sourced by `bin/build-bm.cjs` from
`.claude-plugin/plugin.json`: that file plus the two `marketplace.json` plugin
entries, since the `gsd` and `bm` plugins each carry their own version.
`package.json` (2.45.0) and `sdk/package.json` (1.50.0-canary.0) are separate
version lines and were deliberately left alone.

## Gates

- `check-version-alignment.cjs`: PASS. plugin 5.2.0, dist/bm manifest 5.2.0,
  milestone v5.3. Major 5 against major 5, so no STATE.md milestone edit owed.
- `node bin/build-bm.cjs --check`: PASS on a clean tree.
- `version-alignment`, `banner-brand`, `bm-parity`, `build-bm-drift`: exit 0,
  each run per file with timeout and the absolute node 22 path.
- README already carries the `workflow.research_concurrency` features row. The
  other two items change existing behaviour, so no further row was owed.

## Known red, not a regression

`tests/version-command.test.cjs` exits 1 with two failures (a missing
`effort: low` line and a repo-target assertion in `skills/version/SKILL.md`).
Verified identical at the pre-release commit 87ab8d4 via `git archive`, and no
CI workflow references the file. Pre-existing, left alone, worth its own task.

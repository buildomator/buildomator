---
quick_id: 261223-5rl
slug: release-5-3-0
date: 2026-12-23
status: complete
commits:
  - 76bda89
  - 80830aa
---

# Summary: release 5.3.0

Published at https://github.com/buildomator/buildomator/releases/tag/v5.3.0

## Scope

Three strands, all from this session:

- The HANDOFF.json lifecycle (261223-3xy and 261223-4rf). Five defects in
  total: automatic checkpoints clobbering a deliberate pause, a finished or
  week-old checkpoint commanding an unattended resume, finished checkpoints
  being created at all, `checkpoint.clear` writing instead of clearing, and a
  positionless pause that could wedge the file.
- The CLI rename from `gsd-tools.cjs` to `bm-tools.cjs` (261223-4hw), with the
  old name kept as a permanent alias.
- The hook and CLI message rebrand from GSD to BM.

Minor rather than patch: the CLI gained a new primary name and the checkpoint
gained new write guards. The old name keeps working and nothing is broken.

## Version surfaces

`.claude-plugin/plugin.json` 5.2.0 to 5.3.0, with `build-bm` syncing both
`marketplace.json` entries (the `gsd` and `bm` plugins each carry their own)
and the `dist/bm` manifest. `package.json` (2.45.0) and `sdk/package.json`
(1.50.0-canary.0) are separate version lines and were left untouched.

Plugin 5.3.0 and milestone v5.3 now match exactly rather than only by major,
so no STATE.md milestone bump was owed.

## Gates

| Gate | Result |
|---|---|
| `check-version-alignment.cjs` | PASS, plugin 5.3.0 / dist/bm 5.3.0 / milestone v5.3 |
| `build-bm --check`, clean tree | PASS |
| `version-alignment` | exit 0 |
| `checkpoint-write-guards` | 25/25 |
| `session-start-skip-trivial-handoff` | 14/14 |
| `bm-tools-alias` | 8/8 |
| `hook-node-resolution` | 8/8 |
| `bm-parity`, `build-bm-drift`, `banner-brand` | exit 0 |
| Release notes | no dashes, no banned word |

One red, unchanged: `tests/version-command.test.cjs` exits 1 with the same 2
assertions about `skills/version/SKILL.md` that were failing before this
session. No CI workflow references it.

## Published

`git push origin master` moved `c623cd8..80830aa`, 11 commits. Tag `v5.3.0`
pushed. GitHub Release created and verified: not a draft, not a prerelease,
and `gh release list` reports it as the latest, which matters because the
website bakes `/releases/latest` at build time.

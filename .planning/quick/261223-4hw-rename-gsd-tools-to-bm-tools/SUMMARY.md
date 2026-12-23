---
quick_id: 261223-4hw
slug: rename-gsd-tools-to-bm-tools
date: 2026-12-23
status: complete
commits:
  - 3d4e5a8
  - 4690b38
---

# Summary: rename gsd-tools.cjs to bm-tools.cjs

The CLI was still called `gsd-tools.cjs`, so every workflow, skill, agent and
doc that printed a command for the user to run printed the old brand. Same gap
as the stage banners in 5.2.0: the rebrand renamed the commands and the
`bm-sdk` launcher but never this one.

## What changed

`bin/bm-tools.cjs` is the CLI. `bin/gsd-tools.cjs` stays as a thin alias that
requires it, and is not going away: the old name is baked into the hook
commands inside every installed plugin cache, into user scripts, and into the
SDK's path resolution. The alias works because `bm-tools.cjs` is a pure CLI
that reads `process.argv` and calls `main()` on load, exporting nothing, so
requiring it runs it with argv untouched. That covers the hook dispatch form,
which splices the script path into `argv[1]` before requiring.

170 references rewritten across 69 files in `bin`, `hooks`, `workflows`,
`skills`, `agents`, `references`, `templates`, `docs`, `mcp`, `migrations`,
`.github` and the top-level docs.

Left alone on purpose:

- `.planning/` history and CHANGELOG history, which record what the file was
  called at the time.
- The three mentions of the pre-plugin legacy layout at
  `get-shit-done/bin/gsd-tools.cjs`, which really did ship that name.
- `sdk/`, which resolves the CJS tool by path and keeps working through the
  alias. 85 files under `sdk/src` mention the old name, including the module
  `sdk/src/gsd-tools.ts` and golden fixtures with 41 occurrences in one file.
  None of that is user-facing and the golden suite already carries known
  pre-existing failures, so renaming it is churn with real regression risk.
- `tests/`, whose 47 files now exercise the alias path continuously.

## The one real hazard, and how it was caught

The hook resolver needed more than a rename. Its stale-path fallback walks
OTHER cached plugin versions, and a version cached before this rename has only
`gsd-tools.cjs` while one cached after has only `bm-tools.cjs`. Probing a
single name would silently find nothing and the hook would no-op rather than
fail. Each candidate version now probes both names, and the stale-path notice
moved from an index comparison to a root-prefix test so the alias at the live
root is not misreported as stale.

`tests/hook-node-resolution.test.cjs` caught this unprompted: it plants a fake
`gsd-tools.cjs` in a fake cache, and went 6/8 red on the single-name resolver
before returning to 8/8.

A second hazard surfaced from the build rather than a test: `build-bm` builds
from `git ls-files`, and the newly created alias was untracked, so the first
`dist/bm` build omitted it entirely. Staged, rebuilt, verified present and
runnable in `dist/bm`.

## Verification

- New gate `tests/bm-tools-alias.test.cjs`, 8/8: both names produce identical
  stdout and exit status across four read-only commands and an unknown-command
  failure, the alias stays a shim rather than a fork, and every
  tool-dispatching hook command probes both names. Registered in the
  `drift-detectors` CI job.
- `state json` reports a `last_updated` computed at read time, so the parity
  comparison normalizes ISO timestamps rather than dropping the command.
  Confirmed it is read-time only: STATE.md on disk was unchanged after the
  probe.
- 87 test files green: the full CI subset plus every test mentioning the tool.
- `build-bm --check` PASS on a clean tree. `hooks.json` parses, 19 entries.
  `check-drift.yml` parses, 14 jobs.
- Changes to the CLI file itself are name-only: 1585 lines before and after,
  verified by diffing `HEAD:bin/gsd-tools.cjs` against `bin/bm-tools.cjs`.

Pre-existing em-dashes inside `bm-tools.cjs` comments were left as they are.
They show up as added lines only because the file is a rename.

---
task: sdk-dist-currency-gate
created: 2026-12-26
status: complete
---

# Quick Task: gate that committed sdk/dist is the build of committed sdk/src

## Problem

`sdk/dist` is a build artifact that lives in git. `build-bm --check`
structurally cannot see when it goes stale: it builds `dist/bm` from
`git ls-files`, so a stale `sdk/dist` is copied into both the committed
`dist/bm` and the fresh comparison build. Both sides agree and both are
wrong.

Not hypothetical. Commit `1de3d58` (the ROADMAP progress-row writer fix)
changed `sdk/src/query/helpers.ts` and
`sdk/src/query/roadmap-update-plan-progress.ts` and never rebuilt, so the
SDK half of that fix shipped dead while a local `build-bm --check`
reported PASS. Only CI caught it, because the drift workflow happens to
run `npm --prefix sdk run build` before the check.

## Tasks

1. Add `tests/sdk-dist-current.test.cjs`: build `sdk/src` and compare the
   result against the committed `sdk/dist`, then restore the tree.
2. Split the CI install-and-build step so the gate runs before the build,
   and its precise message lands ahead of the generic drift failure.
3. Rebuild the stale `sdk/dist` that is currently committed.

## Design constraints

- Skip loudly, never silently, when `sdk/node_modules` is absent. A gate
  that quietly skips in CI is the failure mode being fixed.
- Refuse to run on a dirty `sdk/dist` rather than building over it. The
  restore step is only safe if nothing of the user's is at risk.
- Floor the file count so an empty or mis-rooted tree cannot pass
  vacuously.
- Assert a postcondition that the tree is as clean as it was found.

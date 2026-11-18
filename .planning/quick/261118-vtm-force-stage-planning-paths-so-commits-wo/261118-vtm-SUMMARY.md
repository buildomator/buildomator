---
phase: quick-261118-vtm
plan: 01
completed: 2026-11-18
---

# Quick 261118-vtm Summary

Commits now land in repos that gitignore `/.planning/` while tracking files there, through the SDK handler, the CJS twin and `workflows/quick.md`.

## Changes
- `sdk/src/query/commit.ts`: new exported `stagePaths(cwd, scope, paths)`. Plain `git add --` first, and on a non-zero exit one retry with `-f` (explicit paths) or `-u` (directory default). Used by `commit()` and `commitToSubrepo()`.
- `bin/lib/commands.cjs`: `stagePathsRetry` with the same semantics, used in `cmdCommit` and `cmdCommitToSubrepo`. Retry failure writes one stderr warning; JSON output shape unchanged. The `skipped_gitignored` gate now also requires `git ls-files -- .planning/` to be empty.
- `workflows/quick.md`: `git add -f` at the four sites, one why-comment at step 5.6.
- Tests: four new vitest cases in `sdk/src/query/commit.test.ts`, new `tests/gitignored-planning-staging.test.cjs` (A, B, C).
- Regenerated `sdk/dist` and `dist/bm`.

Commits: d19bb24 (fix), then a follow-up regenerating dist/bm after the new test file became tracked (the first drift check failed with "missing from dist/bm: tests/gitignored-planning-staging.test.cjs").

## Evidence
Pre-fix (SDK), `npx vitest run --project unit src/query/commit.test.ts`:
- FAIL commits a tracked modification and a new untracked file named explicitly: `expected false to be true` at `data.committed`
- FAIL does not force a directory default scope: `expected false to be true` at `data.committed`
- pass: failure-shape test and --respect-staged test (28 passed, 2 failed)

Post-fix (SDK): `Tests 30 passed (30)`.

Pre-fix (CJS), `node --test tests/gitignored-planning-staging.test.cjs`: `# pass 1`, `# fail 2` (A and C failed at the skipped_gitignored bail; B, the opt-out, passed).
Post-fix (CJS): `# pass 3`, `# fail 0`. The opt-out test passed both before and after the gate narrowing.

Other gates: `npm run test:unit` in sdk: 134 files, 2057 tests passed. `tests/bm-parity.test.cjs` pass 1 fail 0. `tests/build-bm-drift.test.cjs` pass 1 fail 0.
`npm run check:bm-drift` on the clean tree: `bm drift check: PASS (committed dist/bm matches a fresh build).`
Dash gate (python regex on added lines, excluding generated dist): exit 0; proven to exit 1 on a known-bad line. `canon` gate: 0 on the diff, 1 on a known-bad line.

## Deviations
None to the design. Note: the style gates exclude regenerated `dist/bm` and `sdk/dist` (generated copies of the source already gated).

## Not verified
The retry-failure stderr warning in the CJS twin has no dedicated test.

---
task: sdk-dist-currency-gate
created: 2026-12-26
completed: 2026-12-26
status: complete
---

# Summary: sdk/dist currency gate

## What shipped

`tests/sdk-dist-current.test.cjs` does what the CI drift workflow does
without leaving the tree changed: it refuses to run on a dirty `sdk/dist`,
runs `npm --prefix sdk run build`, compares with
`git status --porcelain -- sdk/dist`, and restores with
`git checkout -- sdk/dist` in a `finally`.

`.github/workflows/check-drift.yml` splits the old combined install and
build step into three, so the gate runs between them and its message lands
before the generic drift failure.

The stale `sdk/dist` that prompted this was rebuilt: 8 files, confirmed to
carry `findProgressRow`, `progressColumnMap`, `splitTableRow`,
`phaseCellMatches` and the `row_updated` reporting that had shipped dead.

## Commits

- `b14ad01` build(sdk): rebuild sdk/dist for the progress-row writer fix
- `038d63a` chore: regenerate dist/bm for the sdk/dist rebuild
- `afe2126` test(sdk): gate that committed sdk/dist is the build of committed sdk/src
- `8f87cde` chore: regenerate dist/bm for the sdk/dist currency gate

## Verification

Five checks, all green on a current tree, exit 0: the file floor, the clean
precondition, the build running, the comparison, and the postcondition.

Proven red by appending one comment line to `sdk/src/query/helpers.ts`. The
gate named `M sdk/dist/query/helpers.js` and `M sdk/dist/query/helpers.js.map`
and still left the tree clean. Source restored from a scratchpad backup.

CI run 52006170654 on `8f87cde`: overall success, with the gate printing all
five `ok` lines, so it ran rather than skipping.

The sdk build was checked for determinism: a second build produced zero
changes. It takes about 6.2 seconds.

## Note on process

These artifacts were written after the fact, on 2026-12-26, during the
following task. The work itself was committed and pushed earlier the same
day without them.

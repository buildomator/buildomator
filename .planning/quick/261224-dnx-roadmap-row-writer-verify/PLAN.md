---
task: Fix the ROADMAP progress-table row writer and promote verify-then-report
status: in-progress
---

# Quick Task 261224-dnx

## Problem

`roadmap.update-plan-progress` ticks the plan checkbox and rewrites the
progress-table row in one call. The checkbox half has shared grammar helpers in
`core.cjs` and five bug fixes worth of tests. The row half is an inline
positional regex with no helper and no test, and it reports `updated: true`
whether or not it matched.

Four realistic row shapes reproduce the reported symptom (box ticked, row
untouched, success reported): a `Phase ` prefix, bold wrapping, a 3 column
table, a 6 column table.

## Tasks

1. `progressTableRow()` grammar helper in `bin/lib/core.cjs`, beside
   `planRowPattern` and `phaseChecklistBullet`.
2. `replaceOrMiss()` in `bin/lib/core.cjs`: run a replace, report whether it bit.
3. `roadmap.cjs`: use both, locate columns from the table header instead of
   hardcoding widths 4 and 5, report `row_updated` and a reason on a miss.
4. Mirror into `sdk/src/query/roadmap-update-plan-progress.ts`.
5. Verify the hardcoded `roadmap_updated` / `milestones_updated` claims in
   `phase.cjs` and `milestone.cjs`.
6. Round-trip gate: push each template's own sample through the writer that
   mutates it, assert it changed.

## Out of scope

Resolving a `TBD` denominator at plan time.

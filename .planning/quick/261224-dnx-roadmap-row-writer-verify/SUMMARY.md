---
task: Fix the ROADMAP progress-table row writer and promote verify-then-report
status: complete
date: 2026-12-24
commits: [1de3d58, f8e9812]
---

# Summary 261224-dnx

## What was wrong

`roadmap update-plan-progress` ticks a phase's plan checkboxes and rewrites its
progress-table row inside one lock and one write. Nothing else in the executor
touches ROADMAP.md, so the reported symptom (box ticked, row still reading
`0/TBD, Not started`) could not be a half-finished update or a timing gap. One
of the two edits matched and the other silently missed.

Two independent causes, both in the row half:

- the row pattern anchored on the phase number opening the first cell, so
  `| Phase 5 |` and `| **5. Ground** |` missed;
- the cell handler branched on `cells.length === 5` and `=== 4` only, so a 3 or
  6 column table fell through and reassembled the row untouched.

Both were invisible because `String.replace` no-ops in silence, the `if/else if`
has no final branch, and the function returned `updated: true` unconditionally.

## Root cause

The checkbox half and the row half are the same write, but only one was treated
as a parser. The checkbox half has shared grammar helpers in `core.cjs`
(`planRowPattern`, `phaseChecklistBullet`) hardened across #5063, #5064, #5542,
#5543 and #5545, each leaving a test behind. The row half never got a helper, a
test, or a way to report a miss. Underneath that: the table is LLM-authored
markdown from a prose template, addressed by column index, with no grammar
shared between producer and consumer.

## What changed

- `core.cjs`: `progressTableRow`, `phaseCellMatches`, `splitTableRow`,
  `markdownTableHeader` and `replaceOrMiss`, beside the checkbox siblings.
- `roadmap.cjs`: `findProgressRow` walks every markdown table, qualifies one by
  a header carrying Plans and Status, and matches the cell under the Phase
  column (first column when the header does not name one). Column positions come
  from the header. A miss returns `row_updated: false` with a reason and warns on
  stderr.
- `phase.cjs`: `updateRoadmapAfterPhaseRemoval` returns whether it changed
  anything, so `roadmap_updated` reports rather than asserts.
- `sdk/src/query/helpers.ts` and `roadmap-update-plan-progress.ts`: the twin
  carried both defects line for line and is mirrored.

## Inventory of the wider class

Of the 8 success-report sites in `bin/lib`: 1 real defect (roadmap), 1 genuine
unverified claim now fixed (phase remove), 1 already correct (`state.cjs` field
replace, which reports `updated: false` with a reason, like
`requirements.mark-complete`), and 5 not applicable because they are
object-model or unconditional writes, not pattern replaces. The class is
smaller than the raw count of 50 `.replace()` calls suggested.

## Checks

- `tests/roadmap-progress-row.test.cjs`: 13 checks, green. Proven red first:
  12 of 13 fail against HEAD's writer in a `git archive` scratch copy. The one
  that passes on the old code is the control (template shape, no `row_updated`
  assertion).
- Two of the 13 are round trips that push the shipped template's own progress
  tables through the writer, so producer and consumer drift fails in CI.
- Registered in `.github/workflows/check-drift.yml` (14 jobs, 1 registration).
- SDK: `tsc --noEmit` clean, `roadmap-update-plan-progress.test.ts` 11/11.
- `build-bm --check` PASS on a clean tree.
- 0 em-dashes, 0 en-dashes, 0 banned word across 313 added lines.

## Still open

Resolving a `TBD` denominator at plan time, deliberately out of scope: a phase
whose row reads `0/TBD` only gets a real denominator once a plan completes and
this writer runs.

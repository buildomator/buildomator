---
phase: 20-adopt-the-composite-that-already-exists
plan: 06
subsystem: build, ci, documentation
tags: [dist-bm, drift-gate, ci, adoption-record]
requires: [20-01, 20-02, 20-03, 20-04, 20-05]
provides:
  - dist/bm regenerated once and committed, drift gate PASS on a clean tree
  - config-gates-adoption test wired into the drift-detectors CI job
  - 20-ADOPTION-RECORD.md (criteria 1, 3, 4 and 5 evidence)
affects: [phase 21, phase 22]
key-files:
  created: [.planning/phases/20-adopt-the-composite-that-already-exists/20-ADOPTION-RECORD.md]
  modified: [dist/bm, .github/workflows/check-drift.yml]
key-decisions:
  - "Adoption test runs in the drift-detectors job, which already drives the committed sdk/dist (craft-skill parity test does the same), so no extra sdk build step"
  - "Record lists five check auto-mode call sites, not four (chain.md found by grep)"
requirements-completed: [CALL-01, CALL-02, CALL-03]
duration: ~25min
completed: 2026-11-14
---

# Phase 20 Plan 06: Regenerate, gate, CI and adoption record Summary

`dist/bm` was regenerated once and committed (8d13231), the drift gate passes on a clean tree and fails on a planted byte, the adoption test runs in CI, and the record is written with re-measured numbers (24 live calls become 8).

## Commits

- 8d13231 chore(20-06): regenerate dist/bm with composite adoption
- d8aadac ci(20-06): run the config gate adoption test in drift detectors
- the record and this summary are committed in the final docs commit

## Sweep (observed exit codes)

| Command | Exit |
|---|---|
| `node bin/build-bm.cjs --check` (clean tree, after dist commit) | 0, PASS |
| `node tests/config-gates-adoption.test.cjs` (about 62 s wall) | 0, "all checks passed" |
| `tests/code-fixer-worktree-gate.test.cjs` | 0 |
| `tests/housekeeping-prompt-reduction.test.cjs` | 0 |
| `tests/coverage-gate-autoheal.test.cjs` | 0 |
| `tests/auto-advance-context-aware.test.cjs` | 0 |
| `tests/gap-auto-routing.test.cjs` | 0 |
| `tests/execute-phase-resume-gaps.test.cjs` | 0 |
| `tests/build-bm-drift.test.cjs`, `tests/bm-parity.test.cjs` | 0, 0 |
| `cd sdk && npx vitest run --project unit src/query/config-gates.test.ts` | 0, 4 passed |
| dash gate over `git diff cd387ef..HEAD` (python3, chr 8212/8211), with and without dist/bm | 0, 0 bad added lines |
| `git diff --exit-code cd387ef..HEAD` over the 12 carved out files | 0 |
| CI step shape check | `step shape ok` |

Generated copies: `check.config-gates` count in dist/bm is plan-phase 2 and 1 each for autonomous, execute-phase, code-review, verify-work, quick, bm-executor, matching source. `dist/bm/agents/bm-code-fixer.md` still has 2 `config-get workflow.use_worktrees`. The `check.config-gates` line in `quick.md` is identical between source and dist (diff empty), so the namespace transform did not touch it.

## Negative control 10 (planted byte in dist/bm)

Appended one space to `dist/bm/workflows/quick.md`. `node bin/build-bm.cjs --check` printed `bm drift check: FAIL` and `differs: workflows/quick.md`. `git checkout -- dist/bm` restored it, `--check` printed PASS and `git status --porcelain` was empty.

## Criterion 5 checks (against cd387ef)

1. `git diff --exit-code ... command-static-catalog-foundation.ts sdk/src/config.ts`: exit 0, no change.
2. `git diff --name-only ... sdk/src/query/`: exactly `config-gates.test.ts` and `config-gates.ts`.
3. `sdk/src/config.ts` unchanged, so `CONFIG_DEFAULTS` gained no key (covered by check 1).

## CI placement

Added to the `drift-detectors` job next to `workflow-spawn-model`. That job already runs `craft-skill-sdk-parity`, which drives the committed `sdk/dist/cli.js`, and `sdk/dist` is git-tracked, so `bin/bm-sdk` works there without a build step. This is inferred from the job's existing steps and the tracked `sdk/dist`; the workflow itself was not executed on GitHub from here.

## Measured numbers

Re-measured from `git show cd387ef:<path>` vs the tree: plan-phase 8 to 2, autonomous 4 to 1, execute-phase 4 to 1, code-review 2 to 1, verify-work 2 to 1, quick 2 to 1, bm-executor 2 to 1, total 24 to 8. No discrepancy against the plan. Full arithmetic in `20-ADOPTION-RECORD.md`. Runtime reach (18 to 7 always-run, 1.2 s; 24 to 8, 1.8 s) is derived from the 110 ms per spawn memory figure, not timed on a live run.

## Deviations from Plan

**1. [Minor] Five `check auto-mode` call sites, not four**
- **Found during:** Task 3
- **Issue:** the plan names four sites; grep also finds `workflows/discuss-phase/modes/chain.md` line 32.
- **Fix:** record lists all five.
- **Cost if wrong:** a later fix pass that used the list of four would miss chain.md.

**2. [Minor] Record lists `quick.md` USE_WORKTREES cross-block reads at lines 607 and 637** (the plan said 604 and 634); line numbers shifted by the adoption edit.
- **Cost if wrong:** none.

## Reported items carried by the record

- `auto_advance` absent now resolves to `true` in the executor (user decision 2026-11-14); this repository has no key set, so it takes effect here.
- Known follow-up, not fixed: `check.config-gates` defaults `auto_advance` to `true` while `check.auto-mode` defaults to `false`; `check-auto-mode.ts` untouched.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Record and CI step present; commits 8d13231 and d8aadac exist in git log.

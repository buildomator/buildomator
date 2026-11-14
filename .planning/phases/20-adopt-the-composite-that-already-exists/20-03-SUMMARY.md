---
phase: 20-adopt-the-composite-that-already-exists
plan: 03
subsystem: workflows
tags: [check.config-gates, execute-phase, autonomous]
requires: [20-01]
provides:
  - execute-phase.md and autonomous.md each read gates through one check.config-gates call instead of four config-get calls
affects: [20-06]
key-files:
  modified: [workflows/execute-phase.md, workflows/autonomous.md]
key-decisions:
  - "USE_WORKTREES stays a real shell variable fed by jq -r .use_worktrees with a ${USE_WORKTREES:-true} default"
  - "autonomous fetches inside the per phase block, next to init.phase-op, so each loop iteration re-reads the gates"
requirements-completed: [CALL-01, CALL-02]
duration: ~20min
completed: 2026-11-14
---

# Phase 20 Plan 03: execute-phase and autonomous adoption Summary

Both orchestrators now make 1 `check.config-gates` call where they made 4 `config-get` calls each (8 to 2).

## Commits

- 0d15409 feat(20-03): fetch gates once in execute-phase
- 210699d feat(20-03): fetch gates once per phase in autonomous

## Net line delta vs phase base (git diff --numstat cd387ef)

- workflows/execute-phase.md: +16 / -21 (5 lines shorter)
- workflows/autonomous.md: +14 / -26 (12 lines shorter)

## Locality

- execute-phase.md: the fetch is the first line of the runtime block and the only shell read of `USE_WORKTREES` (the codex fail-closed `if`, byte-unchanged with its `exit 1`) is two lines below it in that block. Every later reference is prose or the different variable `USE_WORKTREES_FOR_PLAN`. This is the same situation as the old `config-get` assignment.
- autonomous.md: no shell read of a composite value at all; zero `jq`. The fetch sits in the smart discuss block that already holds the per phase `init.phase-op` read, so every iteration re-fetches.

## Verification (observed)

- Behavior of the extraction: empty `GATES` gives `true`; `{"use_worktrees":false}` gives `false`.
- tests/execute-phase-resume-gaps, gap-auto-routing, worktree-safety, housekeeping-prompt-reduction: all exit 0.
- tests/config-gates-adoption.test.cjs: both files show 1 composite fetch, no per-key covered read, fallback sentence present, shell reads share a block with a fetch (all ok).
- Pinned dash gate: 0 bad added lines in both. Hygiene gate: 0 planning identifiers in both. Added jq `//` defaults: 0.
- Old variable names (CONTEXT_WINDOW, SECURITY_CFG, CODE_REVIEW_ENABLED, SKIP_DISCUSS, UI_PHASE_CFG, UI_REVIEW_CFG): 0 occurrences. `check auto-mode --pick active` still 2 in execute-phase.
- Cue counts: execute-phase 4 re-run clauses (security, code review, 2 prompt templates); autonomous 6 cues, all with the re-run clause.

## Deviations from Plan

**1. [Rule 3 - Gate false positives] CUE COVERAGE GATE flags two non-consumer lines**
- execute-phase.md line 1248 is the step tag `<step name="code_review_gate">` (the name contains `code_review`); the real consumer 6 lines below is cued.
- autonomous.md line 771 is a success-criteria checklist line naming the dotted config keys `workflow.ui_phase`, not a reader of the value.
- **Cost if wrong:** none; no value is read from either line.

**2. Pre-existing em-dashes on touched lines replaced** (DASH ON A TOUCHED LINE rule): execute-phase `When context_window < 200000 ...` line, and the verifier prompt line `(User decisions ...)`; autonomous `Skip discuss entirely ...` line.

**3. Cue placement for fenced prompt templates:** the `context_window` template expressions sit in fenced blocks, so the cue was appended to the existing prose line above each block (no new lines).

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Both workflow files present; commits 0d15409 and 210699d present in git log.

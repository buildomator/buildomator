---
phase: 20-adopt-the-composite-that-already-exists
plan: 02
subsystem: workflows
tags: [check.config-gates, plan-phase]
requires: [20-01]
provides:
  - plan-phase.md reads gates through two check.config-gates calls instead of eight config-get calls
affects: [20-06]
key-files:
  modified: [workflows/plan-phase.md]
key-decisions:
  - "Two fetches, not one: the blocking coverage gate runs in its own bash invocation, so it carries a guarded fetch of its own"
requirements-completed: [CALL-01, CALL-02]
duration: ~15min
completed: 2026-11-14
---

# Phase 20 Plan 02: plan-phase adoption Summary

`workflows/plan-phase.md` now makes 2 `check.config-gates` calls where it made 8 `config-get` calls; net 22 insertions, 32 deletions (10 lines shorter than the phase base).

## Commits

- 647b524 feat(20-02): fetch gates once in plan-phase Initialize
- 3cd1950 feat(20-02): feed the coverage gate from the composite

## Why 2 and not 1

Seven consumers are read by the orchestrating LLM from the JSON echoed in Initialize, so one fetch serves them. The eighth is a blocking shell gate about 1,450 lines lower in its own fenced block. A shell variable does not survive between bash invocations, so that block resolves its own value with the guarded form (`[ -z "$GATES" ] && GATES=$(...)`), kept so a user who set `context_coverage_gate: false` is not blocked.

## Verification (observed)

- Adoption test for plan-phase.md: 2 composite fetches, no per-key read of a covered key, fallback sentence present, shell reads share a block with a fetch (all ok).
- coverage-gate-autoheal, auto-advance-context-aware, housekeeping-prompt-reduction tests: exit 0.
- CUE COVERAGE GATE: `uncued far consumers: 0`. Initially flagged two lines (361, 621); added short cues.
- Dash gate: 0 bad added lines. Added-jq-default check: 0, `// "` count still 1.
- Behavior of the gate block, run by hand: GATES with `"context_coverage_gate":false` gives `false` with no refetch; empty GATES and unreachable SDK gives `true`; empty GATES with real SDK refetches and gives `true` (project default).
- Old UI/security/discuss shell variable names: 0 occurrences. `check auto-mode --pick active` untouched.

## Deviations from Plan

**1. [Rule 3 - Gate false positive] Hygiene gate reports 1 hit**
- **Found during:** Task 1
- **Issue:** The `context_window >= 500000` prose line had to be renamed, which makes the whole line "added". It contains pre-existing text "Phase 7 ... Phase 2" so the `Phase\s*\d` pattern matches. No identifier was introduced.
- **Fix:** none; the text is pre-existing product prose.
- **Cost if wrong:** none, a gate-strictness artifact only.

**2. [Minor] GATE_CFG line count is 2, not 3**
- The assignment and the `${GATE_CFG:-true}` guard share one line (SHAPE-JQ-LOCAL), so `grep -c` gives 2 lines for 3 occurrences.

**3. Cue placement**
- The skip-condition blockquotes for the security and UI gates were rewritten to carry the cue directly, rather than adding a separate line; two extra inline cues added on the AskUserQuestion line and the UI-SPEC condition to satisfy the distance gate.

Cost if wrong for all: a cue wording nit; no value changes.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

workflows/plan-phase.md present; commits 647b524 and 3cd1950 present in git log.

---
phase: 20-adopt-the-composite-that-already-exists
plan: 05
subsystem: workflows
tags: [check.config-gates, verify-work, bm-executor, auto_advance]
requires: [20-01]
provides:
  - verify-work.md and bm-executor.md each read gates through one check.config-gates call instead of two config-get calls, with no jq added
affects: [20-06]
key-files:
  modified: [workflows/verify-work.md, agents/bm-executor.md]
key-decisions:
  - "auto_advance absent now resolves to true (composite default) in the executor; user decision 2026-11-14"
  - "empty GATES in the executor defaults auto_advance and auto_chain_active to false (fail-safe)"
requirements-completed: [CALL-01, CALL-02]
duration: ~10min
completed: 2026-11-14
---

# Phase 20 Plan 05: verify-work and bm-executor adoption Summary

Four covered `config-get` calls became two `check.config-gates` calls, one per file. Both files still contain zero `jq`.

## Commits

- d592df6 feat(20-05): fetch gates once in verify-work
- d58aaac feat(20-05): fetch gates once in bm-executor and default auto_advance to the composite value

## Deliberate value change: auto_advance

1. An absent `workflow.auto_advance` previously resolved to `false` in the executor (inline `|| echo "false"`). It now resolves to `true` (the composite default).
2. In practice: a project that never set the key now gets `checkpoint:human-verify` auto approved and `checkpoint:decision` auto selecting the first option. The carve outs are unchanged: `gate="blocking-human"` and package legitimacy checkpoints are never auto approved, and `checkpoint:human-action` still stops.
3. This repository has no `auto_advance` key in `.planning/config.json` (grep count 0), so the change takes effect here immediately.
4. It is the user's decision of 2026-11-14: the composite is the correct side, the inline fallback is the stale side. No `false` fallback was reintroduced for the absent-key case.

Fail-safe direction: when the query itself fails (empty `GATES`), the executor uses `auto_advance` false and `auto_chain_active` false, so a transient failure keeps a human in the loop. This differs on purpose from the composite default, which governs only the absent-key case.

## Finding: composite divergence (not fixed)

`check.config-gates` defaults `auto_advance` to true while `check.auto-mode` still defaults it to false. For a project with no key set, the executor can automate while orchestrator gates that read `check auto-mode --pick active` believe automation is off. `sdk/src/query/check-auto-mode.ts` and its four call sites were left untouched (verified with a diff pinned to cd387ef). Resolution belongs to a later phase; to be recorded by 20-06.

## Net line delta vs phase base (git diff --numstat cd387ef)

- workflows/verify-work.md: +7 / -6 (net +1)
- agents/bm-executor.md: +6 / -5 (net +1)

## Locality

- verify-work.md: prose consumers only, so one fetch is correct at any distance. The security advisory consumer sits about 345 lines below the fetch, so it carries a re-fetch cue ("assume true only if the query itself fails"), not an "if GATES is empty" default.
- bm-executor.md: prose consumers only, both within sight of the fetch, so no cue is needed.

## Verification (observed)

- Live composite call (`node sdk/dist/cli.js query check.config-gates`) returns `ui_phase` true, `security_enforcement` true, `auto_advance` true, `auto_chain_active` false, so the key names used are correct.
- tests/auto-advance-context-aware and tests/checkpoint-status-aware exit 0.
- tests/config-gates-adoption.test.cjs: "all checks passed" (all 7 files green).
- Cue coverage gate (run from a scratchpad copy of the recorded gate): 0 uncued far consumers for both files. Pinned dash gate and product hygiene check: 0 for both files.
- Counts: jq 0 in both; UI_PHASE_FLAG, SECURITY_CFG, AUTO_CHAIN, AUTO_CFG and `echo "false"` 0 in both.
- check-auto-mode.ts and discuss-phase-assumptions.md unchanged against cd387ef.
- dist/bm not rebuilt (20-06 owns it).

## Deviations from Plan

None. The three `SECURITY_CFG` conditions keep their polarity; the first-listed one carries the cue inline.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Commits d592df6 and d58aaac present; both files modified.

---
phase: 20-adopt-the-composite-that-already-exists
plan: 04
subsystem: workflows
tags: [check.config-gates, code-review, quick]
requires: [20-01]
provides:
  - code-review.md and quick.md each read gates through one check.config-gates call instead of two config-get calls, with no jq added
affects: [20-06]
key-files:
  modified: [workflows/code-review.md, workflows/quick.md]
key-decisions:
  - "quick.md extracts use_worktrees with a case match, not jq, so a missing jq can never turn a configured false into true"
  - "code-review.md extracts code_review_depth with sed in the same fenced block as the fetch"
requirements-completed: [CALL-01, CALL-02]
duration: ~15min
completed: 2026-11-14
---

# Phase 20 Plan 04: code-review and quick adoption Summary

Both files now make 1 `check.config-gates` call where they made 2 `config-get` calls each (4 to 2), and both still contain zero `jq`.

## Commits

- fd82678 feat(20-04): fetch gates once in code-review
- 29a9f05 feat(20-04): fetch gates once in quick

## Net line delta vs phase base (git diff --numstat cd387ef)

- workflows/quick.md: +5 / -6
- workflows/code-review.md: +17 / -18 (mostly the relocated step; net 1 shorter)

## Step swap in code-review.md

`resolve_depth` now precedes `check_config_gate`. The depth value is read by shell, so it must be extracted in the same fenced block as the fetch. The enable value is read in prose from the echoed JSON, which only works if the fetch already happened. One fetch serves both only when the shell consumer comes first. `resolve_depth` has no side effect beyond computing a string and no test pins the order.

## Departure from research rewrite rule 2

Research listed only execute-phase and plan-phase as shell consumers. quick.md also branches on `USE_WORKTREES` in real shell `if` statements and has no jq. With jq missing, a configured `use_worktrees: false` would become `true` and agents would write the main checkout. So quick.md uses the dependency free `case` shape. The `if [ "${USE_WORKTREES}" ...` lines and template expressions are byte-unchanged.

## M2 note

An absent `workflow.code_review_depth` used to resolve to empty and now resolves to `standard` in the composite. No effective change, since `${CONFIG_DEPTH:-standard}` is kept.

## Token note for quick.md

In default mode quick.md made one covered call and now makes one composite call printing about 601 bytes instead of one word, so the byte delta there is slightly negative. The gain is realised under full mode, where two calls become one.

## Verification (observed)

- Depth extraction: `"deep"` gives deep; `""` gives standard; empty GATES gives standard; a mistyped key (`code_review_dept`) gives standard.
- use_worktrees extraction against a mktemp fixture with `use_worktrees:false`: real composite output contains `"use_worktrees":false`, extraction gives `false`; empty GATES gives `true`; `true` config gives `true`.
- tests/ultracode-signal, worktree-safety, mktemp-portable: exit 0.
- tests/config-gates-adoption: both files show 1 fetch, no per-key covered read, fallback sentence present, shell reads share a block with a fetch (ok). Remaining FAILs in that test are other plans' files (verify-work.md, bm-executor.md), not in scope here.
- jq count 0 in both; CODE_REVIEW_ENABLED count 0 in both; added em-dash lines 0 in both.
- The dedicated CUE COVERAGE gate script was not run as a separate command; cue text was verified by grep and by the adoption test.

Limit of the sed/case extractions: a mistyped key name cannot be distinguished from an absent key (both fall to the default), so key names were checked against the live composite output above rather than by a runtime failure. The adoption test guards key names.

## Deviations from Plan

**1. Pre-existing em-dash replaced** on the moved `Default is true` line in code-review.md (comma used), per the dash-on-touched-line rule. Cost if wrong: none.

## Findings handed forward

- code-review.md: `DEPTH_OVERRIDE` (flag block), `REVIEW_DEPTH` (depth block) and the validator `case` (third block) are cross-block shell reads. Pre-existing, unchanged.
- quick.md: cross-block shell reads of `USE_WORKTREES` near lines 604 and 634 are pre-existing and behave as before.

## Known Stubs

None.

## Threat Flags

None.

## Self-Check: PASSED

Commits fd82678 and 29a9f05 present; both workflow files modified.

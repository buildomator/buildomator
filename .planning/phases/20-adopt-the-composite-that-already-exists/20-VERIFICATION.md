---
phase: 20-adopt-the-composite-that-already-exists
verified: 2026-11-14T00:00:00Z
status: gaps_found
score: 5/5 roadmap criteria verified (1 minor non-goal gap)
has_blocking_gaps: false
overrides_applied: 0
gaps:
  - truth: "Value is unchanged for every replaced key (criterion 2), in an environment without jq"
    status: partial
    severity: minor
    reason: "workflows/execute-phase.md:78 now extracts use_worktrees with jq. Without jq the extraction is empty and ${USE_WORKTREES:-true} turns a configured false into true. config-get needed no jq before."
    artifacts:
      - path: "workflows/execute-phase.md"
        issue: "line 78 uses `jq -r .use_worktrees`; same pattern at plan-phase.md:1502 for context_coverage_gate"
    missing:
      - "Use the dependency-free case match already used in workflows/quick.md, e.g. case \"$GATES\" in *'\"use_worktrees\":false'*) ...; same for GATE_CFG in plan-phase.md"
---

# Phase 20: Adopt the composite that already exists. Verification Report

**Phase Goal:** Every file that reads two or more config keys `check.config-gates` already exposes gets them in one call instead of one call per key, with no value or default changing.
**Verified:** 2026-11-14
**Status:** gaps_found (one minor, non-goal-blocking gap; routes to backlog)
**Re-verification:** No, initial verification

## Goal Achievement

| # | Roadmap criterion | Status | Evidence |
|---|---|---|---|
| 1 | 24 live calls become 8 across seven files | VERIFIED | Re-derived from `git show cd387ef:<path>` with my own regex over `query config-get [workflow.]<covered key>`. Before: plan-phase 8, autonomous 4, execute-phase 4, quick 2, verify-work 2, bm-executor 2, code-review 3 raw (one is the prose restatement at line 106, so 2 live). After: 0 per-key covered reads in all seven; `query check.config-gates` count is 2, 1, 1, 1, 1, 1, 1 = 8. Matches the record. |
| 2 | Same value as before, including key absent | VERIFIED, with one environmental caveat | I read every removed line and its inline default against the composite (`sdk/src/query/config-gates.ts`). Defaults agree: context_window 200000, discuss_mode discuss, security_enforcement true, asvs 1, block_on high, ui_phase/ui_safety_gate/ui_review true, skip_discuss false, code_review true, use_worktrees true, context_coverage_gate true, _auto_chain_active false. Only auto_advance differs (criterion 3). code_review_depth absent: old empty, composite `standard`, and code-review.md keeps `${CONFIG_DEPTH:-standard}`, so no effective change. Live composite output is compact JSON, so the sed and `case` extractions match. Caveat: see gap below (jq). |
| 3 | Default disagreement reported, not silently adopted | VERIFIED | `20-ADOPTION-RECORD.md` section 2 states old `false`, new `true`, the effect (auto-approve human-verify, auto-pick first decision option; human-action still stops; blocking-human and package-legitimacy never auto-approved), that this repo has no key so it applies immediately, and the user decision of 2026-11-14. `git diff cd387ef HEAD -- agents/bm-executor.md` shows no `|| echo "false"` fallback for auto_advance; the only false path is the empty-GATES (query failed) branch, which is a failure case, not an absent-key case, and is documented. The record also logs the related `check.auto-mode` default disagreement as a handed-forward finding. |
| 4 | Twelve single-site files untouched, reason stated | VERIFIED | `git diff --exit-code cd387ef..HEAD -- <the 10 single-site files + execute-plan.md + bm-code-fixer.md>` exits 0 (run by me). Reasons are in record section 3 (CALL-03 for the ten, test-pinned literal for bm-code-fixer, failure-path-only read for execute-plan), and the adoption test asserts the carve outs. |
| 5 | No new command, handler or config key | VERIFIED | `git diff --stat cd387ef HEAD -- sdk/src/query/` shows only `config-gates.ts` (2 lines: passes `workstream` to `loadConfig`) and `config-gates.test.ts`. This edits an existing handler to fix workstream blindness; it adds no command, handler or key. |

**Score:** 5/5

## Durable guard

- `tests/config-gates-adoption.test.cjs` wired at `.github/workflows/check-drift.yml:163` and in `dist/bm/.github/workflows/check-drift.yml:163`.
- I ran it: exit 0, "all checks passed", about 55 seconds.
- `node bin/build-bm.cjs --check` on the clean tree: PASS (committed `dist/bm` matches a fresh build). The stale-copy fix in fcd3c10 is effective.
- `git status` clean, no stash created.

## Requirements Coverage

| Requirement | Status | Evidence |
|---|---|---|
| CALL-01 | SATISFIED | Criterion 1. |
| CALL-02 | SATISFIED (jq caveat) | Criteria 2 and 3. |
| CALL-03 | SATISFIED in code, BOOKKEEPING STALE | Criterion 4 holds. But `.planning/REQUIREMENTS.md` line 27 is still `[ ]` and the traceability table (line 76) says `Pending`. CALL-01 and CALL-02 were ticked. The orchestrator should tick CALL-03 and mark it Complete. No orphaned requirements. |

## Anti-patterns

None blocking in files modified by the phase for debt markers or stubs of consequence. The advisory 20-REVIEW.md warnings (WR-01 test does not run the real extraction lines, WR-02 no test of the codex fail-closed guard) are test-strength observations and do not falsify a criterion.

## Pre-existing failure check

`tests/agent-name-normalization.test.cjs` fails check (h) with "expected 69 gsd:bm- spawns, got 68". I ran the same test against a `git archive` of `cd387ef` and it fails identically (68), so it is pre-existing and not a phase 20 regression.

## Judgment on the open jq item

Classified as a minor, non-goal-blocking gap, not a BLOCKER. Reasons: jq is installed here and already required elsewhere in the same file (`execute-phase.md` lines 1042 to 1044), so the goal holds in every environment the workflow already supports. Note the orchestrator's stated consequence is reversed: with jq missing a configured `false` becomes `true`, which turns worktree isolation ON against the user's setting, not off (the code review's WR-03 has this direction right). That is still a silent value change, and it matters in this repo, where `use_worktrees: false` is set deliberately because the gitignored `.planning/` breaks worktrees. It also violates the phase's own stated discipline, since `quick.md` and `code-review.md` use dependency-free extraction. Cheap to fix with the `case` shape from `quick.md`; recommend backlog or a quick task, applied to both `execute-phase.md:78` and `plan-phase.md:1502`.

## Human verification

None required.

---

_Verified: 2026-11-14_
_Verifier: Claude (bm-verifier)_

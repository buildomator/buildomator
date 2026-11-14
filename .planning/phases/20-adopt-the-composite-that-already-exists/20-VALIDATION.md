---
phase: 20
slug: adopt-the-composite-that-already-exists
status: draft
nyquist_compliant: false
wave_0_complete: false
created: 2026-11-14
---

# Phase 20: Validation Strategy

> Per-phase validation contract for feedback sampling during execution.
> Derived from the Validation Architecture section of `20-RESEARCH.md`.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | zero-dep node scripts in `tests/*.test.cjs`; vitest for `sdk/src` |
| **Config file** | none for `tests/` (plain `node:test`); `sdk/vitest.config.ts` for the SDK |
| **Quick run command** | `timeout 120 /opt/homebrew/opt/node@22/bin/node tests/config-gates-adoption.test.cjs` |
| **Full suite command** | the six pinned tests below, plus `/opt/homebrew/opt/node@22/bin/node bin/build-bm.cjs --check` |
| **Estimated runtime** | ~45 seconds for the adoption test, under 10 seconds for the six pinned tests |

Local quirk that governs every command here: `node --test tests/*.test.cjs` hangs on
macOS, so each test runs per file with an absolute node path and a `timeout`. Never
write a gate with BSD `grep 'a\|b'`; it never matches and the gate silently passes.

---

## Sampling Rate

- **After every task commit:** Run `tests/config-gates-adoption.test.cjs` plus the pinned test for the file just touched
- **After every plan wave:** Run all six pinned tests on a clean tree
- **After the closing plan only:** Add `build-bm.cjs --check`. It cannot pass before then, and that is by design: `dist/bm` contains a copy of the committed SDK bundle at `dist/bm/sdk/dist/cli.js`, so the SDK rebuild in the validation plan puts `dist/bm` out of date on day one, and each adoption plan then edits source markdown without rebuilding so the adoption plans can run in parallel. Exactly one plan regenerates `dist/bm`, and the gate is meaningful from that commit onward. A red `--check` before it is not a regression
- **Before `/bm:verify-work`:** Full suite must be green
- **Max feedback latency:** 60 seconds, except the adoption test itself, which spawns `bin/bm-sdk` about 190 times and runs in roughly 45 seconds

Pinned tests that already pass and must keep passing: `code-fixer-worktree-gate`,
`housekeeping-prompt-reduction`, `coverage-gate-autoheal`, `auto-advance-context-aware`,
`gap-auto-routing`, `execute-phase-resume-gaps`.

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 20-00-01 | 00 | 0 | CALL-01, CALL-02 | n/a | N/A | static + fixture | `timeout 60 node tests/config-gates-adoption.test.cjs` | ❌ W0 | ⬜ pending |
| 20-00-02 | 00 | 0 | CALL-02 | n/a | N/A | unit | `cd sdk && npx vitest run src/query/config-gates.test.ts` | ⚠️ extend | ⬜ pending |
| 20-xx-nn | per-file adoption plans | 1 | CALL-01 | n/a | N/A | static | `timeout 60 node tests/config-gates-adoption.test.cjs` | ❌ W0 | ⬜ pending |
| 20-xx-nn | per-file adoption plans | 1 | CALL-02 | n/a | N/A | fixture matrix | same test, old-vs-new resolved value compare | ❌ W0 | ⬜ pending |
| 20-xx-nn | carve-out recording | 1 | CALL-03 | n/a | N/A | static | `git diff --exit-code -- <untouched files>` | ✅ | ⬜ pending |
| 20-xx-nn | closing plan only | 2 | all | n/a | N/A | gate | `node bin/build-bm.cjs --check` (clean tree, after the single `dist/bm` regeneration) | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Task IDs beyond Wave 0 are placeholders until the planner assigns them.

---

## Wave 0 Requirements

- [ ] `tests/config-gates-adoption.test.cjs`: per file call counts via JS regex (not BSD grep), the old-versus-new fixture matrix ported from `20-equiv-harness.py` (committed in this phase directory), equivalence for the three extraction shapes the workflows actually run, and a shell-read locality gate requiring every shell extraction of the composite to sit in the same fenced block as a fetch
- [ ] `sdk/src/query/config-gates.test.ts`: add a workstream case covering the M3 fix (composite must honor `GSD_WORKSTREAM`, not read root config)

Every gate must be shown to fail on planted bad input before it is trusted. Five
controls, and the plan that owns each:

| Control | Planted input | Gate | Plan that runs it |
|---|---|---|---|
| Stray covered read | a `config-get` of a covered key added to an adopted file | adoption counts | validation plan |
| Unregistered divergence | one composite default changed, SDK rebuilt | fixture matrix | validation plan |
| Carve-out erosion | a carved-out file switched to the composite | carve-out pins | validation plan |
| Dash | a line containing U+2014 added | dash gate | validation plan |
| Shell-read locality | a composite extraction placed in a block with no fetch | locality gate | validation plan |
| Hand-edited byte | one character changed inside `dist/bm` | drift gate | closing plan, because `dist/bm` is not in its final form until then |

A gate that passes on its planted input is broken, not green.

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Recorded rationale for each carve-out is legible to a future pass | CALL-03 | Prose quality cannot be asserted mechanically | Read the carve-out note in each plan and in the phase summary. It must name the file, the reason, and what would go wrong if a later pass "finished the job" |
| `auto_advance` correction is surfaced, not buried | CALL-02 | The value genuinely changes, so a human must confirm the change was intended | Confirm the summary states that an absent `auto_advance` now resolves to `true` where `bm-executor` previously resolved `false`, and that this was the user's call on 2026-11-14 |
| The call count is 8 and not 7, with the reason attached | CALL-01 | A number that moved during planning needs a human to accept the reason, not just the number | Confirm the adoption record states that `plan-phase.md` ends with two fetches because its blocking gate runs in its own bash invocation about 1,450 lines below Initialize, and that keeping a single-key read there would cost the same one spawn |

---

## Known Non-Equivalences (criterion 3 register)

These are the mismatches the phase must report rather than silently adopt. The
adoption test asserts them as *known and intended*, so an unexpected new divergence
still fails.

| Ref | Key | Old resolved | Composite | Resolution |
|-----|-----|--------------|-----------|------------|
| M1 | `auto_advance` (absent) | `false` | `true` | Composite wins. The inline `\|\| echo false` fallback was the stale side. User decision, 2026-11-14 |
| M2 | `code_review_depth` (absent) | `""` | `"standard"` | No effective change; the site already applies `${CONFIG_DEPTH:-standard}` |
| M3 | any key under `GSD_WORKSTREAM` | workstream config | root config | Fix the existing `config-gates` handler to pass `workstream` to `loadConfig`. No new handler, so criterion 5 holds |
| M4-M7 | quoting, string-bools, `null`, string `context_window`, malformed `config.json` | varies | varies | Cosmetic. Each adopted file states its defaults for the case where the composite call returns nothing |
| M8 | any key read by shell in a block without a fetch | the configured value | the built-in default | Not a composite defect but an adoption defect, and the one that would have shipped silently. A shell variable does not cross bash invocations, so an extraction separated from its fetch reads an empty string and `${VAR:-default}` substitutes the default. Resolved by placing the fetch in the consuming block, which costs `plan-phase.md` a second fetch and `code-review.md` a step reorder, and pinned by the locality gate |

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 60s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending

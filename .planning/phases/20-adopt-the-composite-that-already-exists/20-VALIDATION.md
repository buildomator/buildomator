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

Short forms used in the command column: `ADOPT` is
`timeout 120 /opt/homebrew/opt/node@22/bin/node tests/config-gates-adoption.test.cjs`,
and `PIN <name>` is
`timeout 60 /opt/homebrew/opt/node@22/bin/node tests/<name>.test.cjs`.

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 20-01-01 | 01 | 1 | CALL-02 | T-20-04 | A workstream project keeps its workstream values instead of silently getting root values | unit | `cd sdk && npx vitest run --project unit src/query/config-gates.test.ts` | ⚠️ extend | ⬜ pending |
| 20-01-02 | 01 | 1 | CALL-01, CALL-02, CALL-03 | T-20-01, T-20-02, T-20-04b | Old and new resolved values match on every fixture, and no shell read is separated from its fetch | static + fixture matrix | `ADOPT` | ❌ created here | ⬜ pending |
| 20-01-03 | 01 | 1 | CALL-01, CALL-02, CALL-03 | T-20-03 | Every gate is observed to fail on planted bad input | negative controls | nine controls, recorded as a table in `20-01-SUMMARY.md` | ⚠️ recorded run | ⬜ pending |
| 20-02-01 | 02 | 2 | CALL-01, CALL-02 | T-20-05, T-20-07 | Security and UI contract gates keep their polarity and their defaults | static | `ADOPT`, `PIN coverage-gate-autoheal`, `PIN auto-advance-context-aware`, `PIN housekeeping-prompt-reduction` | ✅ | ⬜ pending |
| 20-02-02 | 02 | 2 | CALL-02 | T-20-06 | The blocking coverage gate resolves its own value in its own shell | static + shell behavior | `ADOPT` group F, `PIN coverage-gate-autoheal` | ✅ | ⬜ pending |
| 20-03-01 | 03 | 2 | CALL-01, CALL-02 | T-20-08, T-20-11b | The codex fail-closed guard still reads a real shell variable from the same block | static + shell behavior | `PIN execute-phase-resume-gaps`, `PIN gap-auto-routing`, `PIN worktree-safety`, `ADOPT` group F | ✅ | ⬜ pending |
| 20-03-02 | 03 | 2 | CALL-01, CALL-02 | T-20-11 | The gates are re-read once per phase iteration, so a mid run change is picked up | static | `PIN housekeeping-prompt-reduction`, `ADOPT` | ✅ | ⬜ pending |
| 20-04-01 | 04 | 2 | CALL-01, CALL-02 | T-20-13, T-20-15, T-20-15b | Depth precedence is unchanged and the extraction shares a block with its fetch | static + shell behavior | `PIN ultracode-signal`, `ADOPT` groups D2 and F | ✅ | ⬜ pending |
| 20-04-02 | 04 | 2 | CALL-01, CALL-02 | T-20-12, T-20-14 | The worktree decision resolves without jq, and only an explicit false skips | static + fixture | `PIN worktree-safety`, `PIN mktemp-portable`, `ADOPT` | ✅ | ⬜ pending |
| 20-05-01 | 05 | 2 | CALL-01, CALL-02 | T-20-20 | Both verify-work gates keep their polarity | static | `ADOPT`, plus the shape check in the plan's verify | ✅ | ⬜ pending |
| 20-05-02 | 05 | 2 | CALL-01, CALL-02 | T-20-16, T-20-17 | A failed query puts the executor in standard checkpoint behavior | static | `PIN auto-advance-context-aware`, `PIN checkpoint-status-aware` | ✅ | ⬜ pending |
| 20-06-01 | 06 | 3 | all | T-20-21, T-20-22 | The shipped plugin matches source, and a hand edited byte is detected | gate | `node bin/build-bm.cjs --check` on a clean tree, plus the planted-byte control | ✅ | ⬜ pending |
| 20-06-02 | 06 | 3 | all | T-20-23, T-20-24 | The gate runs in CI, and no new command, handler or config key was added | gate + sweep | `ADOPT`, the six pinned tests, and three `git diff --exit-code cd387ef..HEAD` checks | ✅ | ⬜ pending |
| 20-06-03 | 06 | 3 | CALL-03 | T-20-25, T-20-26 | The twelve carve outs are provably untouched | static | `git diff --exit-code cd387ef..HEAD` over the twelve carved out files | ✅ | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

Task IDs are the plan number plus the task number, matching the plan files. Wave
numbers are the 1-based execution waves in the plan frontmatter, so the validation
plan is wave 1, the five adoption plans are wave 2, and the closing plan is wave 3.

---

## Wave 0 Requirements

Wave 0 here means the validation plan, `20-01`, whose frontmatter says `wave: 1`
because execution waves are 1-based. It is the same plan under both names.

- [ ] `tests/config-gates-adoption.test.cjs`: per file call counts via JS regex (not BSD grep), the old-versus-new fixture matrix ported from `20-equiv-harness.py` (committed in this phase directory), equivalence for the three extraction shapes the workflows actually run, and a shell-read locality gate requiring every shell extraction of the composite to sit in the same fenced block as a fetch
- [ ] `sdk/src/query/config-gates.test.ts`: add a workstream case covering the M3 fix (composite must honor `GSD_WORKSTREAM`, not read root config)

Every gate must be shown to fail on planted bad input before it is trusted. Ten
controls, nine in the validation plan and one in the closing plan:

| Control | Planted input | Gate | Plan that runs it |
|---|---|---|---|
| 1 Stray covered read | a `config-get` of a covered key added to an adopted file that already contains one of the same key | adoption counts, evidenced by a per-occurrence line number and a count delta | validation plan |
| 2 Unregistered divergence | one composite default changed, SDK rebuilt | fixture matrix | validation plan |
| 3 Carve-out erosion | a carved-out file switched to the composite | carve-out pins | validation plan |
| 4 Dash | a line containing U+2014 added | dash gate, unpinned form because the plant is uncommitted | validation plan |
| 5 Shell-read locality, column 0 | a composite extraction in a column-0 block with no fetch, in a file with no indented fences | locality gate | validation plan |
| 6a Shell-read locality, indented | a fetch block and a split extraction block, both indented, in a file with 28 indented fences | locality gate, fence pairing | validation plan |
| 6b Unbalanced fence | one unmatched fence line added | locality gate, odd-count loud failure | validation plan |
| 7 Extraction-shape typo | a mistyped key in the shape under test, caught on the `all-false` fixture | extraction-shape equivalence | validation plan |
| 8 Missing fallback sentence | the sentence added to one file, then one word deleted from its literal prefix | per-file fallback sentence, evidenced by the pending count moving 7 to 6 to 7 | validation plan |
| 9 Planning identifier | `Wave 2`, then `M8`, inserted into the test file | metadata hygiene scan | validation plan |
| 10 Hand-edited byte | one character changed inside `dist/bm` | drift gate | closing plan, because `dist/bm` is not in its final form until then |

A gate that passes on its planted input is broken, not green. Four of these controls
exercise gates that are already red before adoption, so their evidence is a DELTA
against a baseline run recorded before any plant, not a bare red.

Every gate that reads a diff is pinned to the phase base commit `cd387ef` rather than
run bare. A bare `git diff` compares against the index, so it returns nothing the
moment a task commits, and the gate then passes without examining anything.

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
| M4-M7 | quoting, string-bools, `null`, string `context_window`, malformed `config.json` | varies | varies | Cosmetic. Each adopted file states its defaults for the case where the composite call returns nothing. The one non-cosmetic part is the cue wording: a consumer far from the fetch says to re-run the fetch when the echoed JSON is gone from context, and applies the default only when the query itself fails |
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

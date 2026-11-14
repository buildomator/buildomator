---
phase: 20-adopt-the-composite-that-already-exists
reviewed: 2026-11-14T00:00:00Z
depth: standard
files_reviewed: 11
files_reviewed_list:
  - .github/workflows/check-drift.yml
  - agents/bm-executor.md
  - sdk/src/query/config-gates.test.ts
  - sdk/src/query/config-gates.ts
  - tests/config-gates-adoption.test.cjs
  - workflows/autonomous.md
  - workflows/code-review.md
  - workflows/execute-phase.md
  - workflows/plan-phase.md
  - workflows/quick.md
  - workflows/verify-work.md
findings:
  critical: 0
  warning: 4
  info: 2
  total: 6
status: issues_found
---

# Phase 20: Code Review Report

**Reviewed:** 2026-11-14
**Depth:** standard
**Files Reviewed:** 11
**Status:** issues_found

## Summary

I traced every extraction against the live composite output. It is compact JSON with these keys: `use_worktrees`, `code_review_depth`, `context_coverage_gate` and the rest. All extracted key names are valid and none is mistyped. The extraction values match the removed per-key reads, apart from the registered `auto_advance` absent-key change, which I did not treat as a bug. The `sdk/dist` and `dist/bm` copies are in sync. I ran `tests/config-gates-adoption.test.cjs` and it passes.

The cross-block hazards the phase set out to cover are handled. `plan-phase.md` refetches before its blocking coverage gate, and `verify-work.md` and the other files use the prose "re-run if no longer in context" rule. The `config-gates.ts` workstream fix is correct and has a unit test.

No blockers. The remaining defects are in how well the test proves the phase's claims, plus one dependency regression.

## Warnings

### WR-01: Adoption test never exercises the extraction text in the workflows, so a mistyped key passes

**File:** `tests/config-gates-adoption.test.cjs:277-283`
**Issue:** The "extraction shapes" group hardcodes its own copies of the jq filter, the sed pattern and the `case` pattern (`shapeJq`, `shapeBool`, `shapeStr`). It never reads the actual lines from `execute-phase.md`, `plan-phase.md`, `quick.md` or `code-review.md`. If someone mistypes a key in a workflow (`jq -r .context_coverage_gat`, or `"use_worktree":false`), jq prints `null` or the pattern never matches, the value falls to its default, and every test still passes. This is the invisible failure mode the review focus names. The prose consumers (`ui_phase`, `skip_discuss`, `security_asvs_level` and the rest) are also never checked against the composite key set.
**Fix:** Parse each adopted file for `jq -r \.(\w+)`, `"(\w+)":"` and `"(\w+)":false` extractions and for backticked `X from GATES` / `` `x` from `GATES` `` phrases. Assert each name is a key of the live composite JSON. Better, extract the literal shell line from the markdown and run it against each fixture.

### WR-02: The fail-closed codex guard in execute-phase.md has no test

**File:** `tests/config-gates-adoption.test.cjs` (absent), `workflows/execute-phase.md:76-86`
**Issue:** Nothing proves that the guard still exits 1 for `runtime=codex` when `GATES` is empty, when `jq` fails, or when `use_worktrees` is true. The only coverage is the one-line `USE_WORKTREES` shape for `quick.md`. Regressing the `${USE_WORKTREES:-true}` default would pass the suite.
**Fix:** Extract the fenced block and run it under `bash` with a stub `bm-sdk` on PATH. Cases: empty output with `runtime=codex` must exit 1, `use_worktrees:false` with `runtime=codex` must exit 0, and empty output with `runtime=claude` must exit 0.

### WR-03: `jq` absence now silently flips `use_worktrees` false to true in execute-phase

**File:** `workflows/execute-phase.md:78`
**Issue:** `config-get workflow.use_worktrees` needed no `jq`. The new line does `printf ... | jq -r .use_worktrees` and then `${USE_WORKTREES:-true}`. Without `jq`, a configured `use_worktrees: false` becomes `true` and agents are dispatched with worktree isolation. Not a main-checkout write, but it overrides the user's explicit setting. For non-codex runtimes the guard does not trip either, so nothing warns the user. The phase deliberately avoided this regression class in `quick.md` and `code-review.md`, but not here. The same applies to `GATE_CFG` in `plan-phase.md:1502`, which is masked there because the next `jq -e` fails loudly.
**Fix:** Use the same dependency-free shape as `quick.md`:
```bash
case "$GATES" in *'"use_worktrees":false'*) USE_WORKTREES=false ;; *) USE_WORKTREES=true ;; esac
```
Alternatively, add `command -v jq >/dev/null || echo "WARN: jq missing, use_worktrees defaulting to true" >&2`.

### WR-04: sed and case extractions depend on the exact compact serialization

**File:** `workflows/code-review.md:97`, `workflows/quick.md:146`
**Issue:** `"code_review_depth":"..."` and `"use_worktrees":false` only match compact JSON with no space after the colon. If the CLI ever pretty-prints (a TTY, a `--pretty` default, a serializer change), both extractions silently fall to their defaults. The test only runs the shapes against `spawnSync` non-TTY output, so a format change would be caught only if the fixtures diverge. `use_worktrees:false` would then fall to `true` with no error. Related: the sed capture `[^"]*` breaks on a depth value containing an escaped quote, but that value is validated afterward and falls to `standard`.
**Fix:** Make the patterns whitespace-tolerant (`"use_worktrees"[[:space:]]*:[[:space:]]*false`, and the same for the sed capture), or add a test asserting the CLI output is single-line compact JSON.

## Info

### IN-01: Full 26-key JSON is echoed into every consumer's context

**File:** `agents/bm-executor.md:293`, all adopted files
**Issue:** `echo "$GATES"` is needed for prose consumers, but the executor subagent now carries all 26 keys when it needs two. This works against the token-minimisation intent. It is acceptable given the call-elimination goal.
**Fix:** In the executor, print only `auto_advance` and `auto_chain_active`, for example `echo "$GATES" | jq -c '{auto_advance,auto_chain_active}'`. That adds a `jq` dependency, so the sed shape may be preferable.

### IN-02: Awkward nested parenthetical in autonomous.md

**File:** `workflows/autonomous.md:262`
**Issue:** `**If `skip_discuss` is `false` (or unset) (`skip_discuss` from `GATES`; ...)` stacks two parentheticals inside a bold lead-in. The same repeated pattern in other lines makes the conditions hard to scan.
**Fix:** Move the re-run rule into a single sentence under the step heading, once per phase iteration.

## Set aside (needs ruling)

### SA-01: Executor "auto mode active" includes `auto_chain_active`, but checkpoint behavior is keyed on `auto_advance` only

**Where:** `agents/bm-executor.md:298` and `:314`, `:320`
**Why excluded:** The mismatch predates this phase. The old code had the same split between `AUTO_CHAIN` or `AUTO_CFG` for activation and `AUTO_CFG` alone for behavior.
**Effect if left as is:** With `auto_chain_active` true and `auto_advance` false, the executor is "auto active" but uses standard checkpoints. Since `auto_advance` now defaults to true, this combination is rarer.
**Needs:** A ruling on whether this is in scope or deferred.

---

_Reviewed: 2026-11-14_
_Reviewer: Claude (bm-code-reviewer)_
_Depth: standard_

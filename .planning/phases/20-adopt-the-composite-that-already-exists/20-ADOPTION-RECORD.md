# Phase 20 Adoption Record

Answers roadmap criteria 3 and 4 for the composite adoption: which choices were made and
why, so a later pass does not reverse or "finish" them. Phase base commit: `cd387ef`.

## 1. Call count

Method: a script (python3, regex over `bm-sdk query config-get <key>` on shell assignment
lines) counts live calls of the 25 composite-covered config paths. Before values come from
`git show cd387ef:<path>`, after values from the working tree. Prose restatements (for
example `code-review.md` line 106 at the base) are excluded. After-fetch counts are
occurrences of `bm-sdk query check.config-gates`. Every number was measured, not copied;
all seven rows agree with the planned table.

| File | Before (live covered calls) | After (composite fetches) | Remaining covered per-key calls |
|---|---|---|---|
| workflows/plan-phase.md | 8 | 2 | 0 |
| workflows/autonomous.md | 4 | 1 | 0 |
| workflows/execute-phase.md | 4 | 1 | 0 |
| workflows/code-review.md | 2 | 1 | 0 |
| workflows/verify-work.md | 2 | 1 | 0 |
| workflows/quick.md | 2 | 1 | 0 |
| agents/bm-executor.md | 2 | 1 | 0 |
| Total | 24 | 8 | 0 |

Why plan-phase ends on 2 and the total is 8, not 7: its blocking decision coverage gate
runs in a fenced bash block about 1,450 lines below the Initialize fetch. A shell variable
does not survive from one bash invocation to the next, so that block resolves the gates
itself. Keeping a single-key `config-get` there would cost the same one spawn. Seven prose
consumers are served by the Initialize fetch because the echoed JSON stays in the reader's
context.

Reconciliation with the roadmap's original "seven files, 25 become 7": the 25 counted
plan-phase 8, autonomous 4, execute-phase 4, code-review 3, verify-work 2, quick 2 and
bm-code-fixer 2. Two of the 25 were prose restatements (`workflows/code-review.md` line
106, `agents/bm-code-fixer.md` line 284), leaving 23 live calls. Carving out
`agents/bm-code-fixer.md` drops its one live call, leaving 22 across six files. Adding
`agents/bm-executor.md`, which reads two covered keys and was not named, adds 2: 24 live
calls across seven files. Eight remain. Net removal: 16 static invocations. The roadmap's
criterion 1 was amended twice with this arithmetic (once for the prose and carve out
corrections, once for the plan-phase shell scope).

Runtime reach, one inclusion rule per column:

- Always-run sites only (sites that execute on every invocation of their file): plan-phase
  7, autonomous 1 per phase, execute-phase 4, code-review 2, verify-work 1, quick 1,
  bm-executor 2, which is 18 before. After: one always-run fetch per file, 7. Eleven spawns
  and eleven Bash round trips removed on a straight run through all seven, about 1.2
  seconds at the measured 110 ms per spawn.
- Conditional-inclusive (the rule the table above uses): 24 before, 8 after, 16 removed,
  about 1.8 seconds. plan-phase's second fetch and the coverage gate read it replaced are
  both conditional and both sit in this column.

The work inside a call is unchanged. The saving is spawns and Bash round trips, not
cheaper reads. The composite prints 601 bytes (26 keys, roughly 200 tokens) once per
adopted file, a net token win where three or more calls were removed and roughly neutral
at two. These figures were not measured on a live run here; the measurement phase owns
that.

## 2. The auto_advance correction

- Old value: when `workflow.auto_advance` was absent from `config.json`, `agents/bm-executor.md`
  resolved it to `false` through an inline `|| echo "false"` fallback.
- New value: the composite default, `true`. No `false` fallback was reintroduced for the
  absent-key case.
- What it changes: a project with no `auto_advance` key now has the executor auto-approve
  `checkpoint:human-verify` and auto-select the first option of `checkpoint:decision`.
  `checkpoint:human-action` still stops. This repository has no `auto_advance` key in
  `.planning/config.json`, so the change takes effect here immediately.
- Authority: the user's decision of 2026-11-14. The composite is the correct side and the
  inline fallback was the stale side.
- Bound that keeps it safe: `gate="blocking-human"` checkpoints and package legitimacy
  checkpoints are never auto approved, in either mode.
- Fail-safe direction: when the query itself fails (empty `GATES`), the executor uses
  `auto_advance` false and `auto_chain_active` false, so a transient failure keeps a human
  in the loop. This differs on purpose from the composite default, which governs only the
  absent-key case.

## 3. Carve outs (12 files, criterion 4)

Twelve files are byte-identical to the phase base, checked with
`git diff --exit-code cd387ef..HEAD -- <the twelve>` (exit 0). `tests/config-gates-adoption.test.cjs`
asserts the carve outs actively, so a later pass that reverses one fails the test.

**`agents/bm-code-fixer.md`** (`workflow.use_worktrees`, read twice). One distinct key read
twice: the composite would swap one call for one call and buy nothing, while
`tests/code-fixer-worktree-gate.test.cjs` pins the literal `config-get workflow.use_worktrees`
on both the source and the generated copy. Finishing the job would break that test and
add 25 unused keys to the agent's context. If anyone wants an improvement here, it is
read once and reuse, not composite adoption.

**`workflows/execute-plan.md`** (`workflow.node_repair`). One live read, on the
verification failure path only. Hoisting it into an upfront composite fetch would add a
spawn to every successful run to save nothing on the failing one.

**The ten single covered site files.** One call for one call saves no spawn and puts 25
unused keys into context (CALL-03):

| File | Key |
|---|---|
| workflows/validate-phase.md | workflow.nyquist_validation |
| workflows/diagnose-issues.md | workflow.use_worktrees |
| workflows/code-review-fix.md | workflow.code_review |
| workflows/secure-phase.md | workflow.security_enforcement |
| workflows/progress.md | workflow.discuss_mode |
| workflows/audit-milestone.md | workflow.nyquist_validation (its `drift_*` reads are uncovered) |
| workflows/verify-phase.md | workflow.context_coverage_gate |
| workflows/ui-phase.md | workflow.ui_phase |
| workflows/discuss-phase/modes/auto.md | workflow.max_discuss_passes |
| skills/discuss-phase/SKILL.md | workflow.discuss_mode |

`agents/bm-executor.md` is not a carve out. The research counted it as single-site, but it
reads two covered keys, so it was adopted.

## 4. Non-equivalence register as shipped

The adoption test asserts these classes as known and intended, so a new divergence still
fails.

| Ref | Key | Resolution taken |
|---|---|---|
| M1 | `auto_advance` absent: old `false`, composite `true` | Composite wins, user decision 2026-11-14 (section 2) |
| M2 | `code_review_depth` absent: old empty, composite `standard` | No effective change; `code-review.md` keeps `${CONFIG_DEPTH:-standard}` |
| M3 | any key under `GSD_WORKSTREAM`: workstream config vs root config | Fixed in the existing handler (section 5) |
| M4 to M7 | quoting, string booleans, `null`, string `context_window`, malformed `config.json` | Cosmetic. Each adopted file states its defaults for an empty composite result, and a far consumer's cue says to re-run the fetch if the echoed JSON left context and to use the default only when the query itself fails |
| M8 | shell read in a block without a fetch resolves to the built-in default | An adoption defect, not a composite defect. Resolved by placing the fetch in the consuming block (plan-phase second fetch, code-review step reorder) and pinned by the locality gate |

## 5. The workstream fix

`check.config-gates` called `loadConfig` without the active workstream, so under
`GSD_WORKSTREAM` it read the root config while `config-get` read the workstream config.
After adoption that would silently change values for workstream users. The handler
(`sdk/src/query/config-gates.ts`) now passes the active workstream to `loadConfig`, a
two line change to an existing handler. It adds no command, no handler and no config key,
so criterion 5 holds. It was proven red then green (plan 20-01 recorded the revert and
observe runs).

Criterion 5, checked mechanically against `cd387ef`:

- `git diff --exit-code cd387ef..HEAD -- sdk/src/query/command-static-catalog-foundation.ts sdk/src/config.ts`: exit 0, no change (no catalog entry, no `CONFIG_DEFAULTS` key)
- `git diff --name-only cd387ef..HEAD -- sdk/src/query/`: exactly `config-gates.test.ts` and `config-gates.ts`
- Same two files cover the unit test for the fix (4 vitest cases pass)

## 6. Shell-read locality audit

Prose consumers read the echoed JSON out of the reader's context, which persists across
bash blocks, so they carry no locality requirement ("not applicable" below). A shell
consumer must sit in the same fenced block as a fetch, because a shell variable does not
survive between bash invocations; if separated, the extraction reads an empty string and
the default silently replaces the configured value (M8).

| File | Composite keys consumed in shell | Same block as a fetch | Prose consumers |
|---|---|---|---|
| workflows/plan-phase.md | `context_coverage_gate` (line 1502) | Yes, via its own guarded fetch at line 1501 (`[ -z "$GATES" ] && GATES=$(...)`) | `context_window`, `discuss_mode`, `security_enforcement`, `security_asvs_level`, `security_block_on`, `ui_phase`, `ui_safety_gate` served by the Initialize fetch |
| workflows/autonomous.md | none | not applicable | `skip_discuss`, `ui_phase`, `code_review`, `ui_review`; fetch sits in the per phase block so each iteration re-reads |
| workflows/execute-phase.md | `use_worktrees` (line 78, plus the codex guard just below) | Yes, fetch on line 76 in the same block | `context_window`, `security_enforcement`, `code_review` |
| workflows/code-review.md | `code_review_depth` (line 98, sed) | Yes, fetch on line 94 in the same block | `code_review` |
| workflows/verify-work.md | none | not applicable | `ui_phase`, `security_enforcement` |
| workflows/quick.md | `use_worktrees` (line 147, case match) | Yes, fetch on line 146 in the same block | `code_review` |
| agents/bm-executor.md | none | not applicable | `auto_advance`, `auto_chain_active` |

Two files changed structure to satisfy the rule. `plan-phase.md` ends with two fetches
(Initialize plus the coverage gate block). `code-review.md` had its `resolve_depth` and
`check_config_gate` steps reordered, so the shell consumer (depth) comes first and one
fetch serves both. Group F of `tests/config-gates-adoption.test.cjs` enforces the rule
mechanically from here on: it fails on any shell read of the composite outside a block
containing a fetch, pairs indented fences, and fails loudly on an odd fence count.

Pre-existing cross-block reads found by the audit and deliberately not touched, because
they behave exactly as before and none is a composite read: `DEPTH_OVERRIDE` and
`REVIEW_DEPTH` in `workflows/code-review.md` (flag block, depth block, validator block),
and `USE_WORKTREES` in `workflows/quick.md` at lines 607 and 637 (`quick.md` assigns it at
line 147; the later blocks read it across invocations). All are the same hazard class and
a later pass should decide.

## 7. Findings handed forward

1. **Two composites disagree on the `auto_advance` default.** `check.config-gates`
   defaults it to `true`, `check.auto-mode` to `false`. On a project with no key set, the
   executor (now reading the composite) can automate while orchestrator gates that read
   `check auto-mode --pick active` believe automation is off. `sdk/src/query/check-auto-mode.ts`
   was left untouched, since fixing it changes a second handler and criterion 5 forbids
   that this phase. The call sites found by grep over `workflows/`, `skills/` and
   `agents/`: `workflows/plan-phase.md` line 625, `workflows/execute-phase.md` lines 1080
   and 1802, `workflows/discuss-phase-assumptions.md` line 638, and
   `workflows/discuss-phase/modes/chain.md` line 32 (five sites; the last one was not in
   the earlier list of four).
2. **`check.auto-mode` has the same workstream blindness** that was just fixed in
   `check.config-gates`. Deliberately left alone for the same reason as finding 1, so the
   two should be fixed together.
3. **`workflows/quick.md` branches on a config value in shell and contains no jq**, so it
   uses the dependency free `case` match. This corrects research rewrite rule 2, which
   listed only `plan-phase.md` and `execute-phase.md` as shell consumers. With jq absent,
   a configured `use_worktrees: false` would otherwise become `true`.
4. **`workflows/quick.md` in default mode is roughly token neutral to slightly
   negative.** One call became one call with a larger payload (601 bytes instead of one
   word). The gain there is under full mode, where two calls become one.

## 8. Correction, 2026-11-16

Quick 261116-kcw re-measured the findings handed forward in section 7 and the concern
raised about section 5. Sections 1 to 7 are left as written.

- **Section 5's workstream fix is not inert.** Measured with the repo build
  (`node sdk/dist/cli.js query check.config-gates`) on a fixture with root
  `auto_advance: true` and `workstreams/ws1` `auto_advance: false`: no workstream gives
  true, `--ws ws1` gives false. Both correct. The same fixture through the installed CLI
  (`~/.claude/plugins/cache/gsd-plugin/gsd/5.1.0/bin/bm-sdk`, which bare `bm-sdk` on PATH
  resolves to) returns the root value in both cases. That install is the v5.1.0 release
  and predates the fix, so the reported inertness was a stale-install measurement, not a
  code defect. The workstream argument is forwarded all the way down (`cli.ts` to
  `resolveQueryRuntimeContext` to `runQueryDispatch` to the adapter call, and
  `registry.dispatch`), so `stateGet` and `checkDecisionCoveragePlan` receive it too.
- **The correct half of the concern stands.** `sdk/src/query/config-gates.test.ts` calls
  the handler directly with a workstream argument, so it cannot catch a dispatch
  omission. The gate that can is the "workstream parity" section of
  `tests/config-gates-adoption.test.cjs`, which drives `bin/bm-sdk`. `check.auto-mode`
  was added to it by this task.
- **Section 7 finding 1 was a misdiagnosis.** `CONFIG_DEFAULTS.workflow.auto_advance` is
  `true` and `mergeDefaults` merges it under the project block, so the `?? false` in
  `check-auto-mode.ts` was dead code and both composites already returned true here.
  The real asymmetry: a single-key `config-get` of an unset key exits non-zero with "Key
  not found", so the caller's `|| echo "false"` decides the value, while every composite
  returns the declared default. That is what changed `bm-executor`'s behavior.
- **Section 7 finding 2 was real and is fixed**, together with a second bug in the same
  handler: `Boolean("false")` is true, so a string `"false"` read as automation on. Both
  handlers now share `workflowBool`, and `check.auto-mode` passes the workstream to
  `loadConfig`.
- **Handed forward:** 15 other `loadConfig(projectDir)` sites ignore the workstream:
  `sdk/src/query/init.ts` (11 sites, lines 369, 452, 561, 615, 675, 748, 873, 929, 1039,
  1246), `profile-output.ts` (606, 728, 822), `docs-init.ts` (238), `skills.ts` (106).
  Parked in the ROADMAP Backlog as WS-01, not fixed.

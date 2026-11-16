---
quick: 261116-kcw
subsystem: sdk-query
tags: [check.auto-mode, workstream, config, jq, v5.2-closeout]
requirements: [CALL-04, TWIN-02]
key-files:
  created: [sdk/src/query/workflow-bool.ts]
  modified:
    - sdk/src/query/check-auto-mode.ts
    - sdk/src/query/config-gates.ts
    - sdk/src/query/check-auto-mode.test.ts
    - tests/config-gates-adoption.test.cjs
    - workflows/execute-phase.md
    - workflows/plan-phase.md
    - .planning/ROADMAP.md
    - .planning/REQUIREMENTS.md
    - .planning/STATE.md
    - .planning/phases/20-adopt-the-composite-that-already-exists/20-ADOPTION-RECORD.md
completed: 2026-11-16
---

# Quick 261116-kcw: check.auto-mode string booleans and workstream, jq-free gates, v5.2 closeout

One shared `workflowBool` now backs both `check.auto-mode` and `check.config-gates`, `check.auto-mode` honors the active workstream, both jq gate extractions are dependency free, and v5.2 is closed at Phase 20.

## Commits

- 97f9007 fix: check.auto-mode coerces string booleans and honors the workstream (sdk src + dist, tests)
- 28037ee fix: read use_worktrees and context_coverage_gate without jq (workflows, adoption test shape group)
- 82ad59c chore: regenerate dist/bm
- ae40cb9 docs: ROADMAP, REQUIREMENTS, adoption record section 8
- `.planning/STATE.md` is edited but deliberately left uncommitted for the orchestrator docs commit.

## Task 1: the gate was seen failing first

Red (new CLI-path checks, before any source change, `bin/bm-sdk` against the old build):

```
FAIL - GSD_WORKSTREAM=ws1: config-get reports false, check.auto-mode reports true
FAIL - auto_advance "false" resolved to true
FAIL - active/source were true/"auto_advance"
FAIL - auto-mode true vs composite false
4 check(s) failed
```

Green after the fix and `npm run build` in `sdk/`: `all checks passed`, `# pass 1 # fail 0`.
SDK unit project: 134 files, 2053 tests passed. `check.config-gates` output unchanged on all ten existing fixtures (the adoption test's fixture sections still pass).

Reproductions against the rebuilt repo CLI (`node sdk/dist/cli.js`), fixture root `auto_advance: true`, `workstreams/ws1` false:

- `check.auto-mode --ws ws1`: before `true` (root value), after `false`.
- `check.config-gates --ws ws1`: `false` before and after. It was never broken in the repo. The reported inertness came from `bm-sdk` on PATH being the installed v5.1.0 plugin cache, which predates Phase 20. Not a code defect.
- Root `auto_advance: "false"`: before `{"active":true,...,"auto_advance":true}`, after `{"active":false,"source":"none","auto_chain_active":false,"auto_advance":false}`.

Dispatch answer: the workstream is forwarded by `cli.ts`, `resolveQueryRuntimeContext`, `runQueryDispatch` (adapter call) and `registry.dispatch`, so `stateGet` and `checkDecisionCoveragePlan` receive it. Only `check-auto-mode.ts` dropped it, in its own signature. 15 further `loadConfig(projectDir)` sites ignore the workstream (init.ts x11, profile-output.ts x3, docs-init.ts, skills.ts); parked as backlog WS-01, not fixed.

## Task 2: jq-absent reproduction

Real `check.config-gates` payload from this repo (`use_worktrees` false), PATH holding no jq:

- `use_worktrees`, old `jq -r` extraction with `${VAR:-true}`: `true` (wrong, flips the configured false).
- `use_worktrees`, new `case` match: `false`.
- `context_coverage_gate` on payload `{"context_coverage_gate":false}`: old `true`, new `false`.

Adoption test passes with the converted `SHAPE-BOOL context_coverage_gate` shape. `build-bm --check` printed `PASS` on a clean tree (run after committing; tree had 0 porcelain lines).

## Task 3

Adoption record section 8 appended (sections 1 to 7 untouched). ROADMAP shows v5.2 as one shipped phase, no Phase 21/22 sections, CALL-04 resolved, SURF-01..03, MEAS-01/02, TWIN-01 and WS-01 in Backlog with reasons. REQUIREMENTS marks TWIN-02 delivered, six rehomed, coverage 4 + 6 = 10. STATE reports 1 of 1 phases, position Phase 20 complete. The plan's python closeout check printed PASS.

Tool gap: `bm-sdk query phase.remove` cannot drop a roadmap phase with no phase directory (it matches by directory in `sdk/src/query/phase-lifecycle.ts` around line 898 and exits "Phase 22 not found"), and no roadmap handler covers it, so ROADMAP.md was edited directly. Related: `/bm:remove-phase` has the same gap for never-started phases.

## Deviations

**1. [Rule 3 - Blocking] Pre-existing long dashes normalized**
- Found during: Task 3 verification. The plan's check requires zero em-dashes in ROADMAP.md and STATE.md, but they held 38 and 23 pre-existing ones (history text).
- Fix: replaced them with a hyphen (` - `). No new long dashes were written.
- Cost if wrong: cosmetic diff noise in historical lines; revert is one text substitution.

**2. [Staging] `.planning/` is gitignored**
- `git add` on the adoption record failed for the ignored path, but the file was already tracked, so the edit committed via the index anyway. STATE.md was intentionally not committed.

## Not verified

- The full CJS test suite was not run (it hangs on this machine); only `tests/config-gates-adoption.test.cjs` was run per file.
- The workflows were not executed end to end with jq absent; only the two extraction one-liners were run on a captured payload.

## Self-Check: PASSED

Commits 97f9007, 28037ee, 82ad59c, ae40cb9 exist; `sdk/src/query/workflow-bool.ts` exists.

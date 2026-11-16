---
phase: quick/261116-kcw
plan: 01
type: execute
wave: 1
depends_on: []
autonomous: true
requirements: [CALL-04, TWIN-02]
files_modified:
  - sdk/src/query/workflow-bool.ts
  - sdk/src/query/config-gates.ts
  - sdk/src/query/check-auto-mode.ts
  - sdk/src/query/check-auto-mode.test.ts
  - tests/config-gates-adoption.test.cjs
  - workflows/execute-phase.md
  - workflows/plan-phase.md
  - sdk/dist/cli.js
  - dist/bm/
  - .planning/phases/20-adopt-the-composite-that-already-exists/20-ADOPTION-RECORD.md
  - .planning/ROADMAP.md
  - .planning/REQUIREMENTS.md
  - .planning/STATE.md

must_haves:
  truths:
    - "check.auto-mode reports auto_advance false when the config value is the string \"false\""
    - "check.auto-mode reads the active workstream config, not the root config, under --ws and GSD_WORKSTREAM"
    - "A CLI-path gate for both behaviors is proven failing before the fix and passing after"
    - "With jq absent from PATH, execute-phase and plan-phase still see a configured use_worktrees false and context_coverage_gate false"
    - "ROADMAP and STATE describe v5.2 as Phase 20 only, with the dropped scope parked in Backlog with its measured reason"
    - "The Phase 20 adoption record carries a dated correction stating what was actually wrong and what was not"
  artifacts:
    - path: "sdk/src/query/workflow-bool.ts"
      provides: "Single stringly-boolean coercion imported by both check handlers"
      exports: ["workflowBool"]
    - path: "tests/config-gates-adoption.test.cjs"
      provides: "CLI-path workstream and string-bool parity assertions for check.auto-mode"
  key_links:
    - from: "sdk/src/query/check-auto-mode.ts"
      to: "sdk/src/query/workflow-bool.ts"
      via: "import"
      pattern: "workflowBool"
    - from: "sdk/src/query/check-auto-mode.ts"
      to: "loadConfig"
      via: "third handler parameter"
      pattern: "loadConfig\\(projectDir, workstream\\)"
---

<objective>
Fix the two real bugs in `check.auto-mode` (stringly booleans, and no workstream
argument), correct the record on the one that turned out not to be a bug, make the
two jq gate extractions dependency free, and close milestone v5.2 at Phase 20.

Purpose: `check.auto-mode` is read by five orchestration gates. Today it reports
automation ON for a project that configured it OFF as a string, and it reads the root
config for workstream users. The jq extractions flip a configured `false` to `true` on
a machine without jq, which silently re-enables worktree isolation (known broken in
this repo, `.planning/` is gitignored) and the coverage gate.

Output: one shared boolean coercion module, a fixed `check.auto-mode`, a CLI-path gate
that was seen failing first, two dependency free shell extractions, rebuilt `sdk/dist`
and `dist/bm`, and a planning closeout that drops Phases 21 and 22.
</objective>

<execution_context>
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/workflows/execute-plan.md
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/templates/summary.md
</execution_context>

<context>
@CLAUDE.md
@.planning/STATE.md
@.planning/ROADMAP.md
@.planning/REQUIREMENTS.md
@.planning/phases/20-adopt-the-composite-that-already-exists/20-ADOPTION-RECORD.md
@sdk/src/query/config-gates.ts
@sdk/src/query/check-auto-mode.ts
@tests/config-gates-adoption.test.cjs

<corrected_diagnosis>
Read this before touching code. The handed-in finding 1 was re-measured during
planning and is wrong about the cause. Do not go looking for a dispatch-layer bug.

Measured with the REPO build (`/opt/homebrew/opt/node@22/bin/node sdk/dist/cli.js`)
on a fixture with root `.planning/config.json` `{"workflow":{"auto_advance":true}}`
and `.planning/workstreams/ws1/config.json` `{"workflow":{"auto_advance":false}}`:

    check.config-gates, no --ws   -> "auto_advance":true    (root config, correct)
    check.config-gates --ws ws1   -> "auto_advance":false   (workstream config, correct)

The same invocations against the INSTALLED cache CLI
(`/Users/jnuyens/.claude/plugins/cache/gsd-plugin/gsd/5.1.0/bin/bm-sdk`, which is what
bare `bm-sdk` resolves to on PATH) return the root value in both cases. That install
is the v5.1.0 release and predates the Phase 20 fix, so the reported inertness is a
stale-install artifact, not a code defect. Phase 20's two line change to
`sdk/src/query/config-gates.ts` works.

The workstream argument is forwarded correctly all the way down:
`sdk/src/cli.ts:315` to `runQueryCliCommand`, then `resolveQueryRuntimeContext` (which
also resolves `GSD_WORKSTREAM` and `.planning/active-workstream`), then
`runQueryDispatch`, which ends in `matched.adapter(matched.args, deps.projectDir,
deps.ws)`. `registry.dispatch` does the same at `sdk/src/query/registry.ts:126`. So
`stateGet` and `checkDecisionCoveragePlan` do receive the workstream.
`check-auto-mode.ts` is the one that drops it, and it drops it in its own handler
signature (`async (_args, projectDir)`), not in dispatch.

A CLI-path gate for `check.config-gates` already exists and already passes:
`tests/config-gates-adoption.test.cjs`, section "workstream parity", spawns
`bin/bm-sdk` (the repo CLI) under `GSD_WORKSTREAM=ws1` and compares the composite
against the per-key read. The vitest unit test could not have caught a dispatch
omission, which was the correct half of the handed-in finding, but the CJS adoption
test it shipped alongside does drive the real CLI.

What IS broken, both re-measured against the repo build:
  1. `Boolean("false")` is true. Root config `{"workflow":{"auto_advance":"false"}}`
     gives `check.auto-mode` -> `{"active":true,...,"auto_advance":true}` while
     `check.config-gates` -> `"auto_advance":false`.
  2. `check.auto-mode --ws ws1` on the bool fixture above returns `auto_advance` true
     (the root value) where the workstream says false.

Also do not touch the `auto_advance` default. `CONFIG_DEFAULTS.workflow.auto_advance`
is `true` and `mergeDefaults` merges it under the project block, so the `?? false` in
`check-auto-mode.ts` is dead code and both composites already agree on this repo. The
Phase 20 record's handed-forward finding 1 ("the two composites disagree on the
auto_advance default") is a misdiagnosis. The real asymmetry it was describing: a
single-key `config-get` of an unset key exits non-zero with "Key not found", so the
caller's inline `|| echo "false"` decides the value, while every composite returns the
declared default. That is what changed `bm-executor`'s behavior.

Wider blindness, measured, OUT OF SCOPE here: 15 other `loadConfig(projectDir)` call
sites ignore the workstream the same way. `sdk/src/query/init.ts` (11 sites, lines
369, 452, 561, 615, 675, 748, 873, 929, 1039, 1246), `profile-output.ts` (606, 728,
822), `docs-init.ts` (238), `skills.ts` (106). Park, do not fix.

No CJS twin work: grepping `bin/` and `get-shit-done/` for `config-gates` and
`auto-mode` returns zero hits, so the `check` family is SDK only.
</corrected_diagnosis>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Share one boolean coercion, give check.auto-mode the workstream, prove it on the CLI path</name>
  <files>sdk/src/query/workflow-bool.ts, sdk/src/query/config-gates.ts, sdk/src/query/check-auto-mode.ts, sdk/src/query/check-auto-mode.test.ts, tests/config-gates-adoption.test.cjs, sdk/dist/cli.js</files>
  <behavior>
    CLI path, driven through `bin/bm-sdk` on a temp fixture (the gate that matters):
    - Root config `{"workflow":{"auto_advance":"false"}}`, no workstream:
      `check.auto-mode` returns `auto_advance` false, `active` false, `source` "none",
      and agrees with `config-get workflow.auto_advance`.
    - Root `{"workflow":{"auto_advance":true}}` plus `workstreams/ws1`
      `{"workflow":{"auto_advance":false}}`: under `GSD_WORKSTREAM=ws1`
      `check.auto-mode` returns `auto_advance` false; with `GSD_WORKSTREAM` empty it
      returns true. Both agree with the per-key read.
    Handler level, vitest:
    - `"off"`, `"0"`, `"no"`, `"false"` all resolve `auto_advance` to false; `"on"`,
      `"1"`, `"yes"`, `"true"` to true.
    - A workstream argument makes the handler read the workstream config.
    - `_auto_chain_active` gets the same coercion as `auto_advance`.
    - Existing `checkAutoMode` cases keep their current expectations, including the
      missing-config case returning `active: true, source: 'auto_advance'`.
    Non-regression: every field `check.config-gates` returns stays byte identical on
    all ten fixtures already in `tests/config-gates-adoption.test.cjs`.
  </behavior>
  <action>
RED FIRST. Write the CLI-path assertions before any source change and watch them fail.

1. Extend `tests/config-gates-adoption.test.cjs`:
   - In the existing "workstream parity" section, add `check.auto-mode` next to
     `check.config-gates`. Add an `auto_advance` pair to that section's two config
     files (root true, ws1 false), then for each of `{GSD_WORKSTREAM: 'ws1'}` and
     `{GSD_WORKSTREAM: ''}` spawn `sdk(['query','check.auto-mode'], dir, env)`, parse
     `auto_advance`, and compare it against `config-get workflow.auto_advance` for the
     same env. Reuse the file's `sdk`, `norm`, `ok` and `fail` helpers. Keep the
     existing `use_worktrees` pair untouched.
   - Add a new section "string booleans: check.auto-mode agrees with the composite".
     Build a fixture with root config `{"workflow":{"auto_advance":"false"}}` and
     assert `check.auto-mode` reports `auto_advance` false, `active` false,
     `source` "none", and that `check.config-gates` reports the same `auto_advance`.
   - Assertions in this file are JS only. Do not add a grep based check: BSD grep has
     no alternation in basic regular expressions, which is why this repo has a history
     of always-pass gates.
2. Run the gate and CAPTURE the failing output verbatim for the summary:
   `timeout 180 /opt/homebrew/opt/node@22/bin/node --test tests/config-gates-adoption.test.cjs`
   It must exit non-zero with the new auto-mode checks reported as FAIL. If it passes,
   stop: the gate is not measuring anything, fix the gate before the code.
3. Create `sdk/src/query/workflow-bool.ts` holding exactly the coercion that lives in
   `config-gates.ts` today (undefined and null return the supplied default, booleans
   pass through, "false"/"0"/"no"/"off" are false, "true"/"1"/"yes"/"on" are true,
   anything else falls through to `Boolean(v)`), exported as `workflowBool`. Keep the
   semantics identical so `check.config-gates` output cannot move.
4. In `config-gates.ts`, delete the local `workflowBool` and import it from the new
   module. No other change in that file.
5. In `check-auto-mode.ts`: widen the handler signature to
   `async (_args, projectDir, workstream)`, call `loadConfig(projectDir, workstream)`,
   and replace both `Boolean(wf.X ?? false)` expressions with
   `workflowBool(wf.X, false)`. Leave the `false` defaults alone: they are unreachable
   through `mergeDefaults` and changing them is explicitly out of scope.
6. Extend `sdk/src/query/check-auto-mode.test.ts` with the handler-level cases from
   `<behavior>`. State in a comment above them that a handler-level test cannot prove
   the dispatch path and that `tests/config-gates-adoption.test.cjs` is the CLI gate.
7. Rebuild the SDK bundle so the CLI gate exercises the new code:
   `cd sdk && npm run build`.
8. Re-run step 2's command. It must now exit 0. Capture the passing output too.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin/sdk &amp;&amp; ./node_modules/.bin/vitest run --project unit src/query/check-auto-mode.test.ts src/query/config-gates.test.ts</automated>
    <automated>timeout 180 /opt/homebrew/opt/node@22/bin/node --test /Users/jnuyens/src/gsd-plugin/tests/config-gates-adoption.test.cjs</automated>
    <automated>cd /Users/jnuyens/src/gsd-plugin/sdk &amp;&amp; ./node_modules/.bin/vitest run --project unit 2>&amp;1 | tail -20</automated>
  </verify>
  <done>
    The new CLI-path checks were recorded failing before the source change and passing
    after. `workflowBool` exists in one module and is imported by both handlers.
    `check.auto-mode` takes and uses a workstream argument. The full SDK unit project
    passes. `check.config-gates` output is unchanged on every fixture.
  </done>
</task>

<task type="auto">
  <name>Task 2: Make both gate extractions dependency free, then regenerate dist/bm</name>
  <files>workflows/execute-phase.md, workflows/plan-phase.md, tests/config-gates-adoption.test.cjs, dist/bm/</files>
  <action>
1. `workflows/execute-phase.md` line 78. Replace
   `USE_WORKTREES=$(printf '%s' "$GATES" | jq -r .use_worktrees); USE_WORKTREES=${USE_WORKTREES:-true}`
   with the dependency free form already used at `workflows/quick.md:147`:
   `case "$GATES" in *'"use_worktrees":false'*) USE_WORKTREES=false ;; *) USE_WORKTREES=true ;; esac`
   The fail-closed sentence below the block already states the `use_worktrees` true
   default for an empty `GATES`; the `case` default carries it, so adjust that sentence
   only where it names the `${USE_WORKTREES:-true}` guard specifically.
2. `workflows/plan-phase.md` line 1502. Replace
   `GATE_CFG=$(printf '%s' "$GATES" | jq -r .context_coverage_gate); GATE_CFG=${GATE_CFG:-true}`
   with
   `case "$GATES" in *'"context_coverage_gate":false'*) GATE_CFG=false ;; *) GATE_CFG=true ;; esac`
   Keep the `[ -z "$GATES" ] && GATES=$(...)` refetch line above it: a shell variable
   does not survive between two bash invocations and the adoption test asserts that
   this file fetches the composite twice. Leave the `jq -e` calls on `$GATE_RESULT`
   alone, they parse the gate handler's own output and are not a config read.
3. `tests/config-gates-adoption.test.cjs`, the "extraction shapes" section. The
   `SHAPE-JQ context_coverage_gate` entry now describes a shape no workflow runs.
   Convert it to a `case` style shape:
   `json => (json.includes('"context_coverage_gate":false') ? 'false' : 'true')`,
   rename the label to `SHAPE-BOOL context_coverage_gate`, and carry its
   `expectEmpty` entry across unchanged ("true"). `SHAPE-STR code_review_depth` keeps
   its `sed` extraction, which nothing here changes. Update the section comment and
   the top-of-file group list where they describe a jq shape.
4. Prove the flip with jq removed from PATH and record both outputs in the summary.
   Against this repo (`use_worktrees` is false in `.planning/config.json`), in a shell
   whose PATH excludes jq: the old `jq -r` extraction yields empty and `${VAR:-true}`
   resolves to `true`, the new `case` resolves to `false`. Run the two one-liners
   directly on a captured `GATES` payload rather than running the whole workflow.
5. Commit the source changes first, then regenerate the bm twin. `build-bm` enumerates
   files through `git ls-files`, so uncommitted edits produce a false FAIL and the
   freshly built `sdk/dist` must be staged before the regeneration: stage
   `sdk/dist sdk/src tests workflows` and commit, then `node bin/build-bm.cjs`, then
   commit `dist/bm`, then `node bin/build-bm.cjs --check` on the now clean tree. It
   must print PASS.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin &amp;&amp; ! grep -nE 'jq -r \.(use_worktrees|context_coverage_gate)' workflows/execute-phase.md workflows/plan-phase.md</automated>
    <automated>timeout 180 /opt/homebrew/opt/node@22/bin/node --test /Users/jnuyens/src/gsd-plugin/tests/config-gates-adoption.test.cjs</automated>
    <automated>cd /Users/jnuyens/src/gsd-plugin &amp;&amp; git status --porcelain | tail -3 &amp;&amp; node bin/build-bm.cjs --check</automated>
  </verify>
  <done>
    Neither workflow extracts a gate key with jq. The adoption test's shape group
    matches the shapes the workflows actually run and passes. The jq-absent
    reproduction is recorded with its before and after values. `build-bm --check`
    prints PASS on a clean tree.
  </done>
</task>

<task type="auto">
  <name>Task 3: Correct the Phase 20 record and close v5.2 at Phase 20</name>
  <files>.planning/phases/20-adopt-the-composite-that-already-exists/20-ADOPTION-RECORD.md, .planning/ROADMAP.md, .planning/REQUIREMENTS.md, .planning/STATE.md</files>
  <action>
Append, do not rewrite history. Every edit below is additive or a count correction.

1. `20-ADOPTION-RECORD.md`: append a new numbered section "8. Correction, 2026-11-16"
   after section 7. State, using the numbers from `<corrected_diagnosis>` above:
   - Section 5's workstream fix is NOT inert. The repo build honors the workstream for
     `check.config-gates`; the inertness was measured against the installed v5.1.0
     plugin cache CLI, which predates the fix. Give both reproductions and name the
     installed path.
   - The correct half of the concern stands: `sdk/src/query/config-gates.test.ts`
     calls the handler directly with a workstream argument and therefore cannot catch
     a dispatch omission. Point at the CLI-path section of
     `tests/config-gates-adoption.test.cjs` as the gate that can, and note that
     `check.auto-mode` was added to it by this task.
   - Section 7 finding 1 is a misdiagnosis. `CONFIG_DEFAULTS.workflow.auto_advance` is
     `true` and `mergeDefaults` merges it, so the `?? false` is dead code and both
     composites already return true here. Record the real asymmetry: a single-key
     `config-get` of an unset key exits non-zero, so the caller's `|| echo "false"`
     decides the value while every composite returns the declared default.
   - Section 7 finding 2 was real and is now fixed, together with a stringly-boolean
     bug in the same handler (`Boolean("false")` is true).
   - Finding handed forward: 15 other `loadConfig(projectDir)` sites ignore the
     workstream, listed in `<corrected_diagnosis>`, parked not fixed.
2. `.planning/ROADMAP.md`:
   - Milestone line 12: `Phases 20-22 (active)` becomes Phase 20 only, shipped
     2026-11-16.
   - Line 179 heading `### v5.2 Token-lean bm-sdk query (Phases 20-22, active)` and the
     checklist beneath it: drop the Phase 21 and Phase 22 entries.
   - Delete the `### Phase 21: ...` and `### Phase 22: ...` phase sections (lines ~225
     to ~254). `bm-sdk query phase.remove` cannot do this: it resolves the target by
     matching an existing phase DIRECTORY (`sdk/src/query/phase-lifecycle.ts` around
     line 898) and neither phase has one, so it exits "Phase 22 not found". Edit the
     file directly.
   - Progress table: `| v5.2 Token-lean bm-sdk query | 3 (active) | - |` becomes
     1 phase, shipped 2026-11-16. Remove the Phase 21 and Phase 22 rows from the
     per-phase table.
   - Backlog: mark CALL-04 RESOLVED 2026-11-16 (quick 261116-kcw) with the two sites
     fixed, keeping its original text. Add the rehomed items below, each carrying its
     measured reason:
     * SURF-01, SURF-02, SURF-03: block locality caps the remaining collapse at about
       9 calls, 8 of them inside `/bm:review`. SURF-01's 26 target sites sit in 25
       separate fenced blocks, so 24 of them are one-call-for-one-call swaps that
       Phase 20's own CALL-03 already forbids, while adding roughly 50 tokens to all 9
       existing composite fetches on every run. Preserve the measured table:
       SURF-01 26 sites / 25 blocks / 2 calls removable; SURF-02 13 sites / 5 blocks /
       8 calls removable.
     * MEAS-01, MEAS-02: the remaining collapse is too small to report as a
       before-and-after on a real run, and a regression guard has nothing left to
       protect once the surface stops growing. Phase 21 criterion 4 (execute-phase to
       4 or fewer config invocations) needed a file-backed config handoff because its 5
       target sites sit in 5 different blocks.
     * TWIN-01: scoped to callers that do not exist. `gsd-tools.cjs check` is an
       unknown command and nothing calls it, confirmed again this task by grepping
       `bin/` and `get-shit-done/` for `config-gates` and `auto-mode` with zero hits.
     * WS-01 (new): 15 `loadConfig(projectDir)` sites in the SDK query handlers ignore
       the active workstream, with the file and line list from step 1.
3. `.planning/REQUIREMENTS.md`:
   - Move SURF-01 to SURF-03, MEAS-01, MEAS-02 and TWIN-01 out of the active v5.2
     sections into a "Rehomed to Backlog 2026-11-16" note that points at the ROADMAP
     Backlog entries, so the reasons live in one place.
   - TWIN-02 is delivered, not parked: plan 20-06 rebuilt `sdk/dist`, regenerated
     `dist/bm` and wired `build-bm --check` into CI. Mark it `[x] **TWIN-02**` and
     Complete.
   - Traceability table: SURF-01 to SURF-03, MEAS-01, MEAS-02 and TWIN-01 get phase
     "Backlog" and status "Rehomed 2026-11-16"; TWIN-02 gets Phase 20 / Complete.
   - Coverage block: recount. 10 v5.2 requirements total, 4 mapped to Phase 20
     (CALL-01, CALL-02, CALL-03, TWIN-02), 6 rehomed to Backlog, 0 unmapped.
4. `.planning/STATE.md`:
   - Frontmatter: `total_phases: 1`, `completed_phases: 1`, `percent: 100`,
     `status: milestone_complete`, a `stopped_at` saying v5.2 closed at Phase 20 with
     Phases 21 and 22 dropped to Backlog (quick 261116-kcw), and refreshed
     `last_updated` and `last_activity`.
   - Body: Current focus and Current Position move off Phase 21. Position reads
     Phase 20, complete.
   - Do not hand-write a long dash anywhere; `state.add-decision` and `begin-phase`
     inject them, so if a handler writes one, correct it before committing.
5. ASCII punctuation only, in these documents and in the commit message. No em-dash,
   no en-dash, no Co-Authored-By line.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin &amp;&amp; python3 -I -c "
import sys
bad=0
docs=['.planning/ROADMAP.md','.planning/REQUIREMENTS.md','.planning/STATE.md','.planning/phases/20-adopt-the-composite-that-already-exists/20-ADOPTION-RECORD.md']
for f in docs:
    t=open(f,encoding='utf-8').read()
    for ch in (chr(8212),chr(8211)):
        if ch in t: print('LONG DASH in',f); bad=1
rm=open(docs[0],encoding='utf-8').read()
for pat in ('### Phase 21','### Phase 22','Phases 20-22','3 (active)'):
    if pat in rm: print('STALE in ROADMAP:',pat); bad=1
rq=open(docs[1],encoding='utf-8').read()
if 'Rehomed 2026-11-16' not in rq: print('REQUIREMENTS: no rehome status'); bad=1
if '[x] **TWIN-02**' not in rq: print('REQUIREMENTS: TWIN-02 not marked delivered'); bad=1
ar=open(docs[3],encoding='utf-8').read()
if '8. Correction, 2026-11-16' not in ar: print('ADOPTION-RECORD: no correction section'); bad=1
st=open(docs[2],encoding='utf-8').read()
if 'total_phases: 1' not in st: print('STATE: total_phases not 1'); bad=1
if 'Phase: 21' in st: print('STATE: position still Phase 21'); bad=1
print('planning closeout checks:', 'PASS' if bad==0 else 'FAIL')
sys.exit(bad)"</automated>
  </verify>
  <done>
    The adoption record carries a dated section 8 correction that leaves sections 1 to
    7 untouched. ROADMAP describes v5.2 as one shipped phase, carries no Phase 21 or
    Phase 22 section, marks CALL-04 resolved, and holds SURF-01 to SURF-03, MEAS-01,
    MEAS-02, TWIN-01 and the new WS-01 in Backlog with their measured reasons.
    REQUIREMENTS marks TWIN-02 delivered, the six rehomed, and its coverage counts add
    up. STATE reports one phase, one complete, position Phase 20. No long dash in any
    of the four documents.
  </done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| project config file to orchestration gate | `.planning/config.json` (and a workstream copy) decides whether worktree isolation and the coverage gate run. A misread value silently disables a safety gate. |
| shell environment to workflow gate | PATH contents (jq present or absent) currently change the resolved value of a config gate. |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-kcw-01 | Tampering | `check.auto-mode` boolean coercion | mitigate | Route both flags through the shared `workflowBool` so a string "false" cannot read as automation enabled. CLI-path gate in `tests/config-gates-adoption.test.cjs`. |
| T-kcw-02 | Information disclosure | `check.auto-mode` config scope | mitigate | Pass the workstream to `loadConfig` so a workstream run stops reading the root project's settings. |
| T-kcw-03 | Denial of service | jq-dependent gate extraction | mitigate | Replace both `jq -r` extractions with the dependency free `case` match, so an environment without jq cannot flip a configured false to true and force worktree isolation that is broken in this repo. |
| T-kcw-SC | Tampering | npm/pip/cargo installs | accept | No package installs in this plan, nothing to gate. |
</threat_model>

<verification>
1. The CLI-path gate was recorded failing before the source change and passing after.
   A gate never seen red is not trusted in this repo.
2. `cd sdk && ./node_modules/.bin/vitest run --project unit` passes in full.
3. Each root CJS test runs per file with a timeout and the absolute node path
   (`/opt/homebrew/opt/node@22/bin/node`). `node --test tests/*.test.cjs` hangs on
   macOS; do not run the glob.
4. `node bin/build-bm.cjs --check` prints PASS on a clean tree, with `sdk/dist` staged
   before the regeneration.
5. The finding 1 and finding 2 reproductions are re-run against the rebuilt SDK and
   the actual before and after output goes into the summary, including the correction
   that finding 1 was a stale installed-cache measurement.
</verification>

<success_criteria>
- `check.auto-mode` and `check.config-gates` agree on `auto_advance` for a string
  config value and for a workstream config, proven through `bin/bm-sdk`.
- One `workflowBool` module, imported by both handlers. `check.config-gates` output
  unchanged on all ten existing fixtures.
- No `jq -r` gate-key extraction left in `workflows/execute-phase.md` or
  `workflows/plan-phase.md`, and the adoption test's shape group matches what the
  workflows run.
- `sdk/dist` rebuilt, `dist/bm` regenerated, `build-bm --check` PASS on a clean tree.
- v5.2 reads as one shipped phase across ROADMAP, REQUIREMENTS and STATE, with the
  dropped scope parked in Backlog with its measured reason and TWIN-02 marked
  delivered.
- No em-dash or en-dash anywhere, including commit messages. No Co-Authored-By line.
  No GSD phase or plan metadata in product source or comments.
</success_criteria>

<output>
Create `.planning/quick/261116-kcw-fix-check-config-gates-workstream-inertn/261116-kcw-SUMMARY.md` when done.

The summary must record:
- The before and after output of the finding 1 and finding 2 reproductions, run against
  the rebuilt SDK, plus the correction that the reported `check.config-gates`
  inertness came from the installed v5.1.0 plugin cache CLI and not from the repo code.
- The answer to the handed-in question about other handlers that declare a third
  parameter: dispatch forwards the workstream (`registry.ts:126` and the adapter call
  at the end of `query-dispatch.ts`), so `stateGet` and `checkDecisionCoveragePlan`
  are fine. `check-auto-mode` omitted the parameter in its own signature. 15 further
  `loadConfig(projectDir)` sites ignore the workstream and are parked as WS-01.
- The red output of the new CLI-path gate, then its green output.
- The jq-absent before and after values for both workflow sites.
- The tool gap: `bm-sdk query phase.remove` cannot drop a roadmap phase that has no
  phase directory (it resolves the target by directory match in
  `sdk/src/query/phase-lifecycle.ts` around line 898 and exits "Phase 22 not found"),
  and no roadmap handler covers the case, so ROADMAP.md was edited directly.
</output>

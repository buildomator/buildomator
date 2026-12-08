---
phase: quick-261208-ndg
plan: 01
type: execute
wave: 1
depends_on: []
autonomous: true
requirements: [NDG-01, NDG-02, NDG-03, NDG-04, NDG-05]
files_modified:
  - bin/lib/checkpoint.cjs
  - bin/gsd-tools.cjs
  - skills/resume-work/SKILL.md
  - skills/pause-work/SKILL.md
  - workflows/do.md
  - tests/checkpoint-write-guards.test.cjs
  - tests/session-start-skip-trivial-handoff.test.cjs
  - .github/workflows/check-drift.yml
  - CHANGELOG.md
  - dist/bm/

must_haves:
  truths:
    - "In a normally formatted project (STATE.md position line written by the plugin's own state writer), a PostToolUse checkpoint writes .planning/HANDOFF.json with a non-null phase"
    - "The same project's PreCompact checkpoint also writes HANDOFF.json with a non-null phase, so /compact recovery works"
    - "An idle project (Phase: Not started ...) and an unfilled template placeholder (Phase: [X] of [Y] ...) still write nothing for automatic sources"
    - "Existing parses do not regress: 14 - Backward Compatibility, 04-checkpoint-and-resume and a bare 2 still yield the same phase numbers"
    - "SessionStart after /clear announces an existing meaningful handoff instead of staying silent"
    - "The resume-work skill reads HANDOFF.json and STATE.md through a path form the tooling accepts, so a readable STATE.md is never reported as a failed read"
    - "Freeform save/pause/checkpoint intent routes to /gsd:pause-work instead of falling through to another command"
    - "The checkpoint write-guards suite fails when the parser is broken, so the regression cannot return silently"
  artifacts:
    - path: "bin/lib/checkpoint.cjs"
      provides: "parsePhaseLine accepting the live writer formats, exported for direct unit test"
      contains: "parsePhaseLine"
    - path: "tests/checkpoint-write-guards.test.cjs"
      provides: "auto-postool and auto-compact write coverage against the real writer's position line, plus the parser case table"
    - path: "tests/session-start-skip-trivial-handoff.test.cjs"
      provides: "source: clear coverage for the continuity announce"
    - path: ".github/workflows/check-drift.yml"
      provides: "CI registration for the session-start continuity test"
    - path: "dist/bm/"
      provides: "regenerated bm mirror of bin/, skills/, workflows/, tests/ and .github/"
  key_links:
    - from: "bin/lib/state.cjs:1297 position-line template"
      to: "bin/lib/checkpoint.cjs parsePhaseLine"
      via: "STATE.md Current Position Phase line"
      pattern: "parsePhaseLine"
    - from: "bin/gsd-tools.cjs session-start source gate"
      to: ".planning/HANDOFF.json announce"
      via: "hookInput.source === 'clear'"
      pattern: "source === 'clear'"
---

<objective>
The PostToolUse and PreCompact checkpoint safety nets are dead in every normally formatted project, and the resume path that would consume a handoff has three further breaks. Fix the parser that cannot read its own sibling writer's output, make resume-work's reads work, let SessionStart react to a /clear, and give "save before clear" a route to land on.

Purpose: the "/clear is safe, /bm:resume-work restores position" promise in 7 skills and the README is currently false. This makes it true without touching the promise wording.
Output: a parser that handles the live formats, three markdown and hook fixes, regression coverage in the suite that hid the bug, a regenerated dist/bm, and a CHANGELOG Fixed entry.
</objective>

<execution_context>
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/workflows/execute-plan.md
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@.planning/STATE.md

Source under change:
@bin/lib/checkpoint.cjs
@tests/checkpoint-write-guards.test.cjs
@skills/resume-work/SKILL.md

<verified_defect>
Do not re-derive this. It was reproduced on a throwaway fixture before planning.

The plugin's own state writers emit the position line as
`Phase: 2 (Thin Monitoring Slice with Alerting and Watchdog) {EMDASH} EXECUTING`
from the template at `bin/lib/state.cjs:1297` and `sdk/src/query/state-mutation.ts:607`,
which is `Phase: {phaseNumber}{ (phaseName)}{EMDASH} EXECUTING`, where {EMDASH} is a
literal U+2014 in the data.

`parsePhaseLine` (bin/lib/checkpoint.cjs:55-71) accepts only `N - Name` / `N {EMDASH} Name`,
`NN-slug`, or a bare `N`. It cannot parse the parenthesized form, so it falls through to
`{ number: null, name: <whole string> }`. No writer anywhere emits a `Task:` line, so
`task` is null too. `writeCheckpoint` guard (b) at bin/lib/checkpoint.cjs:398-401 then skips
the write for every non-manual source when `phase === null && task === null`.

Measured: `auto-postool` NOT WRITTEN, `auto-compact` NOT WRITTEN, `manual-pause` WRITTEN.

Guard (b) is CORRECT and load-bearing: it stops idle projects accumulating junk skeleton
handoffs and stops an automatic source blanking a hand-authored file. The bug is entirely in
the parser. Do not weaken the guard.
</verified_defect>

<interfaces>
bin/lib/checkpoint.cjs, current shape:

- `parsePhaseLine(value)` returns `{ number: string|null, name: string|null }`. Module-private
  today, NOT in module.exports (line 508).
- `generateCheckpoint` calls it at lines 254-257: `data.phase = parsedPhase.number` only when
  truthy, `data.phase_name = parsedPhase.name` only when truthy.
- `writeCheckpoint(cwd, { source })`: guard (a) .planning must exist, guard (b) trivial-skip
  for any source other than `manual-pause`.
- `module.exports = { generateCheckpoint, writeCheckpoint, deleteCheckpoint, cmdCheckpoint, scanPhasePlans }`.

bin/gsd-tools.cjs:1359-1360:
`const source = hookInput.source || 'startup';` then
`if (source === 'startup' || source === 'compact') {`.
The gated block only reads HANDOFF.json and writes a system message to stdout and stderr. It
never deletes (D-10 says the resume skill owns deletion), so widening the gate cannot destroy
state.

tests/session-start-skip-trivial-handoff.test.cjs already has `runHook(cwd, source)`, which
feeds `{ source }` on stdin, so a `clear` case needs no new harness.

Test harness convention: these suites are bare `node tests/X.test.cjs` with a zero-dep
`check()` / `assert()` collector and `process.exit(1)` on failure. NOT node:test.

No SDK twin: `grep -rln 'parsePhaseLine\|writeCheckpoint' sdk/src/` is empty, re-confirmed
during planning. This is CJS plus markdown only.
</interfaces>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: Teach parsePhaseLine the live writer formats, with regression coverage in the suite that hid the bug</name>
  <files>bin/lib/checkpoint.cjs, tests/checkpoint-write-guards.test.cjs</files>
  <behavior>
Write the tests FIRST and watch them go red before touching the parser.

Add to tests/checkpoint-write-guards.test.cjs, which is already registered in CI at
.github/workflows/check-drift.yml:46, so this file needs no new CI entry:

1. End-to-end write coverage, the test that would have caught this (NDG-05). Build the
   STATE.md fixture's position line from the SAME template shape the writer uses rather than
   retyping the string: compose it in the test as the phase number, then the name in
   parentheses when present, then the em-dash and `EXECUTING`, with the em-dash built as
   `String.fromCharCode(8212)` so the fixture cannot drift from bin/lib/state.cjs:1297 and no
   literal dash is typed into the test source. Seed a temp `.planning/STATE.md` with a
   `## Current Position` section holding that line plus `Plan: 1 of 3` and
   `Status: In progress`. Assert BOTH `auto-postool` AND `auto-compact` write
   `.planning/HANDOFF.json`, and that the written `phase` is non-null and equals the number in
   the fixture. Two separate checks, one per source.

2. Guard-(b)-still-holds coverage. Two more fixtures, each asserting `auto-postool` writes
   NOTHING: the idle line `Phase: Not started (defining requirements)` from
   bin/lib/state.cjs:1506, and the unfilled template placeholder
   `Phase: [X] of [Y] ([Phase name])` from templates/state.md:21. Both must leave
   HANDOFF.json absent.

3. Parser case table. Export `parsePhaseLine` and assert the parsed number for every string
   below. MUST parse: the parenthesized EXECUTING form yields 2 with name
   `Thin Monitoring Slice with Alerting and Watchdog`; `2 (Name) - EXECUTING` yields 2;
   `2 of 5 (thin-monitoring-slice)` yields 2, the `Phase: N of M (slug)` form emitted by
   bin/lib/gsd2-import.cjs:312; `4 - Checkpoint and Resume` yields 4 with name
   `Checkpoint and Resume`; `04-checkpoint-and-resume` yields 4; `2` yields 2; the bare
   `2 {EMDASH} COMPLETE` form from bin/lib/state.cjs:2007 yields 2. MUST be null:
   `Not started (defining requirements)`, `[X] of [Y] ([Phase name])`, the empty string, and
   undefined. Build every em-dash in these fixtures with `String.fromCharCode(8212)`.
  </behavior>
  <action>
Rewrite `parsePhaseLine` (bin/lib/checkpoint.cjs:55-71) so it takes the leading integer before
any `(`, the word `of`, a comma, or a dash, and add it to `module.exports` so the case table
can test it directly. Keep the existing branches intact so nothing regresses: try the new
parenthesized form first, then the existing dash branch, then the slug branch, then the bare
number, then fall through to `{ number: null, name: str }`.

The new branch matches a leading integer, an optional ` of <token>` segment, then a
parenthesized name: capture the integer as `number` and the paren contents as `name`. Any
trailing status suffix (` {EMDASH} EXECUTING`, ` - EXECUTING`) sits outside the closing paren
and is discarded for free.

Decision on the trailing status suffix, stated as the brief asks: strip it ONLY where the
parentheses already delimit the name, which the new branch gets for nothing, and do NOT add
suffix-stripping to the bare dash branch. In `2 {EMDASH} COMPLETE` the status word occupies
the only name-position token, and the existing dash branch plus its fixture
(`14 - Backward Compatibility` at tests/handoff-write-lock.test.cjs:76) depend on that branch
staying as it is. So: a delimited name wins, an undelimited name is left exactly as it parses
today. Both are asserted in the case table, so the choice is tested rather than half-done.

For the `N of M (slug)` form, run the paren contents through the same de-slug plus title-case
transform the slug branch already uses, but only when the captured name contains hyphens and
no spaces, so `thin-monitoring-slice` becomes `Thin Monitoring Slice`. `phase_name` is
surfaced verbatim in the SessionStart announce string, so it should read the same whichever
writer produced the line.

Anchor the new branch on a leading digit: a line with no leading digit
(`Not started (...)`, `[X] of [Y] (...)`) must still reach the fall-through and yield
`number: null`, because guard (b) is right to skip those.

The em-dash is load-bearing DATA in this parser's character class and in the test fixtures, so
it legitimately appears there. Keep it out of comments and prose.
  </action>
  <verify>
    <automated>Run each of tests/checkpoint-write-guards.test.cjs, tests/handoff-write-lock.test.cjs and tests/checkpoint-status-aware.test.cjs separately with `timeout 60 /opt/homebrew/opt/node@22/bin/node tests/NAME.test.cjs` from the repo root. All three must exit 0. Never run `node --test tests/*.test.cjs`, it hangs on macOS.</automated>
    <human-check>Prove the gate can fail: break the new parenthesized branch, show the new checks red, restore, show green. Prove the fix end to end outside the unit test: in the session scratchpad build a fixture whose Phase line is the real writer's output, run the checkpoint for auto-postool and auto-compact against the pre-fix and the post-fix parser, and show HANDOFF.json absent before and present with a non-null phase after. Run the same before-and-after on an idle fixture and show nothing is written either way.</human-check>
  </verify>
  <done>parsePhaseLine returns the right number for all seven MUST-parse strings and null for all four MUST-be-null strings; auto-postool and auto-compact both write a non-null-phase HANDOFF.json against a writer-shaped STATE.md; idle and placeholder fixtures still write nothing; the three existing checkpoint suites are green; guard (b) at :398 is textually untouched.</done>
</task>

<task type="auto">
  <name>Task 2: Fix the three resume-path breaks, the relative reads, the ignored /clear, and the missing save route</name>
  <files>skills/resume-work/SKILL.md, bin/gsd-tools.cjs, tests/session-start-skip-trivial-handoff.test.cjs, .github/workflows/check-drift.yml, workflows/do.md, skills/pause-work/SKILL.md</files>
  <action>
NDG-02, resume-work reads relative paths. skills/resume-work/SKILL.md step 1 (line 19) and
step 2 (line 22) instruct a Read of `.planning/HANDOFF.json` and `.planning/STATE.md` as
relative paths, and the Read tool requires absolute ones. This is the likely cause of an
observed "Read 2 files, 2 failed" followed by a fall-through to reconstruction on a project
whose STATE.md was perfectly readable. Switch these to Bash `cat` reads, matching what
workflows/resume-project.md:39 already does, and fold step 3's second read of HANDOFF.json
into step 1's single `cat` so the file is read once. Sweep the rest of the skill for the same
relative-Read instruction, including the step 2 reconstruction path that names ROADMAP.md and
the phase SUMMARY.md files, and give those the same treatment. Keep the edit terse: this skill
body loads on every invocation.

NDG-03, SessionStart ignores a clear. In bin/gsd-tools.cjs:1360 widen the gate to also accept
`source === 'clear'`, which is what Claude Code fires after /clear. The gated block only reads
the handoff and emits the continuity system message, so widening it is safe. Add two checks to
tests/session-start-skip-trivial-handoff.test.cjs using the existing `runHook(cwd, 'clear')`
harness: a meaningful handoff under source `clear` DOES emit the `GSD session continuity`
marker, and a trivial handoff (phase null, task null) under source `clear` still does NOT.
Register that test file in .github/workflows/check-drift.yml in the same bare-node `run:` form
as its siblings; it is currently unregistered, so put it beside the checkpoint-write-guards
entry at line 46.

NDG-04, "save before clear" has nowhere to land. The routing table in workflows/do.md has no
save, pause or handoff row, so that intent falls through. Add one row covering save, pause,
checkpoint and "I need to clear context" intent, routing to `/gsd:pause-work`, placed
immediately before the existing "Resuming work" row so the two session-lifecycle routes sit
together and neither shadows the other. One line, same pipe-delimited shape as its neighbours.
Then widen the `description` on skills/pause-work/SKILL.md:3 from "Create context handoff when
pausing work mid-phase" so it also reads as saving before /clear or /compact. Keep it to one
short line: skill descriptions load every invocation, and
bin/maintenance/check-skill-conformance.cjs runs a grow-fail ratchet on the maximum
description length across all skills. Do not regenerate that baseline.

Do NOT add a SessionEnd hook. It was considered and declined: it does fire on /clear with
reason "clear", but its 1.5s default budget and its inability to block make it a weaker
guarantee than the Task 1 parser fix, and not worth the surface area.
  </action>
  <verify>
    <automated>From the repo root, run `timeout 60 /opt/homebrew/opt/node@22/bin/node tests/session-start-skip-trivial-handoff.test.cjs`, then `timeout 60 /opt/homebrew/opt/node@22/bin/node tests/skill-conformance.test.cjs`, then `timeout 120 /opt/homebrew/opt/node@22/bin/node bin/maintenance/check-skill-conformance.cjs`, each separately, all exiting 0. Then confirm the CI registration landed with `grep -c 'session-start-skip-trivial-handoff.test.cjs' .github/workflows/check-drift.yml` returning at least 1.</automated>
    <human-check>Show the new `clear` checks failing with the gate reverted to startup-plus-compact only, then passing with the widened gate. Show the pause-work route by reading the new do.md row back and confirming it sits directly above the Resuming work row.</human-check>
  </verify>
  <done>resume-work loads HANDOFF.json and STATE.md through Bash cat with no relative Read instructions left in the skill; the session-start gate accepts clear and is covered by a positive and a negative check; that test file is registered in check-drift.yml; do.md has a pause-work routing row above the resume row; the pause-work description covers saving before /clear or /compact and the conformance ratchet still passes.</done>
</task>

<task type="auto">
  <name>Task 3: Commit source, regenerate dist/bm, and record the fix in the CHANGELOG</name>
  <files>CHANGELOG.md, dist/bm/</files>
  <action>
Add a Fixed entry to the `## [Unreleased]` section of CHANGELOG.md. State plainly that
automatic checkpoints never wrote in normally formatted projects, because the HANDOFF parser
could not read the position line its own sibling state writer produces, and that this broke
/compact recovery as well as /clear. Name the three smaller resume-path fixes in the same
entry: resume-work's relative reads, the SessionStart gate that ignored a /clear, and the
missing save-before-clear route. Mention that a SessionEnd hook was considered and declined,
with the reason (1.5s default budget, cannot block, weaker than the parser fix). No README
features-table row: this is a bug fix in existing behavior, not a new capability.

Leave the 7 skills (quick, execute-phase, plan-phase, verify-work, ship, mvp-phase,
complete-milestone) and the README "Periodic checkpoint mid-session" row alone. They promised
behavior that was false and becomes true with this fix. Do not delete the promise.

Then do the commit sequence in this order, because `bin/build-bm.cjs --check` builds from
`git ls-files` and false-fails on a dirty tree:
1. Stage the source files by name, never `git add .` and never `-A`: bin/lib/checkpoint.cjs,
   bin/gsd-tools.cjs, skills/resume-work/SKILL.md, skills/pause-work/SKILL.md,
   workflows/do.md, tests/checkpoint-write-guards.test.cjs,
   tests/session-start-skip-trivial-handoff.test.cjs, .github/workflows/check-drift.yml,
   CHANGELOG.md. Commit.
2. Regenerate the mirror with `npm run build:bm`, stage `dist/bm`, commit.
3. Run `npm run check:bm-drift` on the now-clean tree and show it printing PASS.
4. Commit the quick-task planning artifacts. `.planning/` is gitignored but tracked, so a NEW
   file there needs `git add -f` (plain `git add` stages nothing while reporting success).
   Verify afterwards with `git ls-files` that the PLAN and SUMMARY are actually tracked.

No em-dashes or en-dashes in the CHANGELOG prose, the comments or the commit messages. To grep
for dashes, build the characters with python3 `chr(8212)` and `chr(8211)`; never type a literal
dash into a BSD grep pattern and never use a `\|` alternation in BSD grep, both silently never
match on macOS. Never use the word "canonical". No Co-Authored-By line.
  </action>
  <verify>
    <automated>`npm run check:bm-drift` prints PASS on a clean tree (confirm with `git status --porcelain` returning empty first). A python3-built dash scan over the diff of the changed files reports no U+2014 or U+2013 outside the test fixtures and the parser character class. `git ls-files .planning/quick/261208-ndg-fix-the-dead-auto-checkpoint-and-the-bro/` lists the PLAN file.</automated>
    <human-check>Show the bm-drift PASS output and the git log of the three commits in order.</human-check>
  </verify>
  <done>CHANGELOG [Unreleased] carries the Fixed entry; source is committed before dist/bm; check:bm-drift prints PASS on a clean tree; the planning artifacts appear in git ls-files; no stray dashes in prose or commit messages.</done>
</task>

</tasks>

<deferred_items>
Out of scope here, recorded rather than done:

- **State writers do not emit a `Task:` line.** The `task` half of guard (b) can therefore
  never be satisfied from STATE.md, so the guard rests entirely on `phase`. Teaching the
  writers to emit a task position is a larger change across both twins plus the STATE.md
  template, and it is not needed for the checkpoint to work once the phase parses.
- **skills/pause-work/SKILL.md's body still describes `.continue-here.md`** while the actual
  artifact is `.planning/HANDOFF.json`. That is a genuine inaccuracy, but rewriting the skill
  body is a redesign of the pause artifact's documentation, not one of the four scoped fixes.
- **SessionEnd hook: declined, not deferred.** See the CHANGELOG rationale in Task 3.
</deferred_items>

<verification>
- Both automatic checkpoint sources write against a writer-shaped STATE.md; both still skip on
  an idle and on a template-placeholder STATE.md.
- No existing checkpoint parse regresses (write-guards, handoff-write-lock, status-aware
  suites all green).
- SessionStart announces on startup, compact and clear; still silent for a trivial handoff.
- Every new gate was shown failing on known-bad input before being trusted.
- dist/bm regenerated and `check:bm-drift` PASS on a clean tree.
</verification>

<success_criteria>
A project whose STATE.md was written by the plugin itself gets a HANDOFF.json from PostToolUse
and from PreCompact, the resume skill can read it, a /clear announces it, and "save before
clear" has a route. The load-bearing trivial-write guard still protects idle projects, proven
by a test that fails when the parser is broken.
</success_criteria>

<output>
Create `.planning/quick/261208-ndg-fix-the-dead-auto-checkpoint-and-the-bro/261208-ndg-SUMMARY.md` when done
</output>

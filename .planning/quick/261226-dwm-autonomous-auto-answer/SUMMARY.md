---
task: Autonomous default auto-answers grey areas, plus vendored synthesizer resync
quick_id: 261226-dwm
date: 2026-12-26
status: complete
commits:
  - b11e691 fix(sdk): resync the vendored research synthesizer with agents/
  - 2574838 fix(autonomous): decide grey areas without prompting, per the autonomous contract
  - (dist) chore: regenerate dist/bm for the autonomous grey-area fix
---

# Summary

## What was wrong

`workflows/autonomous.md` carries `<autonomous_contract priority="critical">` at
lines 12-20. Line 19 enumerates the only permitted pauses: verification that
needs a human, gaps that survive one auto-retry, milestone audit gaps or tech
debt, and `handle_blocker`. Grey area acceptance is not one of them.

The default path prompted anyway. Line 273 routed the non-interactive case into
`references/autonomous-smart-discuss.md`, whose Sub-step 4 displayed a table per
grey area and then called AskUserQuestion: header `Area {M}/{N}`, question
"Accept these answers for {Area Name}?", options Accept all, Change Q1 through
Change QN, Discuss deeper. A real `/bm:autonomous` run stopped on that and the
user read it as a regression from a model swap or the gsd-to-bm rename. It was
neither. The prompt is written literally in the reference and dates to the
v3.4.10 era, long before the rebrand.

So this was not a preference change. The prompting contradicted the workflow's
own critical contract, and it also made `skills/autonomous/SKILL.md:40` false:
it describes `--interactive` as the mode whose questions are "not auto-answered",
which only distinguishes the two modes if the default auto-answers. Both asked.

## What changed

Sub-step 4 of the smart-discuss reference now takes its own recommendation for
every question and calls no AskUserQuestion. The Change QN, Discuss deeper and
Other branches are gone; none could fire with no user present. What stayed:

- The per-area table, now headed Decision and "Alternative(s) not taken". It is
  the audit record, and keeping the rejected alternatives is what makes a wrong
  auto-decision visible afterwards rather than invisible.
- Claude's Discretion as the recorded outcome where Sub-step 3 could not reach a
  defensible recommendation, instead of forcing a choice.
- Deferred-idea tracking, which Sub-step 3 can still produce on its own.

CONTEXT.md gained one provenance note inside `<decisions>`: the answers were
auto-selected and not confirmed by the user, and `--interactive` or
`/bm:discuss-phase N` is how to decide them yourself. It went inside an existing
section on purpose, because the template is shared byte-for-byte with
discuss-phase output and a new or renamed section would have broken that.

Three other places promised the behavior the contract forbids and now match it:
`workflows/autonomous.md:3`, `:528`, `:746`, and `skills/autonomous/SKILL.md:16`.
The contract block at line 19 was left alone; it was already correct and is the
authority here.

## Also fixed: the vendored synthesizer copy (CI was red)

`tests/sdk-prompts-completeness.test.cjs` runs at `.github/workflows/check-drift.yml:107`
and was 26/27 on a clean HEAD, so master was red before this task started. The
whole diff was one comment line inside a bash block:

    agents/            : # ... (or bm-tools.cjs) in commit step
    sdk/prompts/agents/: # ... (or gsd-tools.cjs) in commit step

History: `2a46947` (2026-12-08) vendored the three init-runner agent definitions
as byte copies of `agents/`, correct at the time. `3d4e5a8` (2026-12-23) renamed
gsd-tools.cjs to bm-tools.cjs tree-wide, updated `agents/` and missed the copy.
So the copy went stale on the first tree-wide edit after it was made, 15 days.
`agents/` is the correct side. Applied the remedy the test's own failure message
prescribes. 27/27 now.

## Checks

- `tests/sdk-prompts-completeness.test.cjs`: 26/27 before, 27/27 after, exit 0.
- Passing, run per file with timeout and the absolute node path:
  `execute-phase-resume-gaps`, `craft-skill-propose-on-fit-guard`,
  `workflow-spawn-model` (5/5), `agent-skills-plugin-form` (7/7),
  `effort-frontmatter`, `legacy-path-sweep`, `bm-parity`, `build-bm-drift`.
  `build-bm-drift` needs 353s and first looked like a hang against a 180s
  timeout; it passes.
- `tests/config-gates-adoption.test.cjs` NOT verified locally, the one gap. It
  stalls at the "fixture matrix" stage and exits 124. Proven pre-existing and not
  caused by this change: a `git archive HEAD` copy stalls at the identical stage
  under a 300s timeout, which is long enough that this is a hang rather than the
  slowness `build-bm-drift` turned out to have. It is CI-registered, so CI is the
  signal for it. Worth a look on its own, separately from this task.
- `dist/bm` regenerated and verified to carry the change: 0 occurrences of
  "Accept these answers" in the built reference, and the built workflow and skill
  carry the corrected pause lists. A stale `dist/bm` is the failure mode that
  would have made this inert for every real user.
- `build-bm --check`: PASS on a clean tree.
- 0 em-dashes and 0 en-dashes in added lines. One pre-existing em-dash on
  `autonomous.md:3` was removed, since that line became partly authored here.

## Not done, deliberately

- No generator for the three vendored agent copies. The gate detects drift but
  nothing regenerates them, so a human still runs the copy. Whether to add a
  `gen:` script in the shape of `gen:state-document` is a separate decision and
  the user has not made it.
- The byte-parity assertion was not weakened. It is correct: all three files are
  plugin-owned, so both copies are ours.
- `workflow.skip_discuss` still defaults to false. Different switch, untouched.
- The `--interactive` code path is untouched and its checklist items still hold.

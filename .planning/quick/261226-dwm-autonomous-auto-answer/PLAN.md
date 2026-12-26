---
task: Autonomous default auto-answers grey areas, plus vendored synthesizer resync
quick_id: 261226-dwm
date: 2026-12-26
status: in-progress
---

# Autonomous default must auto-answer

## Defect

`workflows/autonomous.md` lines 12-20 carry `<autonomous_contract priority="critical">`.
Line 19 names the only permitted pauses: `human_needed` verification, `gaps_found`
after one auto-retry, milestone audit gaps or tech debt, and `handle_blocker`.
Grey-area acceptance is not among them.

The default path prompts anyway. `workflows/autonomous.md:273` routes the
non-interactive case into `references/autonomous-smart-discuss.md`, whose
Sub-step 4 calls AskUserQuestion per grey area ("Accept these answers for
{Area Name}?"). A user hit that on a real run and read it as a regression.

Three other lines promise the behavior the contract already forbids:
`workflows/autonomous.md:3`, `workflows/autonomous.md:528` and `:746`, and
`skills/autonomous/SKILL.md:16`.

`skills/autonomous/SKILL.md:40` already describes `--interactive` as the mode
with questions "not auto-answered", which only becomes true once this lands.

## Changes

1. `references/autonomous-smart-discuss.md` Sub-step 4: auto-accept every
   recommended answer, no AskUserQuestion. Keep the per-area table as the
   audit record. Drop the Change QN, Discuss deeper and Other branches, none
   of which can fire unattended.
2. Same file line 3, plus `workflows/autonomous.md:528` and `:746`: drop the
   "user accepts or overrides per area" claim.
3. `workflows/autonomous.md:3` and `skills/autonomous/SKILL.md:16`: drop grey
   area acceptance from the pause list. Leave the contract at line 19 alone,
   it is the authority.
4. CONTEXT.md provenance: one line marking the answers as auto-selected
   without user confirmation, naming `--interactive` as the way to confirm
   them. No new or renamed section, the structure is shared with discuss-phase.

## Also: vendored synthesizer resync

`tests/sdk-prompts-completeness.test.cjs` runs at `check-drift.yml:107` and is
26/27 on a clean HEAD, so master is red. One comment line differs:
`agents/bm-research-synthesizer.md:58` says `bm-tools.cjs`, the vendored copy
says `gsd-tools.cjs`. `2a46947` (2026-12-08) vendored byte copies; `3d4e5a8`
(2026-12-23) renamed the tool tree-wide and missed the copy. `agents/` is the
correct side. Apply the remedy the test prescribes: copy it over.

## Out of scope

- No generator for the vendored agent copies. That is a separate decision.
- The byte-parity assertion stays as is. It is correct.
- `workflow.skip_discuss` keeps defaulting to false. Different switch.
- The `--interactive` code path is untouched.

## Gates

- `tests/sdk-prompts-completeness.test.cjs` must go 26/27 to 27/27.
- Any test asserting on the touched files, run per file with timeout and
  `/opt/homebrew/opt/node@22/bin/node`.
- dist/bm mirrors workflows, references and skills: rebuild and verify the
  built copy no longer carries the prompt.
- `build-bm --check` PASS on a clean tree.
- No em-dashes or en-dashes. No Co-Authored-By. Named files only when staging.

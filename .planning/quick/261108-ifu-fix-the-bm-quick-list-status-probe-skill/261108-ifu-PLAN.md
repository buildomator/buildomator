---
phase: 261108-ifu-fix-the-bm-quick-list-status-probe-skill
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - skills/quick/SKILL.md
  - dist/bm/skills/quick/SKILL.md
autonomous: true
requirements: [QUICK-261108-ifu]

must_haves:
  truths:
    - "`/bm:quick list` classifies all 79 quick dirs that have a summary as complete, and only the 6 without one as in-progress or abandoned"
    - "The summary probe finds both the current `{quick_id}-SUMMARY.md` name and the legacy bare `SUMMARY.md`"
    - "A missing `status:` frontmatter field no longer makes a finished task read as incomplete"
    - "`status <slug>` and `resume <slug>` resolve the summary by the same rule as `list`"
    - "Filesystem-derived directory names are still sanitized before display and never interpolated into a shell command string"
    - "dist/bm/skills/quick/SKILL.md matches a fresh build from the edited source"
  artifacts:
    - path: "skills/quick/SKILL.md"
      provides: "Summary resolution and status derivation for list, status, resume"
      contains: "*SUMMARY.md"
    - path: "dist/bm/skills/quick/SKILL.md"
      provides: "Generated bm twin of the fixed skill"
      contains: "*SUMMARY.md"
  key_links:
    - from: "skills/quick/SKILL.md"
      to: "workflows/quick.md write path (${QUICK_DIR}/${quick_id}-SUMMARY.md)"
      via: "glob that matches the prefixed and bare summary names"
      pattern: "\\*SUMMARY\\.md"
    - from: "skills/quick/SKILL.md"
      to: "dist/bm/skills/quick/SKILL.md"
      via: "bin/build-bm.cjs regeneration"
      pattern: "SUMMARY"
---

<objective>
Fix the stale summary read path in `skills/quick/SKILL.md`. Three subcommands (LIST, STATUS, RESUME) look for a bare `.planning/quick/{dir}/SUMMARY.md` and gate completion on a `status` frontmatter field. Neither matches what the executor writes, so `/bm:quick list` misreports 68 of 79 finished tasks.

Purpose: the listing is the audit surface for accumulated quick tasks. Right now nearly every row in it is wrong, which makes the 6 genuinely unfinished tasks invisible among 68 false positives.
Output: corrected read path and status rule in the skill source, plus the regenerated bm twin.
</objective>

<decision>
**Narrow read-side fix (option a). Do not touch the executor contract.**

Rationale:
- The write path (`workflows/quick.md:731`) and the orchestrator's own verify (`workflows/quick.md:875`) already agree on `${QUICK_DIR}/${quick_id}-SUMMARY.md`. Only the skill's read path diverged.
- Making the executor write `status:` (option b) would not repair the 79 summaries already on disk, so `list` would keep misreporting every historical task. It fixes nothing we can observe today.
- Existence of the summary is the signal the orchestrator itself uses at line 875. Reusing it keeps one definition of "done" instead of inventing a second.
- `status:` stays supported as an optional refinement where present, so no existing summary loses information.

`## Self-Check: PASSED` (present in 43 of 79 summaries) is deliberately NOT adopted as a signal. It is less common than the summary file itself and would reintroduce the same partial-coverage failure under a new name.
</decision>

<execution_context>
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/workflows/execute-plan.md
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/templates/summary.md
</execution_context>

<context>
@.planning/STATE.md
@./CLAUDE.md
@skills/quick/SKILL.md

Read only the two cited line ranges of the workflow, not the whole file:
- `workflows/quick.md:727-734` (the executor's summary write constraint)
- `workflows/quick.md:874-881` (the orchestrator's own, correct, summary verify)

<interfaces>
<!-- Verified live against this repo's 85 quick dirs. Use directly, no re-derivation. -->

Summary naming on disk (both conventions are live, both must keep working):
  current:  .planning/quick/{dir}/{quick_id}-SUMMARY.md   68 dirs
  legacy:   .planning/quick/{dir}/SUMMARY.md               11 dirs
  absent:   no summary at all                               6 dirs

A single `*SUMMARY.md` glob inside the task directory matches both names.
`find "$d" -maxdepth 1 -name '*SUMMARY.md'` is the quiet, shell-portable form
(a bare zsh glob prints "no matches found" to stderr on the 6 empty dirs).

Frontmatter reality: of the 79 summaries, 42 carry `status:` and the only value
ever written is `complete`. 37 carry no `status:` field. So absence of the field
carries no information and must not be read as incomplete.
</interfaces>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Correct summary resolution and status derivation in the quick skill</name>
  <files>skills/quick/SKILL.md</files>
  <action>
Edit the LIST, STATUS, and RESUME subcommand sections. All three carry the same two faults (bare summary basename, `status` field used as the completion gate) and share one fix, so change them together.

Introduce the resolution rule once, in the LIST section, and have STATUS and RESUME refer back to it by name rather than restating the shell. Keep the file compact: this edit should not grow SKILL.md by more than roughly 10 net lines.

LIST (currently lines 61-98):
- Replace the per-directory existence check and the `frontmatter.get .planning/quick/{dir}/SUMMARY.md status` probe with a summary resolution step: inside each task directory, resolve the newest match for `*SUMMARY.md` via `find "$d" -maxdepth 1 -name '*SUMMARY.md' | head -1`. State inline that the single glob is what covers both the current `{quick_id}-SUMMARY.md` name and the legacy bare `SUMMARY.md`, and that both are present on disk.
- Replace the four status rules with: a resolved summary means `complete ✓`; a resolved summary whose frontmatter carries a `status` value other than `complete` displays that value instead (optional refinement, usually absent, read with `bm-sdk query frontmatter.get` against the RESOLVED path); no summary and directory newer than 7 days means `in-progress`; no summary and 7 days or older means `abandoned? (>7 days, no summary)`.
- Add one short line stating that a missing `status` field is not an incompleteness signal, because most summaries never carry one. This is the rule most likely to be "corrected" back by a future editor, so the reason has to sit next to it.
- Keep the SECURITY paragraph at line 82 intact and unreworded. Append one sentence to it noting that the directory loop variable is shell-expanded and always quoted (`"$d"`), so no filesystem-derived name is interpolated into a command string.
- Leave the display format block and the `No quick tasks found.` behavior as they are.

STATUS (currently lines 100-123):
- Resolve the summary with the LIST rule rather than assuming `SUMMARY.md`.
- Change the `Status:` line to read the derived status (complete, or the frontmatter value when present and not complete, or `no summary yet`).
- Add a `Summary file:` line showing the resolved path, or `none` when nothing resolved. This is what makes a future path regression visible at a glance.

RESUME (currently lines 125-149):
- Resolve the summary with the LIST rule in step 3, and derive the printed status the same way (`complete` when a summary resolved, otherwise `in-progress`).
- Do not add any new confirmation gate or prompt. Behavior stays: print, then spawn.

Also update the SECURITY note at line 182, which claims status fields are read via `bm-sdk query frontmatter.get`. That is now only true for the optional refinement; say so.

No em-dashes or en-dashes in any text you add. SKILL.md already contains 11 pre-existing dashes (in the output-format and notes sections); leave them alone, they are outside this fix. The verify gate checks added diff lines only, not the whole file.

No phase, plan, or wave references in the skill file.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin && for d in .planning/quick/*/; do s=$(find "$d" -maxdepth 1 -name '*SUMMARY.md' 2>/dev/null | head -1); if [ -n "$s" ]; then echo SUM; else echo NON; fi; done | sort | uniq -c | tr -d ' \n' | grep -qx '6NON79SUM' && grep -q '\*SUMMARY\.md' skills/quick/SKILL.md && ! grep -q 'quick/{dir}/SUMMARY\.md' skills/quick/SKILL.md && { git diff HEAD -- skills/quick/SKILL.md; git diff HEAD~1 HEAD -- skills/quick/SKILL.md; } | grep '^+' | grep -c $'\u2014\|\u2013' | grep -qx 0 && echo PASS</automated>
  </verify>
  <done>The resolution rule in SKILL.md, applied to the live `.planning/quick/` tree, classifies 79 dirs as having a summary and 6 as not. No bare `quick/{dir}/SUMMARY.md` path remains in the file. All three subcommands resolve by the same rule. No dashes were introduced.</done>
</task>

<task type="auto">
  <name>Task 2: Regenerate the bm twin and prove the byte-drift gate clean</name>
  <files>dist/bm/skills/quick/SKILL.md</files>
  <action>
`dist/bm` is generated by `bin/build-bm.cjs` and is never hand-edited. Commit Task 1's source edit first, then regenerate.

Order matters: `node bin/build-bm.cjs --check` builds from `git ls-files` against the working tree, so any uncommitted source edit leaks into the fresh build and the gate reports FAIL even when the committed `dist/bm` is correct. The tree must be clean for the check to be a true signal.

1. Confirm Task 1's edit to `skills/quick/SKILL.md` is committed and `git status --porcelain` is empty.
2. Run `node bin/build-bm.cjs` to regenerate.
3. Commit the resulting `dist/bm/skills/quick/SKILL.md` change.
4. With the tree clean again, run `node bin/build-bm.cjs --check` and confirm it passes.

If the check fails on a clean tree, that is a real drift signal: stop and report it rather than hand-editing anything under `dist/bm`.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin && [ -z "$(git status --porcelain)" ] && node bin/build-bm.cjs --check && grep -q '\*SUMMARY\.md' dist/bm/skills/quick/SKILL.md && ! grep -q 'quick/{dir}/SUMMARY\.md' dist/bm/skills/quick/SKILL.md && echo PASS</automated>
  </verify>
  <done>`node bin/build-bm.cjs --check` passes on a clean tree, and the generated twin carries the corrected resolution rule.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| filesystem to terminal | Quick task directory names and summary paths are attacker-influenceable if a hostile repo is cloned, then rendered in the listing |
| filesystem to shell | Resolved summary paths are passed to `find` and `bm-sdk query` |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-ifu-01 | Tampering | LIST display of directory names | mitigate | Existing SECURITY paragraph at SKILL.md:82 is preserved unreworded: strip non-printable and ANSI sequences and path separators before display |
| T-ifu-02 | Elevation of Privilege | shell command construction from filesystem names | mitigate | Directory names reach the shell only as a glob-expanded, always-quoted loop variable (`"$d"`), never as an interpolated command string; the SECURITY paragraph gains one sentence stating this |
| T-ifu-03 | Tampering | `status` frontmatter value rendered in output | mitigate | Read via `bm-sdk query frontmatter.get` as data, rendered as plain text, never eval'd or shell-expanded |
| T-ifu-SC | Tampering | package installs | accept | No package manager install in this plan |
</threat_model>

<verification>
- `/bm:quick list` on this repo shows 79 tasks complete and 6 without a summary, matching the live split.
- Spot-check one legacy bare-summary dir and one prefixed-summary dir: both read as complete.
- `/bm:quick status 3c1`-style lookup on `261107-3c1-require-explicit-model-on-every-workflow` reports complete and prints the resolved `261107-3c1-SUMMARY.md` path.
- `node bin/build-bm.cjs --check` passes on a clean tree.
</verification>

<success_criteria>
- Zero occurrences of a bare `quick/{dir}/SUMMARY.md` read path in `skills/quick/SKILL.md` and its generated twin.
- LIST, STATUS and RESUME all resolve the summary by the same documented rule.
- Completion is gated on summary existence; `status:` is an optional refinement only.
- SECURITY note at SKILL.md:82 preserved, extended with the quoted-loop-variable sentence.
- SKILL.md grew by no more than roughly 10 net lines.
- No em-dashes or en-dashes on any line this plan adds (pre-existing ones in SKILL.md stay untouched).
</success_criteria>

<output>
Create `.planning/quick/261108-ifu-fix-the-bm-quick-list-status-probe-skill/261108-ifu-SUMMARY.md` when done
</output>

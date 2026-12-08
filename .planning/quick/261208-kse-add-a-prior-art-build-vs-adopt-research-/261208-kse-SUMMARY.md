# Quick 261208-kse: Prior-art build-vs-adopt research dimension Summary

**One-liner:** Fifth research dimension returning an advisory adopt/extend/build verdict, routed through SUMMARY.md to the roadmapper and logged in PROJECT.md Key Decisions, with the SDK init runner twin, CI step and release docs.

## Commits
- 7f06049 feat(research): add prior-art dimension (templates in both trees, researcher agent, new-project and new-milestone spawns, skip advisory)
- 8f29b51 feat(research): carry the verdict to the roadmapper (SUMMARY template in both trees, synthesizer, roadmapper)
- 0f980b8 feat(sdk): init runner dimension, tests, CI step, CHANGELOG, README, sdk/dist
- (next) chore: regenerate dist/bm

## Verified (observed output)
- `tests/sdk-prompts-completeness.test.cjs`: RED (16/17, "MISSING sdk/prompts/templates/research-project/PRIOR-ART.md") after adding PRIOR-ART to RESEARCH_TYPES with the fallback file temporarily moved away; GREEN 17/17 after restoring it.
- `npx vitest run init-runner assembled-prompts`: 116/116 pass. With 'PRIOR-ART' removed from RESEARCH_TYPES: 6 init-runner tests FAIL; restored: 116/116.
- `tests/workflow-spawn-model.test.cjs`: 5/5. `check-file-layout.cjs`: PASS (baseline 137).
- `node bin/build-bm.cjs --check`: PASS on clean tree (after dist/bm commit).
- Both template pairs byte-identical (diff). new-project has 5 `gsd:bm-project-researcher` spawns, no `bm:` leakage. Dash scan of every added line: 0.
- Jargon and prose ratchets run and exit 0, but both report "No baseline found" in this checkout, so they did not actually gate anything. No banned marketing words in my added text (grep).
- Not verified: an end-to-end live `/bm:new-project` run producing PRIOR-ART.md (needs a live agent run).

## Deviations
1. **[Rule 1 - plan error] Plan listed 3 assertions to update in init-runner.test.ts; there were many more.** The session counts (4 research -> 5, 10 -> 11 steps, 8 -> 9 sessions, requirements call index 7 -> 8) were also hard-coded. Updated all; the removal check proved they fail without the fifth type. Cost if wrong: a miscount would only make a test red.
2. **[Rule 2] Em-dashes on lines I touched.** Existing "ORCHESTRATOR RULE — CODEX RUNTIME" lines (modified 4 -> 5) and my new lines had em-dashes; I rewrote those lines with a comma/colon so no added line contains a dash. Cost if wrong: cosmetic text drift from sibling untouched copies.
3. **Task ordering:** the synthesizer/roadmapper files_to_read additions and the Key Decisions durability step were written in Task 1's commit (same workflow edits) rather than Task 2's. Content matches the plan.
4. **Plan check "licensePolicy" assertion** in Task 1 verify is trivially satisfied via the catalog file path; the template references `licensePolicy` buckets and `sdk/shared/craft-skill-catalog.json` explicitly.

## Notes
- new-ddd.md line 51 still defers to new-project Steps 6 and 7: no edit needed. CJS twin: no work, as planned.
- STATE.md, PLAN.md, SUMMARY.md and ROADMAP.md not committed or updated, per instructions.

## Self-Check: PASSED

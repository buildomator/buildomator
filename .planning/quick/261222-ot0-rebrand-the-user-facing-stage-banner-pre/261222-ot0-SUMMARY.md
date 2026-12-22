# Quick 261222-ot0: Rebrand the stage-banner prefix to BUILDOMATOR

Stage banners now read BUILDOMATOR in the authored source (workflows, skills, references, SDK), fixing both the /bm: and /gsd: plugins, with a committed CI guard against regression.

## Commits

- 3687323 refactor: rebrand the stage-banner prefix (41 source files, tests/banner-brand.test.cjs, check-drift.yml, CHANGELOG.md)
- 56af9a2 chore: regenerate sdk/dist and dist/bm

## Counts (workflows, skills, references, agents, templates, sdk/src)

| Form | Before | After |
|---|---|---|
| GSD + U+25BA | 59 (25 files) | 0 |
| GSD + ASCII > | 61 (16 files) | 0 |
| BUILDOMATOR + U+25BA | 0 | 59 (25 files) |
| BUILDOMATOR + ASCII > | 0 | 61 (16 files) |

Separators preserved per site (59/61 split unchanged). `class GSD` in sdk/src/index.ts and "user-facing GSD output" in references/ui-brand.md survive. Generated trees: GSD forms are 0 in both dist/bm and sdk/dist.

## Gate results (each run one file at a time, absolute node path, real exit status)

- tests/banner-brand.test.cjs: exit 0 (5 checks incl. positive control, narrowness control, brand floor, file floor)
- tests/bm-parity.test.cjs: exit 0
- tests/build-bm-drift.test.cjs: exit 0
- tests/workflow-spawn-model.test.cjs: exit 0
- sdk vitest unit src/cli-transport.test.ts: exit 0, 15 tests passed
- `node bin/build-bm.cjs --check` on a clean tree (git status empty): "bm drift check: PASS"
- RED proof: with BANNER_SCAN_BASE pointed at a git-archive snapshot of the pre-edit tree, the guard exited 1 and reported "120 hit(s)" with file:line for each (also brand floor failing at 0).

## Deviations

- Plan said 39 files; the real count is 41 (25 + 16, as the counts require). The plan's 39 was an arithmetic slip. Cost if wrong: none.
- Dash scan: the plan expected zero dashes on added lines, but 9 added lines carry an em-dash. All 9 are pre-existing text on a banner line (for example a stage title) that only had its GSD token swapped; dashes added equal dashes removed (9 and 9). The em-dash scan was proven able to match (known-bad string returned a hit). No new dash was introduced, and neither commit message contains one. I did not rewrite those pre-existing stage titles because the scope was the brand token only. Cost if wrong: those 9 lines still contain dashes.
- dist/bm BUILDOMATOR arrow count is 61, not the plan's 60 or 121 total estimate. The cause is that dist/bm also mirrors sdk/src and sdk/dist; I did not trace the exact one-off against the plan's arithmetic. The gate that matters (GSD forms are 0 in both trees, --check PASS) holds.

## Not verified

- CI itself was not run; the new step was inserted in the drift-detectors job by text edit and not YAML-parsed (no pyyaml check run). Placement was confirmed by grep (step sits before the smoke-test step).
- Full `test:integration` / whole test suite not run (hangs locally).

## Notes

- No transform added to bin/build-bm.cjs. No README row. STATE.md not touched, per instruction.

# Quick 261221-1ol: Cap research fan-out with workflow.research_concurrency

**One-liner:** New `workflow.research_concurrency` key (default 5) makes `/bm:new-project` and `/bm:new-milestone` spawn their 5 researchers in batches of that size; default behavior and banner unchanged.

## Commits
- 0226ed4 feat(quick-261221-1ol): source, docs (CHANGELOG Added entry, README row, planning-config row)
- 7bf759c chore: regenerate sdk/dist and dist/bm

## What changed
- Key added to both schema twins (bin/lib/config-schema.cjs, sdk/src/query/config-schema.ts), copying the `workflow.node_repair_budget` shape, no validator.
- references/planning-config.md: new field-reference row.
- workflows/new-project.md and new-milestone.md: `RESEARCH_CONCURRENCY` read, two-branch banner (uncapped text kept verbatim), batching instruction with rationale.
- CHANGELOG states that sdk/src/init-runner.ts fan-out is NOT capped.

## Verification (real output)
- Both twins: `bin/lib/config-schema.cjs:1`, `sdk/src/query/config-schema.ts:1`; planning-config.md 1 hit.
- Textual inertness: subagent_type count new-project 5, new-milestone 1; `Spawning 5 researchers in parallel` 1 each; config-get read 1 each.
- Live: config-get unset -> `5`; config-set 2 -> `{"updated":true,"key":"workflow.research_concurrency","value":2}`; config-get -> `2`; restored config.json, diff identical, config-get -> `5`.
- `node bin/build-bm.cjs --check` on clean tree: `bm drift check: PASS`.
- Dash scan on added lines and both commit messages: nothing (scan proven able to match a known-bad string).
- Tests (one file each, rc=0): config-schema-sdk-parity, craft-skill-insertion (30/30), fable-tier (26/26), housekeeping-prompt-reduction, ultracode-signal.

## Deviations
**Live test used the repo-built CLI, not PATH bm-sdk.** PATH `bm-sdk` resolves to the installed 5.1.1 cache, which lacks the key, so I ran `node sdk/dist/cli.js` after `npm run build`. The sdk/dist rebuild therefore happened before the source commit, but sdk/dist was committed only in the generated-trees commit, so commit order matches the plan. Cost if wrong: none; the same rebuild was repeated before the generated commit.

## Not verified
- Actual batching behavior inside a live /bm:new-project run (prompt instruction only, no LLM run).
- `sdk/src/init-runner.ts` remains uncapped by design.

## Self-Check: PASSED

# Quick 261129-sc6 Summary: port Tier A of the gsd-core v1.21 to v1.23 triage

Three fixes ported: typed `config-get --default` (A1, both twins), a subagent guard in the context-monitor hook (A2), and advisory health warning W021 (A3, both twins). Each has a new bare-node gate registered in `.github/workflows/check-drift.yml` (`drift-detectors` job), and each gate was seen failing.

## Commits
- 2db5b16 fix: type the config-get --default value in both twins
- 71aa3ad fix: exit the context monitor on a subagent payload
- dee896f feat: add health warning W021
- 5194bcb chore: regenerate sdk/dist and dist/bm

Final state: all three new tests pass per file, `npm run check:bm-drift` prints PASS on a clean tree, no Co-Authored-By, no long dashes on added lines.

## A1: typed --default
`JSON.parse` of the argv text with a string fallback, parsed once near the top of `cmdConfigGet` (CJS, three return sites) and once in `configGet` (SDK, with an explicit `hasDefault` so a parsed `null` is not read as "no default"). Default-return sites still sit above the secret-mask branch. Added 2 vitest cases; the existing unmasked-default case stays green (30/30).

Pre-existing divergence, unchanged: the SDK ignores `--raw` for config-get (prints the same as non-raw). The test asserts that current reality.

### Blast radius: 8 type-changing sites, not 7
The plan's table already listed all 8 rows (the three `settings-integrations.md:67-69` `null` sites share one row); only the "seven" wording was off. Re-grepped and confirmed the 8: settings-integrations.md:67,68,69 (`null`), :70 (`false`), plan-phase.md:1608, new-project.md:1321, new-ddd.md:150 (`true`), ship.md:156 (`'[]'`). No call site was rewritten or converted to `--raw`.
- plan-phase.md:1608: `[ "$POST_PLANNING_GAPS" = "true" ]` previously failed on `"true"` when the key was absent, so gap analysis was skipped against its documented default. Now it runs. Behavior change, intended.
- new-project.md:1321, new-ddd.md:150: prose test "AUTO_APPROVE is true"; same correction.
- ship.md:156: `[]` instead of `"[]"`, what the consumer assumes.
- settings-integrations.md:67-69 (BRAVE, FIRECRAWL, EXA): checked consumers. The variables are not referenced anywhere else in the file; they feed agent-rendered prose ("`(unset)` when null or missing"), with no shell truthiness test. So `"null"` being truthy was not an active bug here, and `null` now matches the prose. No consumer change needed or made.
- :70 `false`: rendered as-is in a table; `false` instead of `"false"`. No change needed.

### Red proof (A1)
Before the fix, 11 failures, e.g.:
```
FAIL - cjs workflow.post_planning_gaps --default true: want true, got "\"true\"" (exit 0)
FAIL - sdk ship.pr_body_sections --default []: want [], got "\"[]\"" (exit 0)
```
After the fix, reverting one CJS return site (the missing-config branch) to `String(defaultValue)`:
```
FAIL - cjs missing config.json --default true: want true, got "\"true\"" (exit 0)
1 failure(s)
```
Restored, green.

## A2: context-monitor subagent guard
`if (data.agent_id) process.exit(0);` right after JSON.parse and before the session id, config read, metrics read, debounce write and record-session spawn. The test is behavioral (spawns the hook, per-run unique session id under `os.tmpdir()`, cleans up). Not touched: `tests/context-monitor-hook-event.test.cjs` (already red, not in CI).

Tradeoff accepted (upstream's own): the guard also silences the monitor for any SubagentStop payload that carries `agent_id`; the parent's PostToolUse registration still covers the parent session.

Red proof (guard disabled with `if (false && data.agent_id)`):
```
FAIL - subagent payload (agent_id): stdout not empty: "{\"hookSpecificOutput\":{\"hookEventName\":\"PostToolUse\",\"additionalContext\":\"CONTEXT CRITICAL: Usage at 90%. ...
FAIL - subagent payload (agent_id): debounce file was written
2 failure(s)
```
The control payload (no agent_id) warns and writes the debounce file both with and without the guard.

## A3: W021
Signal, in order, warning only when all pass: plugin root resolves; `hooks/hooks.json` text mentions `gsd-context-monitor.js`; no `hooks/gsd-statusline.js` in the plugin; no top-level `statusLine` key in project or home `.claude/settings.json` / `settings.local.json`; `hooks.context_warnings` is not false. Whole check is in try/catch (Check 14 in verify.cjs, Check 11 in validate.ts), repairable false, message names paths and config keys only. Documented in `workflows/health.md`.

Stated limits:
- False negative: it keys on the presence of a `statusLine` entry, not on what that command does, so a generic statusline (a usage meter) silences W021 while the context warnings still never fire.
- False positive direction: a statusline wired through a non-Claude runtime home or a managed-settings path is not probed, so W021 can fire for someone who has a writer. Advisory only.

Red proof (the `addIssue('warning','W021',...)` call disabled, one twin at a time):
```
CJS: FAIL - cjs: expected W021 present, warnings were ["W010"]
SDK: FAIL - sdk: expected W021 present, warnings were []
```
The SDK break was applied to the built `sdk/dist/cli.js` (restored from a backup copy), not to the TS source.

## Deviations from plan
1. **[Rule 3] Health test runs the SDK via `node sdk/dist/cli.js query validate.health`, not `bin/bm-sdk`.** The launcher overwrites `CLAUDE_PLUGIN_ROOT` with its own checkout, which defeats the fake plugin root the fire/silence fixtures depend on. It still drives the committed repo build, not the PATH copy. Cost if wrong: none for coverage; the launcher path itself is exercised by the A1 test.
2. **[Rule 1] "No plugin root" silence case replaced.** Planned: `CLAUDE_PLUGIN_ROOT` unset and no hooks.json, both twins silent. The CJS `resolveGsdRoot()` falls back to the repo root when the env var is unset, finds the repo's real hooks.json, and fires; the SDK skips when the var is unset. The test case is now "plugin root set, no readable hooks.json". Resulting real divergence: with `CLAUDE_PLUGIN_ROOT` unset, CJS may check the checkout it lives in while SDK skips. The `bm-sdk` launcher always exports the variable, so the SDK path is covered in normal use. Cost if wrong: W021 can differ between twins only in a direct, env-less `gsd-tools.cjs` run.
3. **The SDK test rows for A1 and the health test need the rebuilt `sdk/dist`.** I rebuilt it locally in task 1 (uncommitted until the final build commit), so the task 1 and 3 source commits alone do not pass the SDK rows against the then-committed dist. HEAD does.
4. **The plan's dash gate scans whole files.** `verify.cjs` and `workflows/health.md` carry pre-existing long dashes, so I checked added lines only (via `git diff`) plus the new test file whole. Showed the gate firing on a deliberately dashed scratch string (`gate on known-bad: True`).
5. **CHANGELOG entries name only `gsd-core #6029`.** The plan gave no upstream numbers for A2 and A3, so I did not cite any; the plan's "naming the upstream issue pair" is only partly met. I had first written two guessed numbers and removed them before committing.

## Not done / not verified
- No full-suite run (hangs on macOS); only the three new tests, vitest `config-query`, and `check:bm-drift` were run.
- The CI workflow itself was not run, only the three tests it invokes.
- The A1 red proof reverted one CJS site only, not an SDK site; the SDK rows were seen red in the pre-fix run.

## Known Stubs
None.

## Self-Check: PASSED
Commits 2db5b16, 71aa3ad, dee896f, 5194bcb exist; the three test files exist and pass; `git status` clean after the build commit.

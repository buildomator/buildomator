---
phase: quick-261118-vtm
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - sdk/src/query/commit.ts
  - sdk/src/query/commit.test.ts
  - bin/lib/commands.cjs
  - tests/gitignored-planning-staging.test.cjs
  - workflows/quick.md
  - sdk/dist/
  - dist/bm/
autonomous: true
requirements: [QUICK-261118-vtm]

must_haves:
  truths:
    - "In a repo whose .gitignore contains /.planning/ and which tracks files under .planning/, bm-sdk query commit commits BOTH a tracked modified file and a NEW untracked file under .planning/"
    - "The same repo shape works through the CJS twin (gsd-tools.cjs commit), which today bails with reason skipped_gitignored before reaching git add"
    - "A directory default scope (.planning/ or .) is never force-added, so untracked scratch files under .planning/ are not swept into the commit"
    - "A repo that gitignores .planning/ and tracks nothing there still reports skipped_gitignored (the opt-out keeps its meaning)"
    - "workflows/quick.md step 5.6 stages a brand new PLAN.md in such a repo, so the following git diff --cached check sees it"
    - "The #3061 pathspec invariant still holds: the commit still carries -- <paths> and nothing outside the requested scope leaks in"
    - "--respect-staged still skips re-staging entirely"
  artifacts:
    - path: "sdk/src/query/commit.ts"
      provides: "retry-narrower-or-explicit staging used by commit and commitToSubrepo"
      contains: "add', '-f'"
    - path: "sdk/src/query/commit.test.ts"
      provides: "vitest regression over a real /.planning/-gitignored fixture repo"
      contains: "/.planning/"
    - path: "bin/lib/commands.cjs"
      provides: "same retry in cmdCommit and cmdCommitToSubrepo, plus a narrowed gitignore gate"
    - path: "tests/gitignored-planning-staging.test.cjs"
      provides: "CJS-twin regression over the same fixture shape"
    - path: "workflows/quick.md"
      provides: "git add -f at the four artifact-staging sites with a why-comment"
  key_links:
    - from: "sdk/src/query/commit.ts commit()"
      to: "staging helper"
      via: "explicit scope when --files was supplied, implicit scope for the .planning/ default"
      pattern: "stageP?aths?|stageWithRetry"
    - from: "bin/lib/commands.cjs cmdCommit()"
      to: "staging helper"
      via: "explicitFiles flag selects -f vs -u on retry"
      pattern: "explicitFiles"
  probes:
    - "Both new tests FAIL on the pre-fix tree and PASS on the post-fix tree, and both outcomes are reported in the summary"
    - "npm run check:bm-drift prints PASS on a clean tree"
---

<objective>
`git add <path under .planning>` exits 1 in any repo that gitignores `/.planning/` while tracking files inside it (this repo is exactly that shape). A tracked modified file still gets staged despite the exit 1, but a NEW untracked file is not staged at all, and a mixed list silently drops the new paths. Three call sites mishandle that: the SDK commit handler bails and commits nothing, the CJS twin ignores the exit code and silently drops new files, and `workflows/quick.md` stages nothing so its `git diff --cached` check then reports no work to do.

Fix it with retry-narrower-or-explicit: run the plain `git add` first, and only on a non-zero exit retry once, choosing `-f` when the caller named explicit paths and `-u` when the scope is an implicit directory default.

Purpose: make GSD commits actually land in repos that gitignore `.planning/`, which is the mechanism behind the known "gitignored .planning breaks worktree" trap.
Output: both twins fixed, two fixture-backed regression tests, the four quick.md sites forced, `sdk/dist` and `dist/bm` regenerated.
</objective>

<execution_context>
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/workflows/execute-plan.md
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/templates/summary.md
</execution_context>

<context>
@./CLAUDE.md
@.planning/STATE.md

@sdk/src/query/commit.ts
@sdk/src/query/commit.test.ts
@bin/lib/commands.cjs
@workflows/quick.md

<proven_facts>
Every fact here was measured in throwaway fixture repos or against this repo during planning. Do not re-derive them. If you want to change the design, prove the alternative in a fixture first and report the proof.

1. `.gitignore` line 1 of this repo is `/.planning/`, and 393 files under `.planning/` are tracked.
2. `git add .planning/STATE.md .planning/quick/PLAN.md` exits 1 and stages ONLY STATE.md (the already-tracked path). With `-f` it exits 0 and stages both.
3. The real installed `bm-sdk query commit "test" --files .planning/STATE.md` printed
   `{"committed":false,"reason":"The following paths are ignored ...","exitCode":1}`
   and exited 0, so a caller's `|| echo` fallback reads the failure as success. Nothing was committed.
4. `git add -f .planning/` swept an untracked `.planning/scratch.tmp` in alongside the real artifacts. `git add -u .planning/` exits 0 and stages exactly the tracked modifications. This is why a directory scope must never be forced.
5. `git check-ignore` cannot be used to decide whether to force: without `--no-index` it exits 1 (not ignored) for both a tracked file under the ignored dir and an ordinary file.
6. NEW, found during planning and not in the original brief: `cmdCommit` in `bin/lib/commands.cjs` (around line 275) bails with `reason: 'skipped_gitignored'` BEFORE it ever reaches `git add`, because `core.isGitIgnored(cwd, '.planning')` uses `git check-ignore -q --no-index`, which DOES exit 0 for `.planning` in this repo. Verified live:
   `isGitIgnored('/Users/jnuyens/src/gsd-plugin', '.planning') === true`.
   So on the CJS path the staging fix alone is unreachable in exactly the repo shape this task targets. Task 2 narrows that gate.
</proven_facts>

<interfaces>
From sdk/src/query/commit.ts (already exported, reuse it, do not add a second git runner):

```typescript
export function execGit(cwd: string, args: string[]): { exitCode: number; stdout: string; stderr: string };
```

Current staging sites to replace:
- `commit()` around line 163, inside `for (const file of pathsToCommit)`: `execGit(projectDir, ['add', '--', file])`, bails on non-zero.
  Scope is explicit when `filePaths.length > 0`, implicit when `pathsToCommit` fell back to `['.planning/']` (line 157).
- `commitToSubrepo()` around line 359: `spawnSync('git', ['-C', projectDir, 'add', '--', ...fileArgs])`, bails on non-zero.
  Scope is explicit when `files.length > 0`, implicit for the `['.']` fallback.

From bin/lib/commands.cjs:
- `execGit(args, { cwd })` comes from `core.cjs` and returns `{ exitCode, stdout, stderr }`.
- `cmdCommit()` line 319 already computes `const explicitFiles = files && files.length > 0;` and
  `const filesToStage = explicitFiles ? files : ['.planning/'];`. Use `explicitFiles` as the scope selector.
- `cmdCommitToSubrepo()` around line 405 stages `relativePath` inside `repoCwd`; it errors out earlier when `files` is empty, so that scope is always explicit.
</interfaces>

<design>
One helper per twin, same semantics:

```
stage(cwd, scope, paths):
  first = git add -- <paths>
  if first.exitCode == 0: return first
  retry = scope == 'explicit' ? git add -f -- <paths>
                              : git add -u -- <paths>
  return retry
```

Rules that are load-bearing, not stylistic:
- Detect by the non-zero exit code only. Do NOT match the "paths are ignored" stderr text: it is locale dependent.
- Do NOT use `git check-ignore` to decide whether to force (fact 5).
- NEVER `-f` a directory scope (fact 4). Implicit directory scope retries with `-u`, which stages tracked modifications and nothing else.
- An explicitly named path is explicit intent, and `-f` is the only way a new artifact under an ignored dir can ever be staged.
- Do NOT reuse the commit handler's existing `--force` flag: it means "skip the commit_docs check" and must keep that meaning. No new flag is needed.
- If the retry also fails, report the error in the same shape the code reports today.
- Keep `-- <paths>` on the commit so nothing outside the requested scope leaks in (#3061). Do not widen it.
- Keep `--respect-staged` skipping re-staging entirely.
</design>
</context>

<tasks>

<task type="auto" tdd="true">
  <name>Task 1: SDK twin, fixture-backed test first</name>
  <files>sdk/src/query/commit.test.ts, sdk/src/query/commit.ts</files>
  <behavior>
    New describe block in sdk/src/query/commit.test.ts, exercising the real failure and not the signature. Each test builds its own fixture repo (follow the existing beforeEach style: mkdtemp, git init, git config user.email/user.name) and additionally:
      - writes `.gitignore` containing `/.planning/`
      - creates `.planning/`, writes `.planning/STATE.md`, stages it with `git add -f` and commits it so it is TRACKED
      - modifies `.planning/STATE.md` and writes a NEW untracked `.planning/quick/NEW-PLAN.md`

    - Test 1 (the regression gate): call `commit(['msg', '--files', '.planning/STATE.md', '.planning/quick/NEW-PLAN.md'], tmpDir)`. Assert `committed === true`, and assert BOTH paths appear in `git show --stat --name-only HEAD` (or `git diff-tree --no-commit-id --name-only -r HEAD`) for the resulting commit. Asserting only the handler's returned `files` array is not enough: read the commit.
    - Test 2 (no directory force): same fixture plus an untracked `.planning/scratch.tmp`. Call `commit(['msg'], tmpDir)` with NO `--files`, so the implicit `.planning/` default applies. Assert `committed === true`, the tracked modification IS in the commit, and `scratch.tmp` is NOT in the commit and NOT in the index.
    - Test 3 (retry failure shape): a non-existent explicit path still returns `{ committed: false }` with a non-empty `reason` and no throw.
    - Test 4 (--respect-staged unchanged): in the same gitignored fixture, stage only `.planning/STATE.md` with `git add -f`, then call `commit(['msg', '--respect-staged', '--files', '.planning/STATE.md', '.planning/quick/NEW-PLAN.md'], tmpDir)`. Assert the commit contains STATE.md only, proving no re-staging happened.

    RUN THESE TESTS BEFORE WRITING THE FIX and record the actual failure output. Tests 1 and 2 must be observed failing (Test 1 because the handler returns committed:false with the ignored-paths reason). Report the pre-fix failure text in the summary.
  </behavior>
  <action>
    After watching the tests fail, implement the fix in sdk/src/query/commit.ts per the `<design>` block.

    Add a module-level helper next to `execGit`, for example `stagePaths(cwd, scope, paths)` where `scope` is `'explicit' | 'implicit'`, returning the same `{ exitCode, stdout, stderr }` shape. It runs `['add', '--', ...paths]` first and, only when `exitCode !== 0`, retries once with `['add', '-f', '--', ...paths]` for explicit scope or `['add', '-u', '--', ...paths]` for implicit scope. Keep the existing comment explaining why the `--` separator is there.

    In `commit()`, keep the existing per-path loop so the per-file error message survives, and pass the scope derived from whether `--files` supplied paths (`filePaths.length > 0`). Keep the non-zero bail with its current return shape, now reporting the retry's stderr.

    In `commitToSubrepo()`, replace the inline `spawnSync('git', ['-C', projectDir, 'add', ...])` with the same helper called as `stagePaths(projectDir, files.length > 0 ? 'explicit' : 'implicit', fileArgs)`, preserving the existing `'git add failed'` fallback reason.

    Do not add a flag, do not touch the `--force` flag's meaning, do not touch the commit pathspec, and do not use check-ignore or stderr text matching. Write a short comment at the helper stating why a directory scope retries with `-u` instead of `-f` (forcing a directory sweeps deliberately untracked files into the commit). Keep GSD bookkeeping out of the comment: no task, plan, or phase references in source.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin/sdk &amp;&amp; npx vitest run --project unit src/query/commit.test.ts</automated>
  </verify>
  <done>All four new tests pass, the pre-existing commit.test.ts cases still pass, and the pre-fix failure output of tests 1 and 2 is recorded for the summary.</done>
</task>

<task type="auto" tdd="true">
  <name>Task 2: CJS twin, including the earlier gitignore bail</name>
  <files>tests/gitignored-planning-staging.test.cjs, bin/lib/commands.cjs</files>
  <behavior>
    New `tests/gitignored-planning-staging.test.cjs` using `node:test` + `node:assert`, driving the CJS CLI as a subprocess: `spawnSync(process.execPath, [<repo>/bin/gsd-tools.cjs, 'commit', 'msg', '--files', ...], { cwd: fixtureDir })`. Build fixtures in `fs.mkdtempSync(path.join(os.tmpdir(), ...))`, each with `git init`, local user.email/user.name, `.gitignore` containing `/.planning/`, and a `.planning/config.json` with `{"commit_docs": true}` so the commit_docs gate passes.

    - Test A (the regression gate): fixture tracks `.planning/STATE.md` (staged with `git add -f`, committed), then has a modification to it plus a NEW untracked `.planning/quick/NEW-PLAN.md`. Run the CJS commit with both paths in `--files`. Assert the resulting HEAD commit contains BOTH files, read back via `git diff-tree --no-commit-id --name-only -r HEAD`.
    - Test B (the opt-out still works): fixture gitignores `/.planning/` and tracks NOTHING under `.planning/` (one unrelated tracked file so HEAD exists). Run the CJS commit against a `.planning/` artifact. Assert it reports `skipped_gitignored` and creates no new commit.
    - Test C (no directory force): fixture as in Test A plus an untracked `.planning/scratch.tmp`. Run the CJS commit with NO `--files`. Assert the tracked modification lands and `scratch.tmp` does not.

    RUN THESE BEFORE THE FIX. Tests A and C must be observed failing (today they fail at the `skipped_gitignored` bail, proven fact 6). Test B must pass both before and after: it is the guard proving the narrowing does not break the opt-out. Report the pre-fix output in the summary.
  </behavior>
  <action>
    Two changes in bin/lib/commands.cjs.

    (a) Staging retry, same semantics as Task 1. Add a local helper (for example `stagePathsCjs(cwd, scope, paths)`) built on the existing `execGit(args, { cwd })`: first attempt `['add', '--', ...paths]`, and only on a non-zero exit retry once with `-f` for explicit scope or `-u` for implicit scope. Adding the `--` separator to the first attempt is intentional parity with the SDK twin (it keeps a path that starts with `-` from being read as an option). Use it at the `execGit(['add', file], { cwd })` site around line 334 with scope from the existing `explicitFiles` flag, and at the `execGit(['add', relativePath], { cwd: repoCwd })` site in `cmdCommitToSubrepo` around line 405 with explicit scope (that function errors out earlier when `files` is empty).

    Do NOT change either function's control flow or output JSON shape: both currently continue past a failed add and let `git commit` decide, and the golden parity rows compare the JSON. When the retry also fails, write one warning line to `process.stderr` naming the path so a drop is no longer silent, and continue as today.

    (b) Narrow the `isGitIgnored(cwd, '.planning')` bail around line 275. Today it returns `skipped_gitignored` whenever `.planning` matches a gitignore rule, which in this repo is true, so the staging fix above would be unreachable on this path. Narrow it: skip only when `.planning` is gitignore-matched AND nothing under `.planning/` is tracked, tested with `execGit(['ls-files', '--', '.planning/'], { cwd })` returning empty stdout. A repo that tracks files under an ignored `.planning/` has plainly not opted out, so the commit proceeds; a repo that tracks nothing there keeps the existing skip. Leave `core.cjs`'s `isGitIgnored` and its `--no-index` behavior alone, and add a comment at the gate explaining the tracked-files discrimination.

    If you conclude the narrowing in (b) is wrong, prove the alternative in a throwaway fixture repo first and report the proof. Do not drop (b) on a guess: without it the CJS staging fix is dead code in the target repo shape.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin &amp;&amp; timeout 180 /opt/homebrew/opt/node@22/bin/node --test tests/gitignored-planning-staging.test.cjs</automated>
  </verify>
  <done>Tests A, B and C pass; the JSON output shape of `cmdCommit` and `cmdCommitToSubrepo` is unchanged; the pre-fix failure output of A and C is recorded.</done>
</task>

<task type="auto">
  <name>Task 3: quick.md staging sites, rebuild, gates</name>
  <files>workflows/quick.md, sdk/dist/, dist/bm/</files>
  <action>
    1. In workflows/quick.md change the four plain `git add` invocations to `git add -f`: around line 607 (`git add "${QUICK_DIR}/${quick_id}-PLAN.md"` in step 5.6), line 824 (`git add .planning/STATE.md .planning/ROADMAP.md`), and lines 1079 and 1081 (`git add ${file_list_filtered}` and `git add ${file_list}`). All four name explicit artifact paths, which is the explicit-intent case. Add ONE short comment, at the step 5.6 site, stating why `-f` is mandatory rather than stylistic: without it a brand new artifact under a gitignored `.planning/` is never staged, and the following `git diff --cached` check then reports nothing to do. Do not add a comment at each site.

    2. Rebuild the SDK bundle: `cd sdk && npm run build`. `sdk/dist` is tracked, so the rebuilt output is part of this change.

    3. Regenerate the bm plugin: `cd /Users/jnuyens/src/gsd-plugin && npm run build:bm`.

    4. Run the gates in this order, because `check:bm-drift` builds from `git ls-files` and reports a false FAIL when source edits are uncommitted:
       a. `cd sdk && npm run test:unit` (this project includes the golden policy unit tests).
       b. `cd /Users/jnuyens/src/gsd-plugin && timeout 180 /opt/homebrew/opt/node@22/bin/node --test tests/gitignored-planning-staging.test.cjs` and the same per-file form for `tests/bm-parity.test.cjs` and `tests/build-bm-drift.test.cjs`. Use the absolute node path with `timeout`: `node --test tests/*.test.cjs` hangs locally on macOS. Do not run the full root suite.
       c. Commit everything (source, tests, `sdk/dist`, `dist/bm`). `.planning/` is gitignored here, so any `.planning/` path in the commit needs `git add -f`, otherwise `git add` exits 1 and a chained `&& git commit` is skipped.
       d. On the now-clean tree run `npm run check:bm-drift` and confirm it prints PASS.

    5. Style gates on the staged diff, using `grep -E` and never BRE `\|` alternation (which never matches on BSD grep and makes the gate always pass):
       - long-dash gate, built without typing the characters: `git diff HEAD -U0 | grep '^+' | grep -v '^+++' | python3 -Ic 'import sys,re;sys.exit(0 if not [print(x) for x in sys.stdin if re.search(chr(0x2014)+chr(0x7c)+chr(0x2013), x)] else 1)'` must print nothing and exit 0. Box-drawing U+2500 separators already in commit.ts are fine and are not dashes.
       - the same pipeline with `grep -cie canon` must report 0 (the banned word is spelled out in CLAUDE.md).
       Before trusting either gate, confirm it fails on a known-bad input.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin &amp;&amp; npm run check:bm-drift 2>&amp;1 | tail -5</automated>
  </verify>
  <done>quick.md has `git add -f` at all four sites with one why-comment; `sdk/dist` and `dist/bm` regenerated and committed; SDK unit suite green; the two new regression tests green; `check:bm-drift` prints PASS on a clean tree; both style gates clean and each proven to fail on known-bad input.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| caller to git index | Path lists reach `git add`; forcing the wrong scope can commit files the operator deliberately kept untracked |
| commit message to agent context | Messages are read back by agents, already handled by the existing sanitizer |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-vtm-01 | Tampering | staging retry in commit.ts and commands.cjs | mitigate | Never retry a directory scope with `-f`; directory scope uses `-u`, which stages only tracked modifications. Gated by Task 1 test 2 and Task 2 test C |
| T-vtm-02 | Information disclosure | forced staging of explicit paths | mitigate | Force applies only to paths the caller named, and the commit keeps its `-- <paths>` pathspec so out-of-scope staged files cannot leak in (#3061) |
| T-vtm-03 | Elevation of privilege | narrowed gitignore gate in cmdCommit | mitigate | Gate still skips when nothing under `.planning/` is tracked, so a genuine opt-out repo is never committed to. Gated by Task 2 test B |
| T-vtm-04 | Spoofing | path arguments that look like git options | mitigate | Every attempt and retry keeps the `--` separator |
| T-vtm-SC | Tampering | npm/pip/cargo installs | accept | No new dependencies are installed by this plan |
</threat_model>

<verification>
- `cd sdk && npx vitest run --project unit src/query/commit.test.ts` green, including the four new fixture tests.
- `cd sdk && npm run test:unit` green.
- `timeout 180 /opt/homebrew/opt/node@22/bin/node --test tests/gitignored-planning-staging.test.cjs` green, plus `tests/bm-parity.test.cjs` and `tests/build-bm-drift.test.cjs`.
- `npm run check:bm-drift` prints PASS on a clean tree.
- Pre-fix failure output for SDK tests 1 and 2 and CJS tests A and C is reported alongside the post-fix pass.
- No long-dash character (U+2014 or U+2013) and no `canon`-prefixed banned word on any added line.
</verification>

<success_criteria>
A repo that gitignores `/.planning/` while tracking files inside it can commit both a tracked modification and a brand new artifact under `.planning/` through the SDK handler, the CJS twin, and `workflows/quick.md`, while a repo that tracks nothing under an ignored `.planning/` still skips, and no untracked scratch file is ever swept in by a directory-scope commit.
</success_criteria>

<output>
Create `.planning/quick/261118-vtm-force-stage-planning-paths-so-commits-wo/261118-vtm-SUMMARY.md` when done. Record the pre-fix failure output and the post-fix pass for every new test, plus the `check:bm-drift` result.
</output>

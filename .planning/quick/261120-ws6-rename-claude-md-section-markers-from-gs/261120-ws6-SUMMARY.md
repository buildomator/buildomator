# Quick 261120-ws6: Rename CLAUDE.md section markers GSD: to BM: Summary

Both generator twins now write `<!-- BM:... -->` markers, still locate legacy `GSD:` markers via `locateSection`/`hasSectionStart` (BM tried first, a start and end pair always from one prefix), and migrate legacy sections in place with no duplication. The generated workflow section reads Buildomator.

## Commits
- 8321a20 feat: helpers + BM-only writes in `bin/lib/profile-output.cjs` and `sdk/src/query/profile-output.ts`, rebuilt `sdk/dist`, new `tests/claude-md-markers.test.cjs`
- 1189e79 docs: `templates/claude-md.md`, live `CLAUDE.md` (hand-migrated), two stale comments in `tests/bm-parity.test.cjs`
- 2b079a7 ci: step in `.github/workflows/check-drift.yml`
- ba7f299, 243f949 chore: regenerated `dist/bm` (second one needed because the CI yml is part of dist/bm)

## TDD evidence (tests/claude-md-markers.test.cjs)
RED, before the fix (verbatim; the `EXIT=` blank is a tee/PIPESTATUS artifact, the script printed 4 failures and exits 1 by design):
```
  FAIL - legacy migration in place (cjs): missing BM:project-start
  FAIL - fresh create (cjs): missing BM:project-start
  FAIL - legacy migration in place (sdk): missing BM:project-start
  FAIL - fresh create (sdk): missing BM:project-start
  ok - twin parity on fresh-create marker lines
4 failure(s)
```
GREEN, after the fix and `npm --prefix sdk run build`:
```
  ok - legacy migration in place (cjs)
  ok - fresh create (cjs)
  ok - legacy migration in place (sdk)
  ok - fresh create (sdk)
  ok - twin parity on fresh-create marker lines
all passed
EXIT=0
```

## Verification observed
- Final run, all exit 0: claude-md-markers, bm-parity, build-bm-drift, bm-transform.
- `npm --prefix sdk run test`: 134 files, 2057 tests passed.
- `node bin/build-bm.cjs --check` on a clean tree: PASS, exit 0.
- Dash gate on added lines: 0 hits. No `/gsd:` reference in either twin changed.
- Literal `GSD:` count in both twins is 0 (legacy read uses `MARKER_PREFIXES = ['BM','GSD']` with a template string). Remaining `GSD:` in `templates/claude-md.md`: 1, the documented legacy-form note. In `CLAUDE.md`: 0.
- Not verified: the CI workflow itself was not run (only the same command locally).

## Deviations
1. [Rule 1 - dash rule] `templates/claude-md.md` line 6 of the section list changed from `**Workflow Enforcement** U+2014 Default...` to `**Workflow Enforcement**: Default Buildomator entry points...`, because my edit touched the line and the added-line dash gate flagged it. The other pre-existing em-dash lines in that template are untouched. Cost if wrong: one cosmetic punctuation inconsistency.
2. The `dist/bm` regeneration took two commits (CI yml is mirrored into dist/bm). Cost if wrong: none.

## Known stubs / threat flags
None.

## Self-Check: PASSED

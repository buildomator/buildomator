---
phase: quick-261212-x0u
plan: 01
subsystem: workflows
tags: [new-project, new-milestone, build-vs-adopt, key-decisions]
key-files:
  modified:
    - workflows/new-project.md
    - workflows/new-milestone.md
    - CHANGELOG.md
    - dist/bm/workflows/new-project.md
    - dist/bm/workflows/new-milestone.md
    - dist/bm/CHANGELOG.md
metrics:
  completed: 2026-12-12
---

# Quick 261212-x0u: Gate the build-vs-adopt verdict

An `adopt` or `extend` research verdict now asks the user (take it, build anyway, or flip to the opposite) in both new-project and new-milestone. The chosen verdict is recorded and handed to the roadmapper. All three verdicts log a Key Decisions row. `--auto` takes the research verdict with no prompt.

## Commits

- da19d03: source edits (two workflows, CHANGELOG)
- 6dd3f69: regenerated dist/bm

## Verification (observed)

- Block identity check: `BLOCK IDENTITY PASS` (blocks differ only in Step 7 vs Step 9).
- Style gate on added lines (em/en dash, banned word): `STYLE GATE PASS`.
- `tests/housekeeping-prompt-reduction.test.cjs`: 1 test, 1 pass, 0 fail.
- Auto Mode Detection bullet sits directly after `Roadmap approval: Auto-approve` (line 32).
- `git status --porcelain` empty, then `node bin/build-bm.cjs --check`: `bm drift check: PASS`.
- `git diff --name-only HEAD~2 -- agents templates sdk`: empty.

## Deviations from Plan

None in behavior. The `Resolved Conflicts` reference is tolerant: the block names a `## Resolved Conflicts` section whose heading may carry a suffix such as "Between Researchers", and falls through when absent. The section is emergent (in no template), per the orchestrator correction.

## Self-Check: PASSED

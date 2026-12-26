---
task: output-dash-removal
created: 2026-12-26
status: complete
---

# Quick Task: remove em-dashes from bin/ and hooks/ printed output

## Problem

The project rule is that output never uses an em-dash (U+2014) or en-dash
(U+2013): a period, comma, colon, parentheses or a reword instead. Nothing
checked, so 75 occurrences had accumulated across 34 files in `bin/` and
`hooks/`, including every `Status: PASS` and `Status: FAIL` line the
maintenance checks print.

An earlier report in this session put the number at 23. That was wrong: it
counted only single-line direct print calls and missed strings built then
printed elsewhere.

## Measured scope

535 lines in `bin/` and `hooks/` carry one of the two characters, 536
occurrences. Split:

- 413 lines (417 occurrences) begin with a comment marker. Out of scope.
- 122 lines (123 occurrences) do not:
  - 28 trailing comments on code lines. Fixed, to keep the gate rule simple.
  - 3 parsers that must keep matching the character. Allow-listed.
  - 17 writers of `.planning/` file content. Allow-listed, deferred.
  - 75 printed terminal output. The job.

## Why the 17 writers are deferred

`state.cjs:478` writes a decision entry with an em-dash separator and
`reconcile.cjs:66` splits on exactly that separator. Changing the writer
alone breaks reading back what it wrote, and choosing the replacement
separator is a design call (a summary can itself contain a hyphen). Printed
output had no such coupling, which is why it went first.

## Tasks

1. Reword all 75 printed-output occurrences plus the 28 trailing comments.
   No character swaps: use a period, comma, colon or parentheses.
2. Reword the `verify.cjs` artifact warning to drop a word the project
   style rules forbid. It was in the fix list anyway.
3. Add `tests/output-dash.test.cjs`: fail on any dash on a non-comment-led
   line under `bin/` or `hooks/`, with a 20 entry allow-list carrying a
   reason each, and a liveness check that every entry matches the expected
   line count.
4. Register it in `.github/workflows/check-drift.yml`.
5. Prove the gate red against the real tree before trusting it.
6. Roll the two held `[Unreleased]` entries plus this into 5.4.1, bump the
   three version sites, regenerate `dist/bm`, tag and release.

## Gates

- `build-bm --check` PASS on a clean tree.
- Test battery per file with `timeout` and the absolute node path, exit
  codes read directly.
- Zero dashes and zero banned words on added lines.

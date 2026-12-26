---
task: output-dash-removal
created: 2026-12-26
completed: 2026-12-26
status: complete
---

# Summary: remove em-dashes from bin/ and hooks/ printed output

## What shipped

102 replacements across 35 files: all 75 printed-output occurrences of
U+2014 and U+2013, plus the 28 trailing comments on code lines and the
remainder of the lines those touched. Every one reworded, none swapped for
a hyphen. The `verify.cjs` artifact warning also lost a word the project
style rules forbid, since it was in the fix list anyway.

`tests/output-dash.test.cjs` is the gate, registered in
`.github/workflows/check-drift.yml` right after the banner brand guard.

Released as 5.4.1 together with the two fixes that were waiting in
`[Unreleased]`: the stale `sdk/dist` currency gate and the em-dashes
`check-version-alignment.cjs` was printing in its own output.

## Commits

- `8bc1a18` fix(output): reword the em-dashes out of bin/ and hooks/ terminal output
- `092b5f2` test(output): gate em-dashes and en-dashes out of bin/ and hooks/ output
- `30436e8` chore(release): 5.4.1
- `6c65cc5` chore: regenerate dist/bm for 5.4.1

## How the gate is scoped

It flags any U+2014 or U+2013 on a line under `bin/` or `hooks/` whose
first non-space characters are not a comment marker. Both characters are
built from char codes inside the test, so a repo-wide scan does not read
the detector as a violation.

Two deliberate narrowings, both stated in the failure message:

- Comment-led lines are out of scope, so commenting a line out is not a way
  past the gate. The 413 pure comments in those trees are untouched.
- A trailing comment on a line of code is still scanned. Telling a trailing
  comment from a string needs a tokenizer, and a hand-rolled one desyncs
  quietly and then passes everything. A quote inside a regex character class
  did exactly that to a first attempt at measuring this scope.

Twenty allow-list entries, each with a reason:

- 3 parsers: `checkpoint.cjs:69`, `reconcile.cjs:66`, `roadmap.cjs:692`.
  They read STATE.md and ROADMAP.md text written by older plugin versions.
- 17 writers of `.planning/` file content, deferred with those parsers.

Every entry must match an expected line count. That check caught a real
miscount while the gate was being written: the `Last activity:` writer
snippet matches three lines, not the two listed.

## Verification

Gate proven red before being trusted. Planting one `console.log` with an
em-dash at the end of `bin/lib/intel.cjs` failed the gate naming
`bin/lib/intel.cjs:644`, and it returned to green on restore with the real
fix still in place.

Per file with `timeout` and `/opt/homebrew/opt/node@22/bin/node`, exit
codes read directly rather than through a pipe:

| check | exit |
|---|---|
| output-dash | 0 |
| banner-brand | 0 |
| sdk-dist-current | 0 |
| bm-parity | 0 |
| bm-transform | 0 |
| hooks-smoke | 0 |
| workspace-json-integration | 0 |
| build-bm-drift | 0 |
| bm-tools-alias | 0 |
| check-version-alignment.cjs | 0 |

`build-bm --check`: PASS on a clean tree. `bm-parity` failed mid-task with
drift across the 35 edited files, which was the expected stale `dist/bm`
and cleared on regeneration.

`dist/bm` confirmed to carry the change: the gate file is present, it is
registered in the mirrored workflow, 20 dash occurrences remain under
`dist/bm/bin` and `dist/bm/hooks` (exactly the allow-listed set), and the
reworded `Status: PASS, all N detectors clean` is in the mirrored
`check-drift.cjs`.

Zero em-dashes, zero en-dashes and zero banned words across all 112 added
lines outside `dist/bm`.

## Left open

The 17 `.planning/` file-content writers and their three parsers. Fixing
them means choosing a separator that `reconcile.cjs` can still split on and
that cannot collide with text inside a decision summary, then moving writer
and parser together. The gate allow-lists them by name, so the work is
discoverable rather than forgotten.

Separately noted while in the files: `core.cjs` prints `gsd: warning` in
three places, lowercase. The brand gate's prefix check is case sensitive on
`GSD: ` so it does not catch these. Not touched here, since this task was
scoped to dashes.

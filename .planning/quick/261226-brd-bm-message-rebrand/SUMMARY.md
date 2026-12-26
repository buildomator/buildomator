---
task: Finish the v5.3.0 GSD to BM message rebrand and widen the brand gate
status: complete
created: 2026-12-26
completed: 2026-12-26
---

# Summary

## What was wrong

The user reported seeing a `GSD:` string in output and guessed it might be a
stale install. Both halves turned out to be true, for different strings.

The one they saw was stale. Their session printed
`GSD: Your cached plugin is 16 days old.`, and
`hooks/gsd-staleness-reminder.js:70` has said `BM: ` since v5.3.0. The
session was running the cached `bm/5.1.1`, which predates the rebrand. The
cache holds 4.1.0, 5.1.1, 5.2.0 and 5.3.0; only 5.3.0 says `BM`. Nothing to
fix there.

Five other strings were a real miss. v5.3.0 rebranded 44 message strings and
named two deliberate survivors, but left four messages in
`bin/lib/workspace-json.cjs` (lines 32, 49, 59, 99) and one in
`bin/bm-tools.cjs` (1439) saying `GSD: `. These are misses rather than
intent: `bm-tools.cjs:1445` already said
`BM: workspace.json intelligence injected.` six lines below a sibling still
saying `GSD: workspace.json config read failed`.

## Why the existing guard missed them

`tests/banner-brand.test.cjs` exists for exactly this class and could not
have caught them. Its roots are the prompt tree only (workflows, skills,
references, agents, templates, sdk/src), never `bin/` or `hooks/`, and it
detects only the stage-banner shape, `GSD` plus U+25BA or `GSD >`, never the
`GSD: ` message prefix. Two independent reasons, both of which had to be
fixed for the gate to bite.

## What changed

1. The five strings, brand token only, nothing else in the messages.
2. A second detector in the same test file (same invariant, so not a new
   file): scans `bin/`, `hooks/` and `sdk/src` for the `GSD: ` prefix, with a
   two-entry allow-list for the notices that address a `/gsd:` user on
   purpose, both inside `if (hookIdentity === 'gsd')` in `bin/bm-tools.cjs`.
   Each allow-list entry must match exactly one line, so a stale exemption
   fails rather than rotting. Controls: a positive control, a narrowness
   control over the four non-message GSD forms (`<!-- GSD:marker -->`,
   `GSD_STALENESS_DAYS`, `GSD upstream release:`, prose `GSD`), an
   allow-list control, and a file floor so an emptied walk fails loudly
   instead of passing vacuously.
3. Release 5.4.0: CHANGELOG `[5.4.0]` with a preamble covering all four
   fixes in the section, `plugin.json` and both `marketplace.json` entries
   bumped, `dist/bm` regenerated.

## Deliberately not done

- `bin/bm-tools.cjs:1310` and `:1341`, the two allow-listed notices.
- `hooks/gsd-staleness-reminder.js`, already correct in source.
- Upstream. `get-shit-done-redux` at f4db7c9a has no workspace.json code and
  no `GSD: ` prefix strings. The workspace.json intelligence is
  plugin-native, first landed in `1ce5b46`. No patch to hand over.
- `tests/bm-transform.test.cjs:173`, which asserts a literal `GSD: ` string
  survives the transform. That is transform fidelity, not brand policy.
- `package.json` (2.45.0) and `sdk/package.json` (1.50.0-canary.0), separate
  version lines.
- Nothing pushed, nothing tagged, no GitHub Release. The release itself is
  the user's call.

## Verification

Gate proven to bite: red before the fix naming all five paths, green after.
Allow-list proven live: each of the two entries claimed exactly one line.

Run per file with `timeout` and `/opt/homebrew/opt/node@22/bin/node`, exit
codes captured directly rather than through a pipe:

| test | exit | result |
|---|---|---|
| banner-brand | 0 | all checks passed |
| bm-transform | 0 | All bm-transform tests passed |
| bm-parity | 0 | All bm-parity tests passed |
| version-alignment | 0 | All version-alignment tests passed |
| workspace-json-integration | 0 | All 23 checks passed |
| hooks-smoke | 0 | 22 passed, 0 failed |
| build-bm-drift | 0 | All build-bm-drift tests passed (needs ~6 min) |

`build-bm --check` PASS on a clean tree. `check-version-alignment.cjs` PASS
at plugin 5.4.0 against milestone v5.3 (majors only, so no milestone bump).
`dist/bm/bin/lib/workspace-json.cjs` and `dist/bm/bin/bm-tools.cjs` carry
zero `GSD: workspace.json`, so the fix is live for real users rather than
inert.

## Noticed, not fixed

`bin/maintenance/check-version-alignment.cjs` prints an em-dash in its own
`Status: PASS` line, which breaks the standing no-dash rule in generated
output. One character, but out of scope for a brand-string task, so it is
reported rather than folded in silently.

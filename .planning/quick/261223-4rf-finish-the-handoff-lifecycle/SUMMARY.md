---
quick_id: 261223-4rf
slug: finish-the-handoff-lifecycle
date: 2026-12-23
status: complete
commits:
  - e866eff
---

# Summary: finish the HANDOFF.json lifecycle

Closes the two items left open by 261223-3xy, plus two defects found while
closing them.

## 1. Finished checkpoints are no longer created (guard d)

3xy stopped a leftover checkpoint from commanding a resume. That was the safety
net, not the fix: nothing removed HANDOFF.json when a phase completed, so the
file kept being created in the first place. An automatic source now writes
nothing when the plan scan found plans with none remaining, and
`/bm:execute-phase` clears the checkpoint where it marks the phase complete,
next to the existing clear of its cross-shell handoff.

A phase directory the scan cannot resolve leaves both lists empty. That reads
as unknown rather than done and is still written, which is why guard (d)
requires `completed_tasks` to be non-empty.

## 2. The stale handoff in this repo is gone

It was untracked, dated 2026-11-20, and had been firing a false resume
directive for 33 days. Cleared with `bm-tools.cjs checkpoint --clear`, which
also dogfooded the fix below. Session start now emits no continuity directive
at all.

## 3. `checkpoint.clear` wrote instead of clearing

Found the hard way. Probing whether a native handler existed, I ran `bm-sdk
query checkpoint.clear` against this repo and it replaced the 33-day-old
handoff with an empty manual-pause skeleton. There is no native handler, so the
SDK bridges the call to the CLI as `checkpoint clear`, and `cmdCheckpoint` only
tested for the `--clear` flag, so the positional fell through to the write
path and overwrote the file it was asked to delete.

The original file was restored from a backup taken earlier in the session,
content and mtime, before anything else was done. The bare word `clear` is now
accepted alongside the flag, covered for both spellings.

## 4. A positionless pause could wedge the handoff

That skeleton exposed a flaw in guard (c) from 3xy. Guard (b) lets a manual
pause write a skeleton with no phase and no task, and guard (c) as written
would have protected it, so no automatic checkpoint could ever replace it until
the next resume. Only a pause carrying a phase or task is protected now.

This one was introduced by the previous commit in this session and found within
the hour, by the accident in item 3.

## 5. Hook and CLI messages say BM

The banners were rebranded in 5.2.0 but the diagnostics around them were not,
so a session still opened with "GSD session continuity: ..." and ordinary work
printed "GSD: checkpoint saved". 44 strings across 10 files now read `BM:`, or
`Buildomator` where the full product name reads better (MCP resource titles,
the server start line).

Two still say GSD on purpose: the notice that enables the bm plugin for a
`/gsd:` user, and the upstream release watcher, which really does report on
gsd-core. `tests/bm-transform.test.cjs` keeps its `GSD: plugin path stale`
fixture because that string is synthetic, invented by the test to prove the
transform spares identity tokens, not read from the real manifest.

## Verification

- `tests/checkpoint-write-guards.test.cjs` 25/25, up from 18. New cases cover
  guard (d) for both automatic sources, manual-pause still writing for a
  finished phase, guard (d) not firing on an unresolvable scan, the
  positionless-pause wedge, and both spellings of clear.
- The guard (d) fixture asserts the scan genuinely ran (completed non-empty,
  remaining empty) before asserting no file was written, so the case cannot
  pass vacuously.
- 74 test files green: the full CI subset plus every handoff, hook and
  transform test.
- `build-bm --check` PASS on a clean tree. `hooks.json` parses, 19 entries.
  `check-drift.yml` parses, 14 jobs.
- Dash scan over 215 added lines: 0 em-dashes, 0 en-dashes, 0 banned words.

## Still open

Nothing clears HANDOFF.json when a quick task or a milestone completes, only
when a phase does. Guard (d) covers the common case, since those paths rarely
produce a finished-phase snapshot, but the symmetry is incomplete.

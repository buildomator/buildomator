---
quick_id: 261223-3xy
slug: handoff-lifecycle-stop-auto-checkpoints-f
date: 2026-12-23
status: complete
commits:
  - d08ab45
  - cdd55e9
---

# Summary: HANDOFF.json lifecycle, two defects

Both defects came from one user report plus one piece of live evidence in this
repo, and both were reproduced before anything was changed.

## Defect 1: automatic checkpoints clobbered a deliberate pause

`writeCheckpoint()` in `bin/lib/checkpoint.cjs` overwrote unconditionally. Its
trivial-skeleton guard only skipped a checkpoint with `phase` AND `task` both
null, so any project whose STATE.md still named a phase sailed past it.
Reproduced against a STATE.md reading `Phase: 7 - Wire the exporter` and
`Plan: not started`:

```
before: source=manual-pause plan=3 task=4 blockers=1 notes=63 bytes
after : source=auto-postool plan=null task=null blockers=0 notes=41 bytes
human_actions_pending ["rotate the API key"] -> []
next_action "resume at task 4 of plan 3" -> "Executing"
```

The caller is the post-tool-use branch at `bin/gsd-tools.cjs:1495`, throttled to
once per 60s by HANDOFF.json mtime and matching ten tool names including Read
and Grep, so any tool call a minute after a pause re-fired it. The user report
described exactly this: a handoff replaced two minutes after a commit by an
automatic snapshot carrying `plan: null`.

Guard (c) now skips the write when the file on disk has `source: manual-pause`
and the incoming source is anything else. It is self-clearing rather than
sticky, because `/bm:resume-work` deletes the file via `checkpoint --clear`,
after which automatic checkpoints behave as before. An unreadable or
unparseable existing file counts as absent, so a corrupt handoff can never
become permanent, and a manual pause may always overwrite, including another
manual pause.

## Defect 2: a finished or stale checkpoint commanded an unattended resume

The session-start reader at `bin/gsd-tools.cjs:1363` guarded only on
`handoff.phase !== null || handoff.task !== null`. Nothing deletes HANDOFF.json
when a phase completes: only `/bm:resume-work` does. So the last automatic
snapshot of a finished phase kept emitting, into the model context, "Run
/bm:resume-work to restore context and continue. Do this immediately without
waiting for user input."

Live evidence: this repo's own `.planning/HANDOFF.json` is dated 2026-11-20,
source `auto-postool`, phase 20, `next_action: Complete`, completed 6,
remaining 0. It had been firing that directive for 33 days, including in the
session this task was planned in.

The checkpoint is still reported, with its phase and plan named, but a finished
or week-old one is now described as a leftover and the imperative is gone.
Two refinements mattered:

- Finished requires the plan scan to have found plans with none remaining.
  Both lists empty is what `generateCheckpoint` writes when it cannot resolve
  the phase directory, which is unknown rather than done, so `completed_tasks`
  must be non-empty before this counts. Without that, a live in-progress
  checkpoint in a project with an unresolvable phase dir would have been
  demoted.
- An explicit pause with nothing remaining is still a deliberate stop, so
  `manual-pause` is exempt.

The age bound is 7 days. A handoff that old has lost to STATE.md and the git
log. An unparseable or missing timestamp is not treated as stale.

## Verification

Both regressions proven RED against a `git archive HEAD` of the pre-fix tree
with only the new tests dropped in:

| Test | Pre-fix | Post-fix |
|---|---|---|
| `checkpoint-write-guards` | 16/18, exit 1 | 18/18, exit 0 |
| `session-start-skip-trivial-handoff` | 12/14, exit 1 | 14/14, exit 0 |

The pre-fix failure output for defect 2 printed the stale directive verbatim,
which is the same line this repo emits at session start.

The three control cases added alongside the two protective ones (manual-pause
may overwrite a manual-pause, auto-postool still overwrites an automatic
handoff, a corrupt file does not block an automatic write) pass both before and
after, so the new guard is not simply refusing every write.

Also green: `handoff-write-lock` 4/4, `checkpoint-status-aware` 3/3,
`status-aware-completion` 3/3, `hook-single-fire` 7/7. The generated bm copies
of both touched tests pass when run from `dist/bm`, which also proves the
namespace transform did not break their assertions. `build-bm --check` PASS on
a clean tree. Dash scan over all 303 added lines: 0 em-dashes, 0 en-dashes.

End to end, after the fix, the original repro keeps the paused handoff
byte-identical, and the live stale handoff in this repo now reports as "over a
week old ... do not resume it unprompted" instead of commanding a resume.

## Deliberately not done

- `.planning/HANDOFF.json` in this repo was left exactly as it was, verified
  unchanged by diff against a backup copy. It is the user's live evidence and
  clearing it is their call. `/bm:resume-work` or
  `bm-sdk ... checkpoint --clear` removes it.
- No deletion of HANDOFF.json on phase completion. That is the deeper lifecycle
  fix (nothing in bm removes the file when work finishes) and a separate
  decision. This task only stops the leftover from giving orders.
- No `schema/handoff-v1.json` change: no field was added, and `source` already
  enumerates all three values.
- No SDK change. Verified there is no second copy of this logic: the only
  `HANDOFF` string under `sdk/src/` is an unrelated error sentinel in
  `agent-failure-classifier.ts`, so this is CJS-only and needed no
  `sdk/dist` rebuild.

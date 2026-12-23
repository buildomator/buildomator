---
quick_id: 261223-3xy
slug: handoff-lifecycle-stop-auto-checkpoints-f
date: 2026-12-23
status: planned
---

# Quick Task: HANDOFF.json lifecycle, two defects

Stop automatic checkpoints from downgrading a deliberate manual pause, and stop a
finished or week-old checkpoint from commanding an unattended resume.

## Evidence

Both defects verified against the live tree. Defect 1 reproduced in a scratch repo
whose STATE.md carries `Phase: 7 - Wire the exporter` and `Plan: not started`:

```
before: source=manual-pause plan=3 task=4 blockers=1 notes=63 bytes
after : source=auto-postool plan=null task=null blockers=0 notes=41 bytes
human_actions_pending ["rotate the API key"] -> []
next_action "resume at task 4 of plan 3" -> "Executing"
```

That matches a user report verbatim: a handoff replaced two minutes after a commit
by an automatic snapshot carrying `plan: null`.

Defect 2 is live in this repo. `.planning/HANDOFF.json` is dated 2026-11-20,
source `auto-postool`, phase 20, `next_action: Complete`, `remaining_tasks: []`.
It has fired the auto-resume directive at the start of every session for 33 days,
including the one this task was planned in.

## Root cause

`bin/lib/checkpoint.cjs` `writeCheckpoint()` overwrites unconditionally. Guard (b)
skips a write only when `phase` AND `task` are both null, so a snapshot that has a
phase but no plan and no task still lands and still overwrites a richer file.
The caller is the post-tool-use branch at `bin/gsd-tools.cjs:1495`, throttled to
once per 60s by HANDOFF.json mtime, matching ten tool names including Read and
Grep, so any tool call a minute after a pause re-fires it.

The session-start reader at `bin/gsd-tools.cjs:1363` guards only on
`handoff.phase !== null || handoff.task !== null`. No age bound, no completion
check, and nothing deletes the file when work finishes: only `/bm:resume-work`
clears it, via `checkpoint --clear`.

## Tasks

1. `bin/lib/checkpoint.cjs`: add guard (c) to `writeCheckpoint`. For any source
   that is not exactly `manual-pause`, read the existing HANDOFF.json and skip the
   write when its `source` is `manual-pause`. Unreadable or unparseable counts as
   absent, so a corrupt file is never permanent. Update the function docblock's
   lettered guard list to match. Must still never throw.

2. `bin/gsd-tools.cjs` session-start branch: keep emitting the notice, drop the
   "Do this immediately without waiting for user input" imperative when the
   checkpoint is not live work. Two demoting conditions: finished
   (`remaining_tasks` empty and not a manual pause) and stale (timestamp parses
   and is older than 7 days). Unparseable or missing timestamp is not stale.

3. Extend `tests/checkpoint-write-guards.test.cjs` with five cases for guard (c),
   in its existing `check(name, fn)` style.

4. Extend `tests/session-start-skip-trivial-handoff.test.cjs` for the demotion,
   using its existing `runHook` harness.

5. CHANGELOG.md `[Unreleased]` Fixed entry naming both defects in user terms.

6. Regenerate `dist/bm` (it mirrors `bin/`), then `build-bm --check` PASS on a
   clean tree.

## Scope fence

- `bin/lib/checkpoint.cjs`, `bin/gsd-tools.cjs`, the two tests, CHANGELOG, dist/bm.
- No `schema/handoff-v1.json` change: no new field, and `source` already
  enumerates all three values.
- No sdk/ change. Verified there is no second copy: the only `HANDOFF` string in
  `sdk/src/` is an unrelated error sentinel in `agent-failure-classifier.ts`.
- Do not clear this repo's own stale HANDOFF.json as part of the code fix. It is
  the user's live evidence and clearing it is their call.
- Do not widen into deleting HANDOFF.json on phase completion. Separate decision.

## Gates

- Prove both regressions RED against the pre-fix code before the fix, GREEN after.
- Run every touched test per file with `timeout` and
  `/opt/homebrew/opt/node@22/bin/node`; `node --test tests/*.test.cjs` hangs on macOS.
- Also run the neighbours: `handoff-write-lock`, `checkpoint-status-aware`,
  `status-aware-completion`, `hook-single-fire`.
- No em-dashes or en-dashes anywhere, commit message included. No
  Co-Authored-By. Never `git add .` or `-A`.

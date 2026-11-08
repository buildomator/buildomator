---
phase: 261108-ifu-fix-the-bm-quick-list-status-probe-skill
plan: 01
subsystem: skills
tags: [quick, skill, bm-twin]
key-files:
  modified:
    - skills/quick/SKILL.md
    - dist/bm/skills/quick/SKILL.md
metrics:
  completed: 2026-11-08
---

# Quick 261108-ifu: Fix quick list/status/resume summary probe

LIST, STATUS and RESUME now resolve the summary with `find "$d" -maxdepth 1 -name '*SUMMARY.md'`, covering both `{quick_id}-SUMMARY.md` and legacy `SUMMARY.md`; a resolved summary means complete, and `status:` frontmatter is only an optional refinement.

## Commits
- 8cdabfd: fix: resolve quick task summaries by glob (skills/quick/SKILL.md, +18/-12)
- 8a5c72e: build: regenerate bm twin (dist/bm/skills/quick/SKILL.md)

## Verification (observed)
- Task 1 gate: printed `PASS` (live split 6NON79SUM, glob present, no bare `quick/{dir}/SUMMARY.md`).
- Task 2: clean tree, `node bin/build-bm.cjs --check` printed `bm drift check: PASS`; twin has the glob (2 matches) and 0 bare paths.
- Not run: `/bm:quick list` end to end (skill prose, needs a live session). Only the resolution rule was exercised against the live tree.

## Deviations from Plan

**1. [Rule 1 - Bug] Task 1 verify gate's dash check is ineffective**
- Found during: Task 1. The gate passed while an added line still had an em-dash (`$'—'` pattern does not match under the shell's locale).
- Fix: removed the dash (replaced with a comma), re-checked with a locale-set grep (0 dashes on added lines).
- Cost if wrong: a dash would ship in the skill text.

**2. [Rule 2 - CLAUDE.md] No Co-Authored-By line**
- User's global CLAUDE.md forbids it; the first commit briefly carried one and was amended before any push. Neither final commit has it.
- Cost if wrong: none.

## Notes
SKILL.md net growth: +6 lines. Directory split at verify time: 79 with summary, 6 without.

## Self-Check: PASSED

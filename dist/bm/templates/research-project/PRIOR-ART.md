# Prior Art Research Template

Template for `.planning/research/PRIOR-ART.md`. Answers one question: does an existing open source project already do this job, and should we adopt it, extend it, or build our own.

<template>

```markdown
# Prior Art Research

**Domain:** [domain type]
**Researched:** [date]
**Verdict:** [adopt | extend | build]

The verdict is exactly one of the three literals `adopt`, `extend`, `build`. No other value and no hedged wording is allowed.

- `adopt`: something already does this job. Configure or deploy it, and the roadmap collapses toward integration.
- `extend`: something is close. Fork it or plug into it, and phases are scoped against its extension points.
- `build`: nothing fits.

## Verdict

[One paragraph justifying the verdict. For adopt or extend, name the project and give its repo URL.]

## Candidates Considered

At most five rows. A candidate that cannot fill all five cells is dropped from the table, not listed with blanks.

| Project | Repo | Licence (SPDX) | Last release or commit | What it does not do |
|---------|------|----------------|------------------------|---------------------|
| [name] | [repo URL] | [SPDX id] | [date] | [one specific gap] |

## Disqualifiers

Check each candidate before the verdict is written.

- A licence in the `block`, `flagCopyleft` or `flagSourceAvailable` buckets of `licensePolicy` in `sdk/shared/craft-skill-catalog.json` cannot support `adopt`.
- No release or commit in the last 18 months cannot support `adopt`.

A disqualified candidate stays in the table with the disqualifier named in its "What it does not do" cell, and the verdict falls back to `build`.

## Why Each Candidate Fails

Required when the verdict is `build`. One named, specific failure per candidate, so the reasoning survives into later milestones.

- **[Project]:** [the specific requirement it cannot meet, or the specific disqualifier]

A generic reason such as "not a good fit" is not acceptable.
```

</template>

<guidelines>

**Verdict:**
- Commit to one literal. The roadmapper reads it to decide phase structure, so a softened verdict defeats its purpose.
- The verdict is advisory. It is recorded and acted on by the roadmapper, but it never stops a run and never asks the user to confirm it.

**Candidates:**
- Search for projects that cover the core job, not projects that merely share a keyword.
- Fill all five cells from a primary source: the repo page, the release feed, the licence file.
- A negative claim ("nothing covers this") needs evidence of what was searched, not an absence of results.

**Milestone scope:**
- When researching a milestone, scope the question to the new feature area. `adopt` then means a dependency or service covers that requirement area and phases collapse to integration, never that the project is abandoned.

**Keep it short:**
- This file has no further-reading, see-also or links section. Anything that does not fit the sections above does not belong here.

</guidelines>

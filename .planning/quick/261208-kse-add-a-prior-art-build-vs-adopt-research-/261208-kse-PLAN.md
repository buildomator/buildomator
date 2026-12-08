---
phase: quick-261208-kse
plan: 01
type: execute
wave: 1
depends_on: []
autonomous: true
requirements: [KSE-01, KSE-02, KSE-03]
files_modified:
  - templates/research-project/PRIOR-ART.md
  - templates/research-project/SUMMARY.md
  - sdk/prompts/templates/research-project/PRIOR-ART.md
  - sdk/prompts/templates/research-project/SUMMARY.md
  - agents/bm-project-researcher.md
  - agents/bm-research-synthesizer.md
  - agents/bm-roadmapper.md
  - workflows/new-project.md
  - workflows/new-milestone.md
  - sdk/src/types.ts
  - sdk/src/init-runner.ts
  - sdk/src/init-runner.test.ts
  - sdk/src/assembled-prompts.test.ts
  - sdk/dist/
  - .github/workflows/check-drift.yml
  - CHANGELOG.md
  - README.md
  - dist/bm/

must_haves:
  truths:
    - "A new project run with research enabled produces .planning/research/PRIOR-ART.md carrying exactly one of adopt, extend or build as its verdict"
    - "A new milestone run with research enabled produces the same file scoped to the milestone's new feature area"
    - "An adopt or extend verdict reaches the roadmapper before it derives phases, so phases are scoped to integration rather than a from-scratch build"
    - "An adopt or extend verdict is recorded in PROJECT.md Key Decisions, so a later milestone does not re-derive it"
    - "A verdict never halts a run and never asks the user to confirm it"
    - "A blocked, copyleft, source-available or stale candidate cannot support an adopt verdict"
    - "A user who skips research is told in one line that the build-vs-adopt check was skipped"
    - "The SDK InitRunner spawns the prior-art dimension alongside the other four"
  artifacts:
    - path: "templates/research-project/PRIOR-ART.md"
      provides: "Verdict-shaped prior-art template with a 5-row candidate cap"
      contains: "Verdict"
    - path: "sdk/prompts/templates/research-project/PRIOR-ART.md"
      provides: "Byte-identical SDK prompt mirror of the template"
    - path: "templates/research-project/SUMMARY.md"
      provides: "Build vs Adopt Verdict section ahead of Key Findings"
      contains: "Build vs Adopt Verdict"
  key_links:
    - from: "workflows/new-project.md"
      to: "templates/research-project/PRIOR-ART.md"
      via: "fifth bm-project-researcher Agent() spawn"
      pattern: "research-project/PRIOR-ART.md"
    - from: "workflows/new-milestone.md"
      to: "templates/research-project/PRIOR-ART.md"
      via: "fifth column in the dimension table"
      pattern: "PRIOR-ART.md"
    - from: "agents/bm-roadmapper.md"
      to: ".planning/research/PRIOR-ART.md"
      via: "Step 3 research context load"
      pattern: "PRIOR-ART"
    - from: "sdk/src/init-runner.ts"
      to: "templates/research-project/PRIOR-ART.md"
      via: "RESEARCH_TYPES member drives the template path"
      pattern: "PRIOR-ART"
---

<objective>
Buildomator never asks whether an existing open source project already does the job. All four project-research dimensions are framed as HOW to build (which libraries, which features, which components, which mistakes), so every project starts from the assumption that it will be built from scratch.

This plan adds a fifth research dimension, prior art, that returns a three-way build-vs-adopt verdict, plus the plumbing that makes the verdict count: it reaches the roadmapper before phases are derived, and it survives into later sessions through PROJECT.md.

Purpose: this is the strongest closure-side intervention available against the project's recorded scope asymmetry, because an adopt verdict deletes whole phases before they are ever planned rather than planning them better.

Output: a new PRIOR-ART research template and researcher assignment, verdict plumbing through the synthesizer and the roadmapper, the SDK InitRunner twin, and the CI, CHANGELOG and README gates.
</objective>

<execution_context>
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/workflows/execute-plan.md
@/Users/jnuyens/.claude/plugins/cache/gsd-plugin/bm/5.1.0/templates/summary.md
</execution_context>

<context>
@CLAUDE.md

Read only the ranges named per task. Every anchor below was verified this session; do not re-derive them.

<anchors>
workflows/new-project.md
  795    `## 6. Research Decision` begins. Unconditional AskUserQuestion, NOT gated on research_enabled.
  ~824   `◆ Spawning 4 researchers in parallel...` indicator block with four arrow lines.
  ~833   First of four `Agent(prompt=...)` blocks (Stack). Pitfalls block ends ~996.
  ~1000  Orchestrator rule for the four researcher spawns.
  ~1002  Synthesizer `Agent(prompt=...)` with `<files_to_read>` listing the four research files.
  ~1038  `**If "Skip research":** Continue to Step 7.`
  1214   `## 8. Create Roadmap`; roadmapper `Agent()` `<files_to_read>` lists research/SUMMARY.md.
  1326   AUTO-DECISIONS.md append block (do NOT reuse this; see decision Q4 below).

workflows/new-milestone.md
  257    `## 8. Research Decision`; research_enabled gate at 259.
  ~294   `◆ Spawning 4 researchers in parallel...` with `→ Stack, Features, Architecture, Pitfalls`.
  ~305   Common Agent() structure, one template for all four.
  ~325   Dimension-specific field table: rows EXISTING_CONTEXT, QUESTION, CONSUMER, GATES, FILE.
  ~336   Synthesizer Agent() with `<files_to_read>`.
  445    `## 10. Create Roadmap`; roadmapper Agent() `<files_to_read>`.

agents/bm-project-researcher.md
  ~30    Output table row `| PITFALLS.md | What phases need deeper research flags |`.
  224    `<output_formats>` opens; `## PITFALLS.md` section at 433.
  ~581   `5. **PITFALLS.md** - Always` in the always-write list.
  ~614   Output paths table row `| .planning/research/PITFALLS.md | Domain pitfalls |`.

agents/bm-research-synthesizer.md
  17     "after STACK, FEATURES, ARCHITECTURE, PITFALLS research completes"
  23     "Read all 4 research files (...)"
  47-55  `## Step 1: Read Research Files` with four cat commands.
  64     Per-file extraction bullets.
  121    Confidence table.
  125    `## Step 6: Write SUMMARY.md`
  181    Return-block file list.

agents/bm-roadmapper.md
  264    DDD-mode input `4. .planning/research/SUMMARY.md (if exists)`.
  504    `- research/SUMMARY.md content (if exists - phase suggestions)`
  528    `## Step 3: Load Research Context (if exists)`

sdk/src/types.ts
  616-623  `export type InitStepName =` union, ends `| 'research-pitfalls'`.

sdk/src/init-runner.ts
  43     `const RESEARCH_TYPES = ['STACK', 'FEATURES', 'ARCHITECTURE', 'PITFALLS'] as const;`
  45-51  `RESEARCH_STEP_MAP` record.
  338-342  `sessionCount: RESEARCH_TYPES.length` / `researchTypes: [...RESEARCH_TYPES]` / map.
  409-411  `buildResearchPrompt` reads `templates/research-project/${researchType}.md`.
  464    Synthesis prompt loop over RESEARCH_TYPES, uses `rt.toLowerCase()` as an XML tag name.

sdk/src/init-runner.test.ts
  391    `expect(spawn.researchTypes).toEqual(['STACK', 'FEATURES', 'ARCHITECTURE', 'PITFALLS']);`
  498    `expect(result.artifacts).toContain('.planning/research/PITFALLS.md');`
  689    Template fixture write for an empty SDK dir.

sdk/src/assembled-prompts.test.ts
  212    `join(researchDir, 'PITFALLS.md'),`
  262    `const researchTypes = ['STACK', 'FEATURES', 'ARCHITECTURE', 'PITFALLS'] as const;`

.github/workflows/check-drift.yml
  257    `reconcile-guard:` job. Builds sdk/dist, then a `Run reconcile SDK unit tests`
         step whose body is `cd sdk` then `npx vitest run reconcile`. Add the new
         targeted vitest step in this job, in the same shape.
  278    `node bin/build-bm.cjs --check` closes the job.

sdk/shared/craft-skill-catalog.json
  `licensePolicy` holds four SPDX buckets: `allow` (MIT, Apache-2.0, BSD-2-Clause,
  BSD-3-Clause, ISC), `flagCopyleft` (GPL/LGPL/AGPL/MPL-2.0/EPL-2.0/CDDL-1.0),
  `flagSourceAvailable` (BUSL-1.1, SSPL-1.0, Elastic-2.0, PolyForm-*, Commons-Clause)
  and `block` (NONE, NOASSERTION, UNLICENSED, CC-BY-NC-*, PolyForm-Noncommercial,
  LicenseRef-Proprietary, LicenseRef-All-Rights-Reserved), plus an `obligations` map.
  Reference these bucket names; do not restate the member lists in the template.

templates/project.md
  58     `## Key Decisions` with a `| Decision | Rationale | Outcome |` table.
</anchors>

<resolved_design_decisions>
All five open questions are resolved here. Do not reopen them and do not add a prompt for any of them.

**Q1. Fifth assignment to bm-project-researcher, not a new agent file.**
A new agent file would have to be registered in `sdk/shared/model-catalog.json`, three tables in
`references/model-profiles.md`, `references/agent-contracts.md`, the agent enumeration in
`sdk/src/query/init-complex.ts:107`, the model resolvers in `bin/lib/init.cjs` and
`sdk/src/query/init.ts`, and `sdk/src/init-runner.ts:413`, then rebuilt into both twins and
dist/bm. Against that, bm-project-researcher already carries everything the prior-art job needs:
WebSearch for ecosystem discovery, WebFetch for official sources, Exa and Firecrawl, confidence
levels, and in particular its `Negative Claims Without Evidence` rule, which is exactly the
discipline a `build` verdict demands. The verdict discipline belongs in the template and the
assignment block, not in a new persona. Reuse the agent.

**Q2. new-milestone gets it, scoped to the new feature area.**
Its research block is already framed "Focus ONLY on what's needed for the NEW features" and is
table-driven, so a fifth column is one column of work. A milestone that opens a large new feature
area is exactly where "does a library or service already do this" applies. The verdict vocabulary
shifts at milestone level: `adopt` means a dependency or service covers this requirement area and
the phases collapse to integration, never "abandon the project".

**Q2b. new-ddd needs no edit.** `workflows/new-ddd.md:51` says "Do exactly as in
`workflows/new-project.md` Steps 6 and 7 ... No DDD-specific changes." It inherits the fifth
researcher by reference. Verify this line still reads that way; do not duplicate the spawn into it.

**Q3. It rides along with the research fan-out, plus a one-line skip advisory.**
Two facts settle this. First, new-project's Step 6 is not gated on `research_enabled` at all: it is
an unconditional AskUserQuestion that defaults to "Research first (Recommended)" and auto-defaults
to research in auto mode, so in new-project the prior-art check runs by default already. Second,
new-milestone's `research_enabled` gate only reorders the question's defaults; the user still
chooses both ways. Overriding an explicit user setting would contradict the advisory-only mandate,
and a separate unconditional prior-art prompt would be a second process gate, which this project
forbids. The compromise is informational, not a gate: when the user skips research, emit one line
naming what was skipped and how to get it later. No prompt, no branch.

**Q4. The verdict reaches the roadmapper through SUMMARY.md and the roadmapper's own
files_to_read, and survives in PROJECT.md Key Decisions.**
bm-roadmapper reads only `.planning/research/SUMMARY.md` from the research directory, so PRIOR-ART.md
alone would never reach it. Three connections, all required:
  1. SUMMARY.md gains a `## Build vs Adopt Verdict` section placed BEFORE `## Key Findings`, and the
     synthesizer reads PRIOR-ART.md to fill it.
  2. Both roadmapper spawns add `.planning/research/PRIOR-ART.md` to `<files_to_read>`, and
     bm-roadmapper Step 3 gains the consumption rule.
  3. Durability: on `adopt` or `extend`, append one row to PROJECT.md `## Key Decisions`. That table
     loads with PROJECT.md every session, which is what stops a later milestone re-deriving the
     verdict. Do NOT use `.planning/AUTO-DECISIONS.md`: that log is specifically for prompts
     auto-approved under `workflow.auto_approve_non_critical`, and nothing here is a prompt.

**Q5. Four concrete mechanisms stop it producing noise.**
  1. **The template has no list section.** PRIOR-ART.md is a verdict literal, a candidate table
     capped at five rows, and a per-candidate failure section. There is no "further reading" or
     "see also" heading to dump into.
  2. **Four hard fields per candidate row:** repo URL, SPDX licence id, last release or last commit
     date, and one line on what it does not do. A candidate that cannot fill all four is dropped
     rather than listed. A loosely related repo cannot produce a release date and a specific gap,
     so this is the filter that does the work.
  3. **Licence and activity are disqualifiers applied before the verdict.** A licence in `block`,
     `flagCopyleft` or `flagSourceAvailable`, or no release or commit in 18 months, cannot support
     `adopt`; the row stays with the disqualifier named and the verdict falls to `build`.
  4. **The verdict is the only thing downstream reads.** SUMMARY.md carries the verdict plus at most
     the top candidate, so a reader who skims past PRIOR-ART.md still gets the one load-bearing
     line, and nothing else sits in the path.
</resolved_design_decisions>

<twin_determination>
Stated explicitly as the gate requires.

**CJS twin: no work.** `bin/lib/` contains no research-dimension enumeration. The only
bm-project-researcher reference in CJS is `resolveModelInternal(cwd, 'bm-project-researcher')` at
`bin/lib/init.cjs:454` and `:516`, which resolves a model and is unaffected by a fifth assignment.
Verified by grep over `bin/` for PITFALLS and for the researcher name.

**SDK twin: real work, and it is not optional.** `sdk/src/init-runner.ts` is the programmatic SDK
orchestrator of the same new-project research fan-out, exported from the SDK index. It carries its
own `RESEARCH_TYPES` array, a `RESEARCH_STEP_MAP`, and a matching `InitStepName` union in
`sdk/src/types.ts`. Leaving it out would mean a headless SDK init silently lacks the build-vs-adopt
check, which is exactly the twin divergence this project guards against.

**Template mirror: two copies, hand-maintained.** `sdk/prompts/templates/research-project/` is a
byte-identical copy of `templates/research-project/` (confirmed identical by diff). There is no sync
script and no parity gate, so the new template and the SUMMARY.md edit must be applied to both paths
by hand and verified identical with `diff`.

**sdk/dist is tracked** (680 files under git). Editing `sdk/src/**` requires
`npm --prefix sdk run build` and committing the resulting `sdk/dist` changes.

**dist/bm is a byte mirror** and must be regenerated last, from a clean tree.
</twin_determination>
</context>

<tasks>

<task type="auto">
  <name>Task 1: Add the prior-art research dimension</name>
  <files>templates/research-project/PRIOR-ART.md, sdk/prompts/templates/research-project/PRIOR-ART.md, agents/bm-project-researcher.md, workflows/new-project.md, workflows/new-milestone.md</files>
  <action>
Create `templates/research-project/PRIOR-ART.md` following the shape of its four siblings (a short purpose line, a `<template>` block holding a fenced markdown skeleton, then a `<guidelines>` block). Read `templates/research-project/PITFALLS.md` once to match the house style; do not read the other three.

The template skeleton must contain, and must contain nothing else of substance:

  - A header block with `**Domain:**`, `**Researched:**` and `**Verdict:**`. The verdict field is
    constrained to exactly one of the three literals `adopt`, `extend`, `build`, stated in the
    template as a hard constraint, not a suggestion. Define them: `adopt` means something already
    does this, so configure or deploy it and the roadmap collapses toward integration; `extend`
    means something is close, so fork it or plug into it and phases get scoped against its seams;
    `build` means nothing fits.
  - `## Verdict` with a one-paragraph justification and, for `adopt` or `extend`, the named project
    plus its repo URL.
  - `## Candidates Considered`, a table capped at FIVE rows with columns
    `| Project | Repo | Licence (SPDX) | Last release or commit | What it does not do |`.
    State the cap in the template and state that a candidate which cannot fill all five cells is
    dropped from the table rather than listed with blanks.
  - `## Disqualifiers` explaining that a licence in the `block`, `flagCopyleft` or
    `flagSourceAvailable` buckets of `sdk/shared/craft-skill-catalog.json`, or no release or commit
    in 18 months, cannot support an `adopt` verdict: the candidate stays in the table with the
    disqualifier named and the verdict falls back to `build`. Reference the bucket names and the
    file path; do not restate the SPDX member lists, and do not invent a second classifier.
  - `## Why Each Candidate Fails` required when the verdict is `build`: one named, specific failure
    per candidate, so the reasoning survives into later milestones. Write into the template that a
    generic failure such as "not a good fit" is not acceptable here.

Do NOT add a further-reading, see-also, resources or links section. The absence is the noise control.

Copy the finished file byte for byte to `sdk/prompts/templates/research-project/PRIOR-ART.md` and confirm with `diff`.

Extend `agents/bm-project-researcher.md` at the four anchors in the context block: the output table row near line 30, a `## PRIOR-ART.md` section inside `<output_formats>` placed after the `## PITFALLS.md` section that begins at line 433, the always-write list near line 581, and the output-paths table near line 614. The new output-format section restates the verdict constraint and the five-row cap so the agent carries it even when the template is truncated. Do not add a new role, tool or philosophy section: the existing tool strategy and the `Negative Claims Without Evidence` rule already cover this job (see Q1).

In `workflows/new-project.md` Step 6: change the spawning indicator near line 824 to five researchers with a fifth arrow line for prior art, and add a fifth `Agent(prompt=...)` block after the Pitfalls block that ends near line 996. Model it on its siblings exactly: `<research_type>`, `<milestone_context>` with the greenfield and subsequent split, `<question>`, `<files_to_read>`, `${AGENT_SKILLS_RESEARCHER}`, `<downstream_consumer>`, `<quality_gate>`, `<output>`. Keep the spawn arguments identical in shape to the siblings: `subagent_type="gsd:bm-project-researcher"`, `model="{researcher_model}"`, `description="Prior-art research"`. The `gsd:` namespace is required in source; build-bm transforms it to `bm:`, so writing `bm:` here breaks that direction. `model=` stays the shell-resolved `{researcher_model}` placeholder the siblings use; never write prose telling the agent to omit it.

The prior-art question is "Does an existing open source project already do this, and if so should we adopt it, extend it, or build our own?". The downstream consumer text says the verdict feeds roadmap creation and must commit to one of the three literals. The quality gate text asserts: verdict is one of the three literals; every candidate row has all five cells; licence and activity checked against the catalog buckets before `adopt`; a `build` verdict names a specific failure per candidate.

Update the orchestrator rule near line 1000 from four researcher calls to five.

In `workflows/new-milestone.md` Step 8: change the indicator near line 294 to five researchers and add Prior Art to the dimension list, then add a fifth column to the dimension-field table near line 325. Fill all five rows (EXISTING_CONTEXT, QUESTION, CONSUMER, GATES, FILE) with the milestone framing from Q2: `adopt` here means a dependency or service covers this requirement area so the phases collapse to integration, never "abandon the project". FILE is `PRIOR-ART.md`. Update the orchestrator rule from four to five.

Add the skip advisory in both workflows (Q3). In new-project, at the `**If "Skip research":**` line near 1038, and in new-milestone at the equivalent skip branch, emit one line before continuing, along the lines of: research skipped, so the build-vs-adopt prior-art check did not run; run `/gsd:new-milestone` with research, or `/gsd:research-phase`, to get it. One line, no prompt, no branch, no blocking.

Check no-dash compliance on every file you touched before finishing:
`python3 -c "import sys,pathlib;d=[chr(8212),chr(8211)];[print(f'{p}:{i+1}:{l.rstrip()}') for p in sys.argv[1:] for i,l in enumerate(pathlib.Path(p).read_text().splitlines()) if any(c in l for c in d)]" <files>`
Never type a literal dash into a BSD grep pattern and never use a `\|` alternation in BSD grep: both silently never match on macOS.
  </action>
  <verify>
    <automated>test -f templates/research-project/PRIOR-ART.md &amp;&amp; diff -q templates/research-project/PRIOR-ART.md sdk/prompts/templates/research-project/PRIOR-ART.md &amp;&amp; python3 -c "
import pathlib,sys
t=pathlib.Path('templates/research-project/PRIOR-ART.md').read_text()
assert all(w in t for w in ['adopt','extend','build','Candidates Considered','Disqualifiers','licensePolicy' if 'licensePolicy' in t else 'craft-skill-catalog.json']), 'template missing required sections'
for f in ['workflows/new-project.md','workflows/new-milestone.md','agents/bm-project-researcher.md']:
    s=pathlib.Path(f).read_text()
    assert 'PRIOR-ART' in s, f+' not wired'
    assert chr(8212) not in s and chr(8211) not in s, f+' has a dash'
np=pathlib.Path('workflows/new-project.md').read_text()
assert np.count('subagent_type=\"gsd:bm-project-researcher\"')==5, 'expected 5 researcher spawns'
assert 'bm:bm-project-researcher' not in np, 'bm: namespace leaked into source'
print('PASS')
" &amp;&amp; /opt/homebrew/opt/node@22/bin/node bin/maintenance/check-file-layout.cjs</automated>
  </verify>
  <done>PRIOR-ART.md exists in both template paths and is byte-identical; the template carries the three verdict literals, the five-row candidate cap, the catalog-bucket disqualifiers and no links section; new-project spawns five researchers with the gsd: namespace intact; new-milestone's dimension table has a fifth column; the researcher agent documents the PRIOR-ART output format; both workflows emit the skip advisory; no dashes anywhere.</done>
</task>

<task type="auto">
  <name>Task 2: Plumb the verdict to the roadmapper and make it durable</name>
  <files>templates/research-project/SUMMARY.md, sdk/prompts/templates/research-project/SUMMARY.md, agents/bm-research-synthesizer.md, agents/bm-roadmapper.md, workflows/new-project.md, workflows/new-milestone.md</files>
  <action>
This is the half that makes the verdict count. Without it, PRIOR-ART.md is a file nothing reads: the roadmapper's `<files_to_read>` names only `.planning/research/SUMMARY.md` from the research directory.

In `templates/research-project/SUMMARY.md`, insert a `## Build vs Adopt Verdict` section immediately after `## Executive Summary` and BEFORE `## Key Findings`, so the roadmapper meets it first. The section holds the verdict literal, one sentence of justification, and for `adopt` or `extend` the named project with its repo URL and licence. At most the top candidate appears here: the full table stays in PRIOR-ART.md (Q5 mechanism 4). Copy to `sdk/prompts/templates/research-project/SUMMARY.md` and confirm with `diff`.

In `agents/bm-research-synthesizer.md`, update the five anchors from the context block: the spawned-by line at 17, the "all 4 research files" line at 23, the Step 1 cat list at 47 to 55, the per-file extraction bullets at 64, and the return-block file list at 181. Add a PRIOR-ART bullet to the extraction list and a row to the confidence table near 121. In Step 6, instruct it to emit the `## Build vs Adopt Verdict` section and to copy the verdict literal through verbatim rather than paraphrasing it: a paraphrase that softens `adopt` into "consider adopting" defeats the whole mechanism.

In both workflows, add `- .planning/research/PRIOR-ART.md` to the synthesizer `Agent()` `<files_to_read>` (new-project near line 1002, new-milestone near line 336).

In both workflows, add `- .planning/research/PRIOR-ART.md (Build-vs-adopt verdict - if exists)` to the roadmapper `Agent()` `<files_to_read>` (new-project Step 8 near line 1214, new-milestone Step 10 near line 445).

In `agents/bm-roadmapper.md`, extend `## Step 3: Load Research Context (if exists)` at line 528 with the verdict consumption rule, add PRIOR-ART.md to the orchestrator-input list at line 504, and add it to the DDD-mode input list at line 264. The rule: an `adopt` verdict means phases are scoped to configuring, deploying and integrating the named project, not rebuilding its capability, so the phase count should drop; an `extend` verdict means phases are scoped against the named project's extension seams; a `build` verdict changes nothing. The verdict informs phase structure but requirement coverage is still mandatory: every requirement must still map to exactly one phase. Do not change how the roadmapper derives or validates phases beyond this.

Durability (Q4 point 3). In both workflows, right after the synthesizer returns and the research-complete banner is displayed, add a step that reads the verdict from `.planning/research/SUMMARY.md` and, when it is `adopt` or `extend`, appends one row to the `## Key Decisions` table in `.planning/PROJECT.md` using the existing `| Decision | Rationale | Outcome |` columns: decision names the verdict and the project, rationale is the one-sentence justification, outcome is `- Pending`. Surface the verdict prominently in the banner, then continue. It never halts the run and never asks the user to confirm it. Do not touch `.planning/AUTO-DECISIONS.md`.

Re-run the dash check from Task 1 over every file touched here.
  </action>
  <verify>
    <automated>diff -q templates/research-project/SUMMARY.md sdk/prompts/templates/research-project/SUMMARY.md &amp;&amp; python3 -c "
import pathlib
s=pathlib.Path('templates/research-project/SUMMARY.md').read_text()
assert '## Build vs Adopt Verdict' in s, 'verdict section missing'
assert s.index('## Build vs Adopt Verdict') < s.index('## Key Findings'), 'verdict must precede Key Findings'
for f in ['agents/bm-research-synthesizer.md','agents/bm-roadmapper.md','workflows/new-project.md','workflows/new-milestone.md','templates/research-project/SUMMARY.md']:
    t=pathlib.Path(f).read_text()
    assert 'PRIOR-ART' in t or 'Build vs Adopt' in t, f+' not wired'
    assert chr(8212) not in t and chr(8211) not in t, f+' has a dash'
for f in ['workflows/new-project.md','workflows/new-milestone.md']:
    t=pathlib.Path(f).read_text()
    assert t.count('.planning/research/PRIOR-ART.md') >= 2, f+' needs PRIOR-ART in both synthesizer and roadmapper files_to_read'
    assert 'Key Decisions' in t, f+' missing the PROJECT.md durability step'
print('PASS')
"</automated>
  </verify>
  <done>SUMMARY.md carries the verdict section ahead of Key Findings in both template paths; the synthesizer reads PRIOR-ART.md and copies the verdict literal through verbatim; both workflows pass PRIOR-ART.md to the synthesizer and to the roadmapper; bm-roadmapper Step 3 scopes phases on an adopt or extend verdict without changing coverage validation; an adopt or extend verdict appends a PROJECT.md Key Decisions row with no prompt and no halt.</done>
</task>

<task type="auto">
  <name>Task 3: SDK twin, CI registration, and release docs</name>
  <files>sdk/src/types.ts, sdk/src/init-runner.ts, sdk/src/init-runner.test.ts, sdk/src/assembled-prompts.test.ts, sdk/dist/, .github/workflows/check-drift.yml, CHANGELOG.md, README.md, dist/bm/</files>
  <action>
**SDK twin.** Add `| 'research-prior-art'` to the `InitStepName` union in `sdk/src/types.ts` (line 616 to 623). In `sdk/src/init-runner.ts`, add `'PRIOR-ART'` to `RESEARCH_TYPES` at line 43 and the matching `'PRIOR-ART': 'research-prior-art'` entry to `RESEARCH_STEP_MAP`. Nothing else in that file needs editing: `buildResearchPrompt` already interpolates the type into both `templates/research-project/${researchType}.md` and `.planning/research/${researchType}.md`, and `PRIOR-ART` resolves correctly for both because the template Task 1 created is named `PRIOR-ART.md`.

One thing to check rather than assume: the synthesis prompt loop near line 464 builds an XML-ish tag from `rt.toLowerCase()`, which yields `<research_prior-art>`. A hyphen is legal in an XML name, so this needs no change, but read that block and confirm nothing else in the file assumes an alphanumeric type before you move on.

**SDK tests.** Update the three assertions in `sdk/src/init-runner.test.ts` (the `researchTypes` equality at 391, the artifacts assertion at 498, the template fixture at 689) and the two in `sdk/src/assembled-prompts.test.ts` (212, 262) to include the fifth dimension. Run them per file:
`cd sdk &amp;&amp; npx vitest run init-runner assembled-prompts`

**Prove the gate can fail.** The `researchTypes` equality is the gate that keeps the SDK twin honest. Temporarily remove `'PRIOR-ART'` from `RESEARCH_TYPES`, run the init-runner test, capture the red output in the commit-time report, then restore. A gate nobody has seen fail is not a gate.

**CI registration.** The updated tests are vitest, not bare node, so they belong in the `reconcile-guard` job at `.github/workflows/check-drift.yml:257`, which already builds sdk/dist and runs targeted vitest. Add one step in that job, after the existing `Run reconcile SDK unit tests` step and before the parity tests, in the same shape as its sibling:

```
      - name: Run init-runner research-dimension tests
        run: |
          cd sdk
          npx vitest run init-runner
          npx vitest run assembled-prompts
```

`cd` does not persist between steps, so the `cd sdk` has to be inside this step's own body.

**Build order matters.** Commit the source first, because `build-bm --check` builds from `git ls-files` and will false-fail on a dirty tree:
  1. `npm --prefix sdk run build`, then stage the changed `sdk/dist` files by name.
  2. Stage every source file by name. Never `git add .` and never `git add -A`.
  3. Commit source plus sdk/dist.
  4. `node bin/build-bm.cjs` to regenerate `dist/bm`, commit that as its own commit.
  5. `node bin/build-bm.cjs --check` on the now-clean tree. It must print PASS.

**Release docs.** Add an `### Added` bullet to the `## [Unreleased]` section of `CHANGELOG.md`. Note for framing: the craft-skill catalog expansion already sitting in `[Unreleased]` is not released, and master is well ahead of origin unpushed, so this joins the same pending section rather than opening a new version heading. Add a row to the `## Added features beyond upstream` table in `README.md` (section starts at line 167), with `Command / hook` pointing at `templates/research-project/PRIOR-ART.md` and the two workflows.

Both files are scanned by the jargon and prose ratchets (their `TARGETS` are exactly `README.md` and `CHANGELOG.md`), which fail loud and never regenerate their baseline. Run both after editing:
`node bin/maintenance/check-user-docs-jargon.cjs` and `node bin/maintenance/check-user-docs-prose.cjs`.
Write plainly: no em-dashes or en-dashes, no rule-of-three triads, no "seamless", "robust", "leverage", "ensures", "systematic", "powerful", "elevate". Also avoid the "one true official version" adjective that this project bans outright; it is named in the project memory and in the verify gate below, which builds it from character codes so this plan never spells it.

Use `/opt/homebrew/opt/node@22/bin/node` with a timeout for any bare-node test; plain `node --test tests/*.test.cjs` hangs locally on macOS.
  </action>
  <verify>
    <automated>cd /Users/jnuyens/src/gsd-plugin &amp;&amp; python3 -c "
import pathlib
assert \"'research-prior-art'\" in pathlib.Path('sdk/src/types.ts').read_text(), 'InitStepName not extended'
ir=pathlib.Path('sdk/src/init-runner.ts').read_text()
assert \"'PRIOR-ART'\" in ir, 'RESEARCH_TYPES not extended'
assert \"'research-prior-art'\" in ir, 'RESEARCH_STEP_MAP not extended'
ci=pathlib.Path('.github/workflows/check-drift.yml').read_text()
assert 'npx vitest run init-runner' in ci, 'new test not registered in CI'
for f in ['CHANGELOG.md','README.md']:
    t=pathlib.Path(f).read_text()
    assert 'PRIOR-ART' in t or 'prior art' in t.lower(), f+' missing release note'
    assert chr(8212) not in t and chr(8211) not in t, f+' has a dash'
    assert ''.join(map(chr,[99,97,110,111,110,105,99,97,108])) not in t.lower(), f+' uses the banned adjective'
print('PASS')
" &amp;&amp; (cd sdk &amp;&amp; npx vitest run init-runner assembled-prompts) &amp;&amp; /opt/homebrew/opt/node@22/bin/node bin/maintenance/check-user-docs-jargon.cjs &amp;&amp; /opt/homebrew/opt/node@22/bin/node bin/maintenance/check-user-docs-prose.cjs &amp;&amp; git status --porcelain | python3 -c "import sys;d=sys.stdin.read().strip();print('TREE CLEAN' if not d else 'DIRTY:\n'+d);sys.exit(0 if not d else 1)" &amp;&amp; /opt/homebrew/opt/node@22/bin/node bin/build-bm.cjs --check</automated>
  </verify>
  <done>The SDK twin spawns five research dimensions and its tests assert the fifth; the removal-and-restore run showed the init-runner test red and then green again; the new vitest step is registered in the reconcile-guard job in the same form as its sibling; sdk/dist is rebuilt and committed; CHANGELOG [Unreleased] and the README features table both carry the new dimension and pass the jargon and prose ratchets; dist/bm is regenerated and build-bm --check prints PASS on a clean tree.</done>
</task>

</tasks>

<threat_model>
## Trust Boundaries

| Boundary | Description |
|----------|-------------|
| Public web to researcher prompt | The prior-art researcher fetches repo pages, READMEs and release feeds and summarizes them into PRIOR-ART.md, which the synthesizer and the roadmapper then read as planning input. Untrusted third-party text crosses into a prompt that steers phase structure. |
| Licence metadata to adopt verdict | A licence string read off a repo page drives an adopt-versus-build call with legal consequences for the user's project. |

## STRIDE Threat Register

| Threat ID | Category | Component | Disposition | Mitigation Plan |
|-----------|----------|-----------|-------------|-----------------|
| T-kse-01 | Tampering | PRIOR-ART.md as roadmapper input | mitigate | The template admits only a verdict literal, a five-row table with fixed columns, and per-candidate failures. There is no free-text links or further-reading section for fetched content to land in, and the roadmapper's consumption rule changes phase scoping only, never requirement coverage validation. |
| T-kse-02 | Information disclosure | Licence classification driving an adopt verdict | mitigate | Reuse the existing SPDX buckets in `sdk/shared/craft-skill-catalog.json` rather than a second classifier; anything in `block`, `flagCopyleft` or `flagSourceAvailable` cannot support `adopt`, and the disqualifier is named in the row so the user can see the call. |
| T-kse-03 | Repudiation | A verdict lost between sessions | mitigate | An adopt or extend verdict is written into the PROJECT.md Key Decisions table, which reloads every session, and a build verdict records a named failure per candidate so a later milestone does not silently re-derive it. |
| T-kse-SC | Tampering | npm, pip or cargo installs | accept | This plan installs no packages. It edits markdown, two TypeScript constants and their tests, and rebuilds committed artifacts. No package legitimacy gate applies. |
</threat_model>

<verification>
1. `diff -q` proves both template pairs are byte-identical across `templates/` and `sdk/prompts/templates/`.
2. `workflows/new-project.md` contains exactly five `subagent_type="gsd:bm-project-researcher"` spawns and no `bm:bm-project-researcher`.
3. `/opt/homebrew/opt/node@22/bin/node tests/workflow-spawn-model.test.cjs` passes, proving the fifth spawn's `model=` argument is a shell-built fragment.
4. `cd sdk && npx vitest run init-runner assembled-prompts` passes, and was shown failing with `'PRIOR-ART'` removed from `RESEARCH_TYPES`.
5. `node bin/maintenance/check-file-layout.cjs` passes.
6. Both user-docs ratchets pass over the edited README and CHANGELOG.
7. `node bin/build-bm.cjs --check` prints PASS on a clean tree.
8. Dash scan over every touched file returns nothing, using `chr(8212)` and `chr(8211)` built in python3, never a literal dash in a BSD grep pattern.
</verification>

<success_criteria>
- A research-enabled new-project or new-milestone run writes `.planning/research/PRIOR-ART.md` whose verdict is exactly one of `adopt`, `extend`, `build`.
- The verdict appears in SUMMARY.md ahead of Key Findings and in the roadmapper's `<files_to_read>`, so it lands before phases are derived.
- An `adopt` or `extend` verdict is recorded in PROJECT.md Key Decisions and surfaced prominently, with no prompt and no halt anywhere in the path.
- A blocked, copyleft, source-available or 18-month-stale candidate cannot produce an `adopt` verdict.
- A user who skips research gets one advisory line naming the skipped check.
- The SDK InitRunner carries the fifth dimension, its tests assert it, CI runs those tests, and both committed mirrors (`sdk/dist`, `dist/bm`) are regenerated with `build-bm --check` PASS on a clean tree.
</success_criteria>

<deferred_items>
Genuinely useful, deliberately out of scope. Do not implement these in this plan.

1. **A prior-art check at phase level.** `/bm:plan-phase` research (`bm-phase-researcher`) asks how to implement a phase and never asks whether a library already implements it. That is the same gap one level down, with a different agent and a different template set.
2. **Turning a verdict into roadmap surgery.** This plan makes the roadmapper scope phases against an adopt or extend verdict when it first derives them. It does not touch an already-written ROADMAP.md, so a verdict arriving after roadmapping has no effect. A `/bm:review-backlog`-style reconciliation pass is a separate change.
3. **A general adopt-a-dependency subsystem.** No pin file, no trust gate, no config surface for adopted projects. The craft-skill catalog already does that shape of work for skills, and extending it to whole projects is its own milestone.
4. **A templates-to-sdk/prompts parity gate.** The two template trees are hand-maintained with no sync script and no CI check, so they can silently diverge. Worth a bare-node parity test in check-drift.yml, but it is a pre-existing gap this plan only has to respect, not close.
5. **A config key to disable the prior-art dimension independently of research.** Q3 deliberately avoids a new config surface. If the advisory line proves noisy in practice, that is the follow-up.
</deferred_items>

<output>
Create `.planning/quick/261208-kse-add-a-prior-art-build-vs-adopt-research-/261208-kse-SUMMARY.md` when done.
</output>

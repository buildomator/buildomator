<purpose>
Generate a UI design contract (UI-SPEC.md) for frontend phases. Orchestrates bm-ui-researcher and bm-ui-checker with a revision loop. Inserts between discuss-phase and plan-phase. UI-SPEC.md locks spacing, typography, color, copywriting, and design system decisions before the planner creates tasks, preventing design debt from ad-hoc styling during execution.
</purpose>

<required_reading>
@${CLAUDE_PLUGIN_ROOT}/references/ui-brand.md
</required_reading>

<available_agent_types>
Valid GSD subagent types (use exact names — do not fall back to 'general-purpose'):
- gsd:bm-ui-researcher — Researches UI/UX approaches
- gsd:bm-ui-checker — Reviews UI implementation quality
</available_agent_types>

<process>

## 1. Initialize

```bash
INIT=$(bm-sdk query init.plan-phase "$PHASE")
if [[ "$INIT" == @file:* ]]; then INIT=$(cat "${INIT#@file:}"); fi
AGENT_SKILLS_UI=$(bm-sdk query agent-skills bm-ui-researcher)
AGENT_SKILLS_UI_CHECKER=$(bm-sdk query agent-skills bm-ui-checker)
```

Parse JSON for: `phase_dir`, `phase_number`, `phase_name`, `phase_slug`, `padded_phase`, `has_context`, `has_research`, `commit_docs`.

**File paths:** `state_path`, `roadmap_path`, `requirements_path`, `context_path`, `research_path`.

Detect sketch findings:
```bash
SKETCH_FINDINGS_PATH=$(ls ./.claude/skills/sketch-findings-*/SKILL.md 2>/dev/null | head -1 || true)
```

Resolve UI agent models:

```bash
UI_RESEARCHER_MODEL=$(bm-sdk query resolve-model bm-ui-researcher 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const o=JSON.parse(s);console.log((o.data??o).model||"inherit")}catch{console.log("inherit")}})')
if [ -z "$UI_RESEARCHER_MODEL" ] || [ "$UI_RESEARCHER_MODEL" = "inherit" ]; then UI_RESEARCHER_MODEL_ARG=""; else UI_RESEARCHER_MODEL_ARG="model=\"$UI_RESEARCHER_MODEL\","; fi
UI_CHECKER_MODEL=$(bm-sdk query resolve-model bm-ui-checker 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const o=JSON.parse(s);console.log((o.data??o).model||"inherit")}catch{console.log("inherit")}})')
if [ -z "$UI_CHECKER_MODEL" ] || [ "$UI_CHECKER_MODEL" = "inherit" ]; then UI_CHECKER_MODEL_ARG=""; else UI_CHECKER_MODEL_ARG="model=\"$UI_CHECKER_MODEL\","; fi
```

Check config:

```bash
UI_ENABLED=$(bm-sdk query config-get workflow.ui_phase 2>/dev/null || echo "true")
```

**If `UI_ENABLED` is `false`:**
```
UI phase is disabled in config. Enable via /gsd:settings.
```
Exit workflow.

**If `planning_exists` is false:** Error — run `/gsd:new-project` first.

## 2. Parse and Validate Phase

Extract phase number from $ARGUMENTS. If not provided, detect next unplanned phase.

```bash
PHASE_INFO=$(bm-sdk query roadmap.get-phase "${PHASE}")
```

**If `found` is false:** Error with available phases.

## 3. Check Prerequisites

**If `has_context` is false:**
```
No CONTEXT.md found for Phase {N}.
Recommended: run /gsd:discuss-phase {N} first to capture design preferences.
Continuing without user decisions — UI researcher will ask all questions.
```
Continue (non-blocking).

**If `has_research` is false:**
```
No RESEARCH.md found for Phase {N}.
Note: stack decisions (component library, styling approach) will be asked during UI research.
```
Continue (non-blocking).

**If `SKETCH_FINDINGS_PATH` is not empty:**
```
⚡ Sketch findings detected: {SKETCH_FINDINGS_PATH}
   Validated design decisions from /gsd:sketch will be loaded into the UI researcher.
   Pre-validated decisions (layout, palette, typography, spacing) should be treated as locked — not re-asked.
```

## 4. Check Existing UI-SPEC

```bash
UI_SPEC_FILE=$(ls "${PHASE_DIR}"/*-UI-SPEC.md 2>/dev/null | head -1)
```


**Parse flags from `$ARGUMENTS`:** `--refresh` (force-regenerate, re-spawn researcher), `--view` (print existing to stdout and exit).

**If exists AND no `--refresh` AND no `--view`:** auto-use existing. Emit a one-line notice and proceed to step 4.5, then step 7 (checker) on the existing UI-SPEC:

```
UI-SPEC.md already exists for Phase {N}, using it.
To force-regenerate, re-invoke with --refresh.
To print the existing spec, re-invoke with --view.
Path: ${UI_SPEC_FILE}
```

**If exists AND `--view`:** display file contents, exit cleanly.

**If exists AND `--refresh`:** continue to step 5 (re-spawn researcher with existing as baseline).

**If does not exist:** continue to step 5 (spawn researcher to generate).

## 4.5. Propose a catalog skill on fit

Build the match scope from phase data only (one quoted argument, never a path or eval target):

```bash
SCOPE=$(printf '%s' "$PHASE_INFO"; [ -n "$UI_SPEC_FILE" ] && head -40 "$UI_SPEC_FILE")
MATCH=$(bm-sdk query craft-skill.match "$SCOPE" 2>/dev/null || echo '{"candidates":[]}')
# keep only candidates targeting an agent this flow spawns
MATCH=$(printf '%s' "$MATCH" | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{let j;try{j=JSON.parse(s)}catch{j={}}const A=["bm-ui-researcher","bm-ui-checker"];j.candidates=(j.candidates||[]).filter(c=>(c.target_agents||[]).some(a=>A.includes(a)));console.log(JSON.stringify(j))})')
```

If `candidates` is empty, continue silently to step 5 (or step 7 on the existing-spec path). Otherwise Read `references/craft-skill-propose-on-fit.md`, apply Step 2, then Step 3b when `--auto` is in `$ARGUMENTS` else Step 3a, inserting each candidate into whichever of bm-ui-researcher / bm-ui-checker appears in that candidate's `target_agents`, substituting that agent for `bm-executor` in the question line, insert command and log lines.

On `inserted:true` remember the (agent, id) pair as `CRAFT_SKILL_UI_ID` or `CRAFT_SKILL_UI_CHECKER_ID`, then re-capture before the spawn so the Step 5 / Step 7 prompt carries the inserted skill (the Step 1 capture predates the insert):

```bash
AGENT_SKILLS_UI=$(bm-sdk query agent-skills bm-ui-researcher)
AGENT_SKILLS_UI_CHECKER=$(bm-sdk query agent-skills bm-ui-checker)
```

## 5. Spawn bm-ui-researcher

Display:
```
BUILDOMATOR ► UI DESIGN CONTRACT — PHASE {N}
◆ Spawning UI researcher...
```

Build prompt:

```markdown
Read ~/.claude/agents/bm-ui-researcher.md for instructions.

<objective>
Create UI design contract for Phase {phase_number}: {phase_name}
Answer: "What visual and interaction contracts does this phase need?"
</objective>

<files_to_read>
- {state_path} (Project State)
- {roadmap_path} (Roadmap)
- {requirements_path} (Requirements)
- {context_path} (USER DECISIONS from /gsd:discuss-phase)
- {research_path} (Technical Research — stack decisions)
- {SKETCH_FINDINGS_PATH} (Sketch Findings — validated design decisions, CSS patterns, visual direction from /gsd:sketch, if exists)
</files_to_read>

${AGENT_SKILLS_UI}

<output>
Write to: {phase_dir}/{padded_phase}-UI-SPEC.md
Template: ${CLAUDE_PLUGIN_ROOT:-$HOME/.claude/plugins/cache/gsd-plugin/current}/templates/UI-SPEC.md
</output>

<config>
commit_docs: {commit_docs}
phase_dir: {phase_dir}
padded_phase: {padded_phase}
</config>
```

Omit null file paths from `<files_to_read>`.

```
Agent(
  prompt=ui_research_prompt,
  subagent_type="gsd:bm-ui-researcher",
  ${UI_RESEARCHER_MODEL_ARG}
  description="UI Design Contract Phase {N}"
)
```

> **ORCHESTRATOR RULE — CODEX RUNTIME**: After calling Agent() above, stop working on this task immediately. Do not read more files, edit code, or run tests related to this task while the subagent is active. Wait for the subagent to return its result. This prevents duplicate work, conflicting edits, and wasted context. Only resume when the subagent result is available.

## 6. Handle Researcher Return

**If `## UI-SPEC COMPLETE`:**
Display confirmation. Continue to step 7.

**If `## UI-SPEC BLOCKED`:**
Display blocker details and options. Exit workflow.

## 7. Spawn bm-ui-checker

Display:
```
BUILDOMATOR ► VERIFYING UI-SPEC
◆ Spawning UI checker...
```

Build prompt:

```markdown
Read ~/.claude/agents/bm-ui-checker.md for instructions.

<objective>
Validate UI design contract for Phase {phase_number}: {phase_name}
Check all 6 dimensions. Return APPROVED or BLOCKED.
</objective>

<files_to_read>
- {phase_dir}/{padded_phase}-UI-SPEC.md (UI Design Contract — PRIMARY INPUT)
- {context_path} (USER DECISIONS — check compliance)
- {research_path} (Technical Research — check stack alignment)
</files_to_read>

${AGENT_SKILLS_UI_CHECKER}

<config>
ui_safety_gate: {ui_safety_gate config value}
</config>
```

```
Agent(
  prompt=ui_checker_prompt,
  subagent_type="gsd:bm-ui-checker",
  ${UI_CHECKER_MODEL_ARG}
  description="Verify UI-SPEC Phase {N}"
)
```

> **ORCHESTRATOR RULE — CODEX RUNTIME**: After calling Agent() above, stop working on this task immediately. Do not read more files, edit code, or run tests related to this task while the subagent is active. Wait for the subagent to return its result. This prevents duplicate work, conflicting edits, and wasted context. Only resume when the subagent result is available.

## 8. Handle Checker Return

**If `## UI-SPEC VERIFIED`:**
Display dimension results. Proceed to step 10.

**If `## ISSUES FOUND`:**
Display blocking issues. Proceed to step 9.

## 9. Revision Loop (Max 2 Iterations)

Track `revision_count` (starts at 0).

**If `revision_count` < 2:**
- Increment `revision_count`
- Re-spawn bm-ui-researcher with revision context:

```markdown
<revision>
The UI checker found issues with the current UI-SPEC.md.

### Issues to Fix
{paste blocking issues from checker return}

Read the existing UI-SPEC.md, fix ONLY the listed issues, re-write the file.
Do NOT re-ask the user questions that are already answered.
</revision>
```

- After researcher returns → re-spawn checker (step 7)

**If `revision_count` >= 2:**
```
Max revision iterations reached. Remaining issues:

{list remaining issues}

Options:
1. Force approve — proceed with current UI-SPEC (FLAGs become accepted)
2. Edit manually — open UI-SPEC.md in editor, re-run /gsd:ui-phase
3. Abandon — exit without approving
```

Use AskUserQuestion for the choice. On Abandon, first run the Step 10 catalog-skill release for any set id, then exit.

## 10. Present Final Status

Release any catalog skills inserted at step 4.5. The Step 9 revision loop re-spawns both agents, so release sits after the loop: for each of `CRAFT_SKILL_UI_ID` and `CRAFT_SKILL_UI_CHECKER_ID` that is set, run `bm-sdk query craft-skill.release --agent <that agent> --id "$ID"`, print `craft-skill: released <id> (ephemeral)`, then unset it.

Display:
```
BUILDOMATOR ► UI-SPEC READY ✓

**Phase {N}: {Name}** — UI design contract approved

Dimensions: 6/6 passed
{If any FLAGs: "Recommendations: {N} (non-blocking)"}

───────────────────────────────────────────────────────────────

## ▶ Next Up — [${PROJECT_CODE}] ${PROJECT_TITLE}

{If CONTEXT.md exists for this phase:}
**Plan Phase {N}** — planner will use UI-SPEC.md as design context

`/clear` then: `/gsd:plan-phase {N}`

{If CONTEXT.md does NOT exist:}
**Discuss Phase {N}** — gather implementation context before planning

`/clear` then: `/gsd:discuss-phase {N}`

(or `/gsd:plan-phase {N}` to skip discussion)

───────────────────────────────────────────────────────────────
```

## 11. Commit (if configured)

```bash
bm-sdk query commit "docs(${padded_phase}): UI design contract" --files "${PHASE_DIR}/${PADDED_PHASE}-UI-SPEC.md"
```

## 12. Update State

```bash
bm-sdk query state.record-session \
  --stopped-at "Phase ${PHASE} UI-SPEC approved" \
  --resume-file "${PHASE_DIR}/${PADDED_PHASE}-UI-SPEC.md"
```

</process>

<success_criteria>
- [ ] Config checked (exit if ui_phase disabled)
- [ ] Phase validated against roadmap
- [ ] Prerequisites checked (CONTEXT.md, RESEARCH.md — non-blocking warnings)
- [ ] Existing UI-SPEC handled (update/view/skip)
- [ ] bm-ui-researcher spawned with correct context and file paths
- [ ] UI-SPEC.md created in correct location
- [ ] bm-ui-checker spawned with UI-SPEC.md
- [ ] All 6 dimensions evaluated
- [ ] Revision loop if BLOCKED (max 2 iterations)
- [ ] Final status displayed with next steps
- [ ] UI-SPEC.md committed (if commit_docs enabled)
- [ ] State updated
- [ ] Catalog skill proposed on fit, filtered to bm-ui-researcher / bm-ui-checker, released after the loop
</success_criteria>

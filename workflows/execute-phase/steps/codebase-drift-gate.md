# Step: codebase_drift_gate

Post-execution structural drift detection (#2003). Runs after the last wave commits, before verification. **Non-blocking by contract:** any internal error MUST fall through to `verify_phase_goal`. The phase is never failed by this gate.

```bash
DRIFT=$(bm-sdk query verify.codebase-drift 2>/dev/null || echo '{"skipped":true,"reason":"sdk-failed"}')
```

Parse JSON for: `skipped`, `reason`, `action_required`, `directive`,
`spawn_mapper`, `affected_paths`, `elements`, `threshold`, `action`,
`last_mapped_commit`, `message`.

**If `skipped` is true (no STRUCTURE.md, missing git, or any internal error):**
Log one line — `Codebase drift check skipped: {reason}` — and continue to
`verify_phase_goal`. Do NOT prompt the user. Do NOT block.

**If `action_required` is false:** Continue silently to `verify_phase_goal`.

**If `action_required` is true AND `directive` is `warn`:**
Print the `message` field verbatim, then continue to `verify_phase_goal`. Do NOT block. Do NOT spawn anything.

**If `action_required` is true AND `directive` is `auto-remap`:**

First load the mapper agent's skill bundle (the executor's `AGENT_SKILLS`
from step `init_context` is for `bm-executor`, not the mapper):

```bash
AGENT_SKILLS_MAPPER=$(bm-sdk query agent-skills bm-codebase-mapper)
MAPPER_MODEL=$(bm-sdk query resolve-model bm-codebase-mapper 2>/dev/null | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{try{const o=JSON.parse(s);console.log((o.data??o).model||"inherit")}catch{console.log("inherit")}})')
if [ -z "$MAPPER_MODEL" ] || [ "$MAPPER_MODEL" = "inherit" ]; then MAPPER_MODEL_ARG=""; else MAPPER_MODEL_ARG="model=\"$MAPPER_MODEL\","; fi
```

This step is non-blocking: a failed resolution leaves `MAPPER_MODEL_ARG` empty. Carry `MAPPER_MODEL_ARG` into the spawn below verbatim (empty means inherit).

Then spawn `bm-codebase-mapper` agents with the `--paths` hint:

```text
Agent(
  subagent_type="gsd:bm-codebase-mapper",
  ${MAPPER_MODEL_ARG}
  description="Incremental codebase remap (drift)",
  prompt="Focus: arch
Today's date: {date}
--paths {affected_paths joined by comma}

Refresh STRUCTURE.md and ARCHITECTURE.md scoped to the listed paths only.
Stamp last_mapped_commit in each document's frontmatter.
${AGENT_SKILLS_MAPPER}"
)
```

> **ORCHESTRATOR RULE — CODEX RUNTIME**: After calling Agent() above, stop working on this task immediately. Do not read more files, edit code, or run tests related to this task while the subagent is active. Wait for the subagent to return its result. This prevents duplicate work, conflicting edits, and wasted context. Only resume when the subagent result is available.

If the spawn fails or the agent reports an error: log `Codebase drift
auto-remap failed: {reason}` and continue to `verify_phase_goal`. The phase
is NOT failed by a remap failure.

If the remap succeeds: log `Codebase drift auto-remap completed for paths:
{affected_paths}` and continue to `verify_phase_goal`.

The two relevant config keys (continue on error / failure if either is invalid):
- `workflow.drift_threshold` (integer, default 3) — minimum drift elements before action
- `workflow.drift_action` — `warn` (default) or `auto-remap`

<purpose>
Analyze freeform text from the user and route to the most appropriate GSD command. This is a dispatcher — it never does the work itself. Match user intent to the best command, confirm the routing, and hand off.
</purpose>

<required_reading>
Read all files referenced by the invoking prompt's execution_context before starting.
</required_reading>

<process>

<step name="validate">
**Check for input.**

**Text mode (`workflow.text_mode: true` in config or `--text` flag):** Set `TEXT_MODE=true` if `--text` is present in `$ARGUMENTS` OR `text_mode` from init JSON is `true`. When TEXT_MODE is active, replace every `AskUserQuestion` call with a plain-text numbered list and ask the user to type their choice number. This is required for non-Claude runtimes (OpenAI Codex, Gemini CLI, etc.) where `AskUserQuestion` is not available.
If `$ARGUMENTS` is empty, ask via AskUserQuestion:

```
What would you like to do? Describe the task, bug, or idea and I'll route it to the right GSD command.
```

Wait for response before continuing.
</step>

<step name="check_project">
**Check if project exists.**

```bash
INIT=$(bm-sdk query state.load 2>/dev/null)
```

Track whether `.planning/` exists — some routes require it, others don't.
</step>

<step name="route">
**Match intent to command.**

Evaluate `$ARGUMENTS` against these routing rules. Apply the **first matching** rule:

| If the text describes... | Route to | Why |
|--------------------------|----------|-----|
| Explicit DDD mode: "DDD", "docs-driven", "documentation-driven development", "docs-first", "spec by docs", "API-first", "write the docs first", "README-driven" | `/gsd:new-ddd` | Explicit Documentation-Driven Development intent |
| Starting a new CLI / library / SDK / API / plugin system (project shape with a well-defined user-facing surface), and the text does NOT explicitly mention requirements / REQ-IDs / requirements-first | `/gsd:new-ddd` | DDD-shape project where docs-as-spec fits naturally; if shape is ambiguous, route to ambiguity handling between `/gsd:new-ddd` and `/gsd:new-project` |
| Starting a new project (generic), "set up", "initialize", or any new-project intent that does not match the two DDD rules above | `/gsd:new-project` | Default project-initialization path |
| Mapping or analyzing an existing codebase | `/gsd:map-codebase` | Codebase discovery |
| A bug, error, crash, failure, or something broken | `/gsd:debug` | Needs systematic investigation |
| Spiking, "test if", "will this work", "experiment", "prove this out", validate feasibility | `/gsd:spike` | Throwaway experiment to validate feasibility |
| Sketching, "mockup", "what would this look like", "prototype the UI", "design this", explore visual direction | `/gsd:sketch` | Throwaway HTML mockups to explore design |
| Wrapping up spikes, "package the spikes", "consolidate spike findings" | `/gsd:spike --wrap-up` | Package spike findings into reusable skill |
| Wrapping up sketches, "package the designs", "consolidate sketch findings" | `/gsd:sketch --wrap-up` | Package sketch findings into reusable skill |
| Exploring, researching, comparing, or "how does X work" | `/gsd:explore` | Socratic ideation and idea routing |
| Discussing vision, "how should X look", brainstorming | `/gsd:discuss-phase` | Needs context gathering |
| A complex task: refactoring, migration, multi-file architecture, system redesign | `/gsd:phase` | Needs a full phase with plan/build cycle |
| Planning a specific phase or "plan phase N" | `/gsd:plan-phase` | Direct planning request |
| Executing a phase or "build phase N", "run phase N" | `/gsd:execute-phase` | Direct execution request |
| Running all remaining phases automatically | `/gsd:autonomous` | Full autonomous execution |
| A review or quality concern about existing work | `/gsd:verify-work` | Needs verification |
| Checking progress, status, "where am I" | `/gsd:progress` | Status check |
| Save, pause or checkpoint work, "I need to clear context" | `/gsd:pause-work` | Session handoff |
| Resuming work, "pick up where I left off" | `/gsd:resume-work` | Session restoration |
| A note, idea, or "remember to..." | `/gsd:capture` | Capture for later |
| Adding tests, "write tests", "test coverage" | `/gsd:add-tests` | Test generation |
| Completing a milestone, shipping, releasing | `/gsd:complete-milestone` | Milestone lifecycle |
| A specific, actionable, small task (add feature, fix typo, update config) | `/gsd:quick` | Self-contained, single executor |

**Milestone-lifecycle mechanics are not routing ambiguities.** When a route leads into milestone close or start (for example a code-complete milestone that was never formally closed), resolve the sequencing yourself and proceed. Do not ask the user how to sequence GSD-internal bookkeeping. See `references/gate-prompts.md` Rules.

**Requires `.planning/` directory:** All routes except `/gsd:new-project`, `/gsd:new-ddd`, `/gsd:map-codebase`, `/gsd:spike`, `/gsd:sketch`, and `/gsd:help`. If the project doesn't exist and the route requires it, suggest `/gsd:new-project` first (or `/gsd:new-ddd` if the user's text indicates a DDD-shape project).

**Ambiguity handling:** If the text could reasonably match multiple routes, ask the user via AskUserQuestion with the top 2-3 options. For example:

```
"Refactor the authentication system" could be:
1. /gsd:phase, Full planning cycle (recommended for multi-file refactors)
2. /gsd:quick, Quick execution (if scope is small and clear)

Which approach fits better?
```

**Common ambiguity: `/gsd:new-project` vs. `/gsd:new-ddd`.** When the user's intent matches a "starting a new project" pattern AND the project shape could plausibly fit DDD (CLI, library, SDK, API, plugin system), but the user did not explicitly request DDD mode, ask:

```
"I want to build a CLI tool for syncing config files" could initialize as:
1. /gsd:new-ddd, Documentation-Driven Development. Write user-facing docs (SPEC.md) as the spec, then derive phases from doc sections. Recommended for CLIs / libraries / SDKs / APIs / plugin systems where the user-facing surface is the deliverable.
2. /gsd:new-project, Standard initialization. Write REQUIREMENTS.md with REQ-IDs and acceptance criteria, then derive phases from REQ-ID clusters. Recommended for exploratory work or projects where the system shape is not yet clear.

Which approach fits better?
```

If the user picks an option, route there. If unclear, default to `/gsd:new-project` (the older, more general mode).
</step>

<step name="display">
**Show the routing decision.**

```
BUILDOMATOR ► ROUTING

**Input:** {first 80 chars of $ARGUMENTS}
**Routing to:** {chosen command}
**Reason:** {one-line explanation}
```
</step>

<step name="dispatch">
**Invoke the chosen command.**

Run the selected `/gsd-*` command, passing `$ARGUMENTS` as args.

If the chosen command expects a phase number and one wasn't provided in the text, extract it from context or ask via AskUserQuestion.

After invoking the command, stop. The dispatched command handles everything from here.
</step>

</process>

<success_criteria>
- [ ] Input validated (not empty)
- [ ] Intent matched to exactly one GSD command
- [ ] Ambiguity resolved via user question (if needed)
- [ ] Project existence checked for routes that require it
- [ ] Routing decision displayed before dispatch
- [ ] Command invoked with appropriate arguments
- [ ] No work done directly — dispatcher only
</success_criteria>

# Changelog

All notable changes to this plugin are documented here.

Format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Plugin version in section brackets. As of v4.0.0 the plugin is on its [own version line](./README.md#versioning): the major signals the plugin's own milestones (feature sets, divergence from upstream), not gsd-core's major. Each release notes the gsd-core line it follows for provenance. Releases before 4.0.0 used the `plugin_major = gsd-core_major + 2` offset scheme.

History before 2.38.2 lives in git + the per-milestone archive (see `.planning/milestones/v1.0-ROADMAP.md` and `.planning/milestones/v1.1-ROADMAP.md`).

## [Unreleased]

## [5.4.1] - 2026-12-26

Three fixes, each one a rule with nothing enforcing it. Printed output across `bin/` and `hooks/` had collected 75 em-dashes against a project rule that forbids them, including every `Status: PASS` line the maintenance checks print. A stale `sdk/dist` could not be caught locally at all. And the version alignment check printed em-dashes in its own output while holding everything else to account.

### Fixed

- Terminal output no longer carries em-dashes or en-dashes. The rule has always been to use a period, comma, colon or parentheses instead, but nothing checked, so 75 of them had accumulated across 34 files in `bin/` and `hooks/`: every `Status: PASS` and `Status: FAIL` line the maintenance checks print, the agent-skills warnings, the health check findings, the workstream errors, the resume-at summary. Each one is reworded rather than swapped for a hyphen. `tests/output-dash.test.cjs` now holds the line, and it is deliberately narrow in two ways. It skips lines that begin with a comment marker, so commenting a line out is not a way past it, and the 413 pure comments in those trees are out of its scope. And it allow-lists exactly 20 sites, each with a reason. Three of those are parsers that have to keep matching the em-dash to read STATE.md and ROADMAP.md text written by older versions. The other 17 write `.planning/` file content and have to move together with those parsers, which makes them a separate task: `state.cjs` writes a decision entry with an em-dash separator and `reconcile.cjs` splits on exactly that separator, so changing the writer alone would break reading back what it wrote. Every allow-list entry has to match the expected number of lines, so an exemption that goes stale fails instead of quietly widening.
- A stale `sdk/dist` could not be caught locally. `sdk/dist` is a build artifact that lives in git, and `build-bm --check` structurally cannot see when it goes out of date: it builds `dist/bm` from `git ls-files`, so a stale `sdk/dist` is copied into both the committed `dist/bm` and the fresh comparison build. Both sides agree and both are wrong. That is not hypothetical. The ROADMAP progress-row fix in 5.4.0 changed `sdk/src/query/helpers.ts` and `sdk/src/query/roadmap-update-plan-progress.ts` without rebuilding, so the SDK half of it shipped dead while a local check reported PASS, and only CI noticed, because the drift workflow happens to build the SDK first. `tests/sdk-dist-current.test.cjs` now does what the workflow does without leaving your tree changed: it refuses to run on a dirty `sdk/dist`, builds, compares, and restores. It runs in CI before the build step so its message lands ahead of the generic drift failure, and it says plainly that it skipped rather than passed when `sdk/node_modules` is absent.
- `check-version-alignment.cjs` printed em-dashes in its own output, including the `Status: PASS` line.

## [5.4.0] - 2026-12-26

Four fixes, each one a case of something reporting success it had not earned. `/bm:autonomous` stopped to ask you to accept its grey area answers, against its own contract block naming the only four pauses an unattended run may make, so a run left alone sat waiting on a question the command promises not to ask. The ROADMAP progress table silently skipped rows whose shape it did not expect while still reporting the update as done. The SDK's vendored copy of the research synthesizer had drifted from `agents/` on the first tree-wide edit after it was made. And five workspace.json diagnostics were still saying `GSD`, which the brand gate could not have caught because it scanned neither `bin/` nor the message-prefix shape; it now does both.

### Fixed

- Five workspace.json diagnostics still said `GSD`. Last release rebranded 44 message strings to `BM` and named the two that stay, but it missed four messages in the workspace.json loader and one in the session-start code that reads its config. The giveaway was that `BM: workspace.json intelligence injected.` sat six lines below `GSD: workspace.json config read failed`. The guard that exists for exactly this, `tests/banner-brand.test.cjs`, could not have caught them: it scans only the prompt tree, never `bin/` or `hooks/`, and looks only for the stage-banner shape, never the `GSD: ` message prefix. It now checks both shapes over both trees. The two intentional notices, which address a `/gsd:` user in the brand that user still has installed, are allow-listed by name and each has to match exactly one line, so an exemption that goes stale fails instead of quietly sitting there.
- `/bm:autonomous` no longer stops to ask you to accept its grey area answers. Its own contract block names the only four pauses an autonomous run is allowed (verification that needs a human, gaps that survive one auto-retry, milestone audit gaps, and blockers), and grey area acceptance is not one of them. The default path ran smart discuss anyway, which displayed a table per grey area and then asked "Accept these answers for {Area Name}?" with Accept all, Change Q1 through Q4 and Discuss deeper. So an unattended run sat waiting on a question the command promises not to ask, and the skill's own description of `--interactive` as the mode with questions "not auto-answered" was false, since both modes asked. Smart discuss now decides every grey area itself and prompts for none of them. The per-area table is still displayed, with the alternatives it did not take, so a wrong auto-decision stays visible, and CONTEXT.md says plainly that the answers were auto-selected and not confirmed by you. `--interactive` is now genuinely the mode that asks.
- The SDK's vendored copy of the research synthesizer had gone stale. `sdk/prompts/agents/` is what the SDK init runner falls back to when no plugin is installed, and its three agent definitions are byte copies of `agents/`. The CLI rename last release updated `agents/bm-research-synthesizer.md` and missed the copy, so the two disagreed on one comment line 15 days after the copy was made. Resynced. The completeness gate caught it, which is what it is for; nothing regenerates these copies yet, so the gate is still the only thing holding them together.
- The ROADMAP progress table is updated whatever shape it is in, and a missed update is reported. `roadmap update-plan-progress` ticks a phase's plan checkboxes and rewrites its progress-table row in the same call, but it found the row by assuming the phase number opened the first cell, and it addressed the Plans, Status and Completed cells by counting columns, handling only a 4 or 5 column table. A row written `| Phase 5 |` or `| **5. Ground** |`, or a table carrying an extra column or missing one, left the row untouched while the checkboxes ticked and the command still reported success, so the row kept saying `Not started` for the rest of the phase and nothing could notice. The row is now located through the table's own header, so the Phase column does not have to be first and the column count does not matter, and the result carries `row_updated` with a reason when no row matched, plus a warning on stderr. `phase remove` likewise reported `roadmap_updated: true` without looking; it now reports what changed.

## [5.3.0] - 2026-12-23

The session checkpoint stops working against you, and the last places that still said GSD now say BM. `.planning/HANDOFF.json` had two problems that between them made it untrustworthy: an automatic checkpoint could replace a handoff you deliberately wrote with a thinner one about a minute later, and a checkpoint left over from a finished phase kept telling every new session to resume work that was already done, with no age bound and nothing to delete it. Both are fixed at the source rather than papered over, and two further defects found while fixing them are in here too, including a `clear` command that wrote instead of clearing. The CLI is now `bm-tools.cjs` rather than `gsd-tools.cjs`, with the old name kept as a permanent alias, and the hook and CLI diagnostics around the already-rebranded banners now read `BM` as well.

### Changed

- Hook and CLI messages say `BM` instead of `GSD`. The stage banners were rebranded last release, but the diagnostics around them were not, so a session still opened with "GSD session continuity: ..." and ordinary work printed "GSD: checkpoint saved". 44 message strings across 10 files now read `BM:`, or `Buildomator` where the full product name reads better (the MCP resource titles, the MCP server start line). Two deliberately still say GSD: the notice that enables the bm plugin for a `/gsd:` user, and the upstream release watcher, which really is reporting on gsd-core.
- The CLI is now `bm-tools.cjs`. It was still called `gsd-tools.cjs`, so every workflow, skill and doc that showed you a command to run printed the old brand, the same gap the stage banners had: the rebrand renamed the commands and the SDK launcher but never this one. `gsd-tools.cjs` keeps working as an alias and is not going away, because the old name is baked into the hook commands inside every installed plugin cache and into user scripts. Both names are held to byte-identical output by a new parity gate, and the hook resolver now probes both, so its stale-path fallback still finds the CLI in a cached version from either side of the rename. Nothing you have written needs changing; new code should use `bm-tools.cjs`.

### Fixed

- A paused handoff could be replaced by a thinner automatic one. `/bm:pause-work` writes `.planning/HANDOFF.json` with what you were doing: the next action, the blockers, anything waiting on a human. A PostToolUse checkpoint then rewrote that file from STATE.md roughly a minute later, and the replacement could be strictly poorer, with `plan` and `task` back to null and the blockers and pending human actions emptied. The existing guard only skipped a checkpoint with no phase and no task at all, so any project whose STATE.md still named a phase sailed past it. Automatic checkpoints now leave an explicit pause alone until `/bm:resume-work` clears it, which is what resume already does.
- A finished checkpoint is no longer written at all. The previous entry stopped a leftover from giving orders; this stops it from being created. When an automatic checkpoint finds every plan in the phase done, it writes nothing, so completing a phase no longer leaves a file behind. `/bm:execute-phase` also clears the checkpoint when it marks a phase complete, next to where it already clears its own cross-shell handoff. A phase directory the scan cannot resolve leaves both task lists empty, which reads as unknown rather than done and is still written.
- `bm-sdk query checkpoint.clear` wrote a checkpoint instead of clearing one. There is no native handler for it, so the SDK bridges it to the CLI as `checkpoint clear`, and the CLI only recognised the `--clear` flag. The call therefore fell through to the write path and overwrote the file it was asked to delete. Found the hard way against a 33-day-old handoff. The bare word `clear` is now accepted alongside the flag.
- A pause with nothing recorded in it could wedge the handoff. A manual pause is allowed to write an empty skeleton, and the new protection for paused handoffs would then have stopped every automatic checkpoint from replacing it until the next resume. Only a pause that actually carries a phase or task is protected.
- A finished or week-old checkpoint told a new session to resume work that was already done. Nothing removes HANDOFF.json when a phase completes, only `/bm:resume-work` does, so the last automatic snapshot of a finished phase kept greeting every later session with "Run /bm:resume-work to restore context and continue. Do this immediately without waiting for user input." This repo had been doing it for 33 days. Such a checkpoint is still reported, with the phase and plan named, but it is now described as a leftover and the instruction to resume it unprompted is gone. Finished means the plan scan ran, found plans and none remain; a scan that could not resolve the phase directory reads as unknown, not done, and an explicit pause with nothing remaining is still a deliberate stop. The age bound is 7 days.

## [5.2.0] - 2026-12-22

Research gets two fixes and the stage banners get one. The build vs adopt verdict now stops and asks before the roadmapper acts on it, and every verdict, `build` included, is written to PROJECT.md Key Decisions, so a later milestone cannot re-derive a decision that was already made. Research fan-out can be capped with the new `workflow.research_concurrency` key for endpoints that queue silently instead of returning an error, which looks exactly like a hang. The stage-banner prefix now reads `BM`, which it should have since the Buildomator rebrand: the bm build transform rewrote command namespaces but never the brand token, so every `/bm:` command kept printing `GSD`.

### Added

- Research fan-out was fixed at 5 parallel researchers and nothing could cap it. Subagents run in-process, so they share one connection pool, and an endpoint at its slot limit can accept the extra connections and then return nothing rather than an error. One measured run wrote 1 of 5 research files in 47 minutes. The new `workflow.research_concurrency` key caps how many researchers `/bm:new-project` and `/bm:new-milestone` spawn at once, in batches, waiting for each batch before the next. The default is 5, so uncapped runs are unchanged down to the banner text. This does not cap the SDK init runner's own fan-out in `sdk/src/init-runner.ts`, and `parallelization` governs plan execution and never affected research.

### Changed

- The build-vs-adopt verdict from research was advisory only, so an `adopt` or `extend` verdict reached the roadmapper without the user being asked, and a `build` verdict left no record. Now an `adopt` or `extend` verdict asks the user to take it, build anyway, or flip to the opposite verdict. The chosen verdict is what gets recorded and acted on, and all three verdicts log a Key Decisions row (a `build` row names the rejected candidates and why). `--auto` takes the research verdict with no prompt, a `build` verdict never prompts, and the research files are not rewritten to match an override.
- The user-facing stage banners said GSD even in the /bm: plugin. The bm build transform only rewrote command namespaces and never the brand token, so the prefix passed through byte-identically. The banner prefix now reads BM in the authored source, which fixes both plugins at once, in 41 workflow, skill, reference and SDK files. Each site kept its existing separator, so the two separator styles still differ and were not unified. A new guard, `tests/banner-brand.test.cjs`, runs in the drift-detectors CI job and fails if a GSD-prefixed banner comes back.

## [5.1.1] - 2026-12-10

Advances the gsd-core provenance line from v1.18.0 to v1.20.1 for six correctness fixes in logic the plugin carries. Every fix lands in both the CJS and SDK twins, with `sdk/dist` rebuilt. Three further fixes were taken from the gsd-core v1.21.0 through v1.23.0 triage; the remainder of v1.21 through v1.23 is triaged but not ported. It also carries the `fable` model tier refresh to `claude-fable-5-2`.

### Added
- **Prior-art research dimension for new projects and milestones.** A fifth researcher now asks whether an open source project already does the job and answers with one verdict: `adopt`, `extend` or `build`. It writes `.planning/research/PRIOR-ART.md` (at most five candidates, each with repo, licence, last release and a specific gap), reaches the roadmapper through SUMMARY.md so an adopt or extend verdict scopes phases toward integration, and is logged in PROJECT.md Key Decisions. A candidate with a blocked, copyleft or source-available licence, or no release in 18 months, cannot support `adopt`. The verdict is advisory: it never halts a run or asks for confirmation, and skipping research prints one line saying the check did not run. The SDK init runner spawns the same dimension and CI now runs its tests.
- **Craft-skill catalog grows from 13 to 25 entries.** Catalog metadata and pinned commits only: no skill text, LICENSE text or script is vendored, and the no-vendoring scan and the 400-character caps still hold. Three new publishers: Addy Osmani (`addyosmani/agent-skills`, nine entries covering performance, observability, API design, migration, CI/CD, code simplification, browser testing, release and quality gates), Cloudflare (`cloudflare/security-audit-skill`, one adversarial-validation security audit entry, `security-audit`, distinct from the existing `security-review`) and Matt Pocock (`mattpocock/skills`, two entries for codebase design and writing for agents). Cloudflare is the second vendor-official publisher in the catalog after the DuckDB Foundation. The two entries that bundle scripts, `constraint-driven-development` and `security-audit`, carry a recorded script review and are never run. A performance scope such as "optimize slow page load performance and core web vitals" used to propose only `seo-audit` and now also proposes `performance-optimization`; five other lanes that matched nothing now propose a skill. These repos are catalog sources, not upstreams: there is no release watch and no porting obligation. No existing entry or trigger was edited.
- **Completeness guard for the SDK's bundled template fallback.** `tests/sdk-prompts-completeness.test.cjs` asserts that every template path `readGSDFile` requests in `sdk/src/init-runner.ts` exists under `sdk/prompts/`, deriving the list from the source so a new `RESEARCH_TYPES` member or a new call site is covered without editing the test. A missing fallback file does not throw: it degrades to the literal string `(Template not found: <path>)` inside the generated prompt, which is why this needed a gate. It checks existence only, never byte equality, because `sdk/prompts/` is vendored upstream SDK content and its wording is allowed to differ from the plugin's own `templates/`. Not covered: `sdk/prompts/agents/` does not exist at all, so `readAgentFile`'s three requests already degrade the same way; that is a separate call about whether to vendor agent copies.
- **Health warning W021: context monitor registered with no statusline feeding it (gsd-core #6430).** Both health twins warn when the plugin registers `gsd-context-monitor.js` but nothing writes the `claude-ctx-{session_id}.json` bridge file, so the 35% and 25% context warnings never fire. It stays silent when the plugin ships a statusline, when any `statusLine` entry exists in the project or home settings, when the monitor is not registered, or when `hooks.context_warnings` is false. It checks for a `statusLine` entry, not for what that command does, so a statusline that does not write the bridge file silences it.

### Changed
- **The `fable` tier now resolves to `claude-fable-5-2`.** It supersedes `claude-fable-5-1` (now listed as legacy) and is 20% cheaper at $8/$40 per MTok against $10/$50, with cache reads at $0.20 against $0.25. It is a same-tier drop-in, so the tier union is unchanged and only the `quality` profile's 9 heavy-tier agents move. The `balanced` default keeps `bm-executor` and the researchers on `claude-sonnet-5-5`. Two behavior notes: Fable 5.2 carries its own rate limit, separate from 5.1's, and at `xhigh` or `max` effort it has been observed spawning its own review subagents. GSD sets no `reasoning_effort`, so quality-profile agents inherit the harness default of `high`. There is no 5.2 in the opus, sonnet or haiku lines; those stay at 5.5.
- **`workflows/settings.md` no longer documents `fable.mode` and `fable.until`.** Both keys were removed in v4.2.0 and are absent from both config schemas.

### Fixed
- **SDK bundled agent fallback was missing.** `sdk/prompts/agents/` did not exist, so `bm-project-researcher`, `bm-research-synthesizer` and `bm-roadmapper` degraded to the placeholder `(Agent definition not found: ...)` when the init runner ran headless with no plugin installed. The three definitions are now vendored as byte copies of `agents/`, and `tests/sdk-prompts-completeness.test.cjs` checks their existence and byte parity. The `readGSDFile` doc comment also described the lookup order backwards; it now says installed templates first, bundled copies second.
- **Automatic checkpoints never wrote in normally formatted projects, so `/compact` and `/clear` recovery was broken.** The HANDOFF parser could not read the position line its own sibling state writer produces (`Phase: 2 (Name) EXECUTING`), so it saw no phase, and the trivial-checkpoint guard then skipped every PostToolUse and PreCompact write. `parsePhaseLine` now reads the `N (Name)` and `N of M (slug)` forms; idle and unfilled-template projects still write nothing. Three smaller resume-path fixes ride along: `resume-work` reads `HANDOFF.json` and `STATE.md` with `cat` instead of relative-path Read calls that the tool rejects, SessionStart now announces a handoff after `/clear` (it only did so on startup and compact), and `/gsd:do` routes save, pause and checkpoint intent to `/gsd:pause-work`. A SessionEnd hook was considered and declined: its 1.5s default budget and inability to block make it a weaker guarantee than fixing the parser.
- **`config-get --default` returns typed values (gsd-core #6029).** `--default true`, `--default false`, `--default null`, `--default 42` and `--default '[]'` now come back as a boolean, null, a number and an array instead of a quoted string, in both twins. A default that is not valid JSON (`main`, an empty string) stays the string it was. CJS `--raw` still prints the caller's own text, and a caller-supplied default is never masked. The documented defaults of `workflow.post_planning_gaps` and `workflow.auto_approve_non_critical` now take effect when the key is absent.
- **The context monitor hook ignores subagent payloads (gsd-core #6360).** A subagent's hook input carries the parent's `session_id`, so the monitor could warn a subagent from the parent's context usage and spend the parent's debounce counter. A payload with `agent_id` now exits before any monitor file is read or written.
- **A plan whose id prefixes another no longer ticks the wrong ROADMAP row (gsd-core #5542).** A `47-1` summary used to tick `47-10-PLAN.md`, and a summary with no live plan could tick a row at all. Plan ids now end at a real boundary, a dotted sub-id such as `01-01.1` is its own plan, and a summary ticks a row only when it pairs with a live plan by the same rule the counts use.
- **The phase checklist stamp lands on the phase's own bullet (gsd-core #5545).** A bullet that merely mentioned the phase (`v1.0 - Phase 1 through Phase 2`) could be ticked instead, and the `(completed ...)` note could land on the following line. The writer now matches one line-anchored grammar: horizontal whitespace, at most one `**`, and a label followed by a colon, whitespace or the end of the line.
- **`phase complete` leaves shipped milestone blocks alone when the active milestone is unresolved (gsd-core #5543).** With no STATE `milestone:` key the edits could flip the first `Phase N` in document order, which may sit inside an archived `<details>` block. Shipped blocks are now hidden from the edit and restored byte for byte.
- **`state begin-phase` writes the live STATE.md lines, not fenced examples, and keeps the field after a U+2028 (gsd-core #5460).** `begin-phase`, `advance-plan`, `complete-phase`, `patch` and `update` rewrite fields with fenced code blocks hidden, and refuse the write if a block cannot be restored. A U+2028 or U+2029 inside a wrapped `Current focus` value no longer swallows the next field.
- **`phase complete` counts only the current milestone's Progress rows, and a re-run is a no-op (gsd-core #5165).** A shipped milestone's Complete rows no longer inflate `completed_phases`, the 5-column Milestone table is read by milestone identity (`v1.1`, `V1.1` and `1.1` are one milestone), and re-completing a finished phase leaves the Status cell and STATE.md untouched. `ship` now writes the activity line with its description instead of a free-text `Status`.
- **The build and test gates use the project's package manager (gsd-core #5346).** With no `workflow.build_command` or `workflow.test_command`, the post-merge gate, regression gate, verify-phase and audit-fix ran `npm` even in a pnpm, yarn or bun project. A new `resolve-package-manager` query reads the `packageManager` field, then the lockfile, and every gate falls back to the previous npm command if it returns nothing. The script name is restricted to a plain identifier and `package.json` is size-capped.

## [5.1.0] - 2026-11-04  (Decision Reconciliation Guard)

A guard that reconciles a newly recorded decision against the authority docs that load every session. The failure it closes: a decision logged in STATE.md contradicts a rule still asserted in CLAUDE.md or PROJECT.md, and because that stale rule reloads on every session it keeps winning. This is not VibeDrift, which is file-structure drift. It reuses the existing decision phrase-matcher and points it at the authority docs that nothing previously reconciled. Native milestone; follows the gsd-core v1.18 provenance line.

### Added
- **Reconcile engine in both twins.** A decision-log reader, candidate-rule retrieval over CLAUDE.md and PROJECT.md (reusing the decision phrase-matcher), a content-hash ledger, and a target-doc safety gate, landed in the CJS and SDK resolvers with golden fixtures and an agent-procedure reference. When no candidate rule is on topic, no model call is made.
- **Capture-time reconciliation.** Recording a decision that clearly contradicts a rule rewrites that rule, commits the rewrite as its own revertible commit, and notifies, with no blocking prompt. An ambiguous contradiction blocks and asks which rule wins before anything changes. `add-decision` attaches the reconcile directive and `execute-plan` applies the clear-rewrite-or-ask outcome.
- **Session-start reconciliation.** A session started while an unreconciled contradicting decision exists surfaces it at startup for confirmation through a sweep hook that writes a pending-conflict record and a `systemMessage`, plus an on-demand reconcile skill. Startup never rewrites silently. The content-hash ledger stops a resolved or dismissed conflict from being raised again.

### Build
- `dist/bm` regenerated and `check:bm-drift` (build-bm --check) reports PASS on a clean tree. The reconcile unit, parity, and bm drift checks are wired into CI.

## [5.0.5] - 2026-10-28  (Local-model litellm profiles)

Adds three opt-in model profiles that run some or all agent tiers on local models through a litellm gateway. Claude Code stays the harness; litellm is only an Anthropic-compatible gateway in front of it. Follows the gsd-core v1.18 provenance line.

### Added
- **Three litellm profiles: `litellm-full`, `litellm-adaptive`, `litellm-balanced`.** They reuse the existing per-agent tier assignment and add a per-tier runtime split. `litellm-full` sends every tier local and hard-errors on any tier with no local id. `litellm-adaptive` and `litellm-balanced` keep the opus tier on the Anthropic id and send sonnet and haiku local; an unset sonnet or haiku tier falls back to the Anthropic id with a one-time warning. The same rule runs in the CJS resolver, the SDK `resolve-model` handler and the SDK session runner, and a parity test checks that all three emit the same id.
- **A user-configurable local model map.** `litellm.models.opus`, `litellm.models.sonnet` and `litellm.models.haiku` name the route served for each tier, and `litellm.api_base` records where the gateway lives. The map is shorthand for `model_profile_overrides.litellm.<tier>`, and an explicit override wins. Moving from one local model family to another is a config edit, with no plugin change. Both config schemas accept the new keys.
- **`references/litellm-local-models.md`.** Operator setup for the gateway (litellm `config.yaml`, `ANTHROPIC_BASE_URL`), when to use each profile, and the config map. It says plainly that end-to-end routing is not verified: it depends on Claude Code accepting an arbitrary model id and forwarding it to the gateway, which is a spike to run on your Claude Code version. The plugin-side resolution is unit-tested either way.

## [5.0.4] - 2026-10-26  (gsd-core v1.18.0 ports, Superpowers v7.0.1 re-pin, VibeDrift typed-function fix)

A sync batch. Thirteen fixes from gsd-core v1.18.0 land in the native engine: one security fix for the Brave websearch path, several correctness bugs in logic the plugin carries, and a set of cheap prose hardening edits to workflows and agents. The five obra Superpowers skills re-pin to v7.0.1, and the duplicate detector learns to read typed TypeScript functions from a VibeDrift fix. Follows the gsd-core v1.18 provenance line.

### Security
- **Brave websearch no longer follows redirects, so the subscription token is never forwarded (gsd-core #5409).** Both the SDK and CJS fetch twins set `redirect: 'manual'`, so a 3xx response fails closed instead of replaying the `X-Subscription-Token` header to a redirect target.

### Fixed
- **The post-merge wave-failure tally and regression file list survive across shell blocks (gsd-core #4915).** Each fenced bash block is a fresh shell, so the cumulative failure count and the prior-phase regression file list now pass through a per-phase handoff file instead of resetting to empty.
- **A wrapped Current focus value is replaced whole and a gap-closure re-entry resumes at the first unfinished plan (gsd-core #4945).** The focus-field rewrite now runs through wrapped continuation lines and stops at the next blank line, bold field, or heading, and begin-phase resumes at the first plan with no complete summary rather than resetting to plan 1. The focus label also drops its em-dash.
- **The decision-coverage gate answers a caller error on a missing phase directory instead of reporting zero coverage (gsd-core #4939).** A phase number or non-existent path passed as the phase argument used to read every decision as uncovered and false-block; it now returns a clear error with an empty uncovered list.
- **The docs-update verifier keys its result file by the doc's relative path under the project root (gsd-core #5050).** Two docs that share a basename (per-package READMEs) no longer overwrite each other, and the absolute project-root prefix keeps the result path valid from a worktree.
- **Phase add depends on the phase that actually exists, in both twins (gsd-core #5113).** The new phase's `Depends on` line names the highest real roadmap header rather than the arithmetic predecessor, so an orphan directory or a numbering gap no longer makes it point at a phase that is not there. A batch chains its first entry onto a real header and each later entry onto the one before it.
- **A sequential executor can commit on its linked phase branch (gsd-core #4799).** When the prompt carries a `<sequential_execution>` block the executor accepts the phase branch of the orchestrator's linked worktree; the protected-ref deny-list still applies in every mode.
- **Skill discovery bounds and type-checks the SKILL.md read (gsd-core #5121).** The read is now gated by an `lstat` that skips a symlink, FIFO, device, or directory and a 256 KiB size cap, so a hostile repo cannot exhaust memory or block the scan.
- **The research synthesizer returns its SUMMARY inline when the runtime refuses the write, and the orchestrator self-heals (gsd-core #5450).** Claude Code 2.1.310 refuses a subagent write to the exact basename `SUMMARY.md`; the synthesizer now returns the full content under a `## INLINE SUMMARY` heading, and new-project and new-milestone verify the file and write the inline content when it is missing.
- **The duplicate detector reads typed and generic TypeScript functions (VibeDrift v0.21.7 #88).** The four extractor patterns now tolerate a generic type-param list on the name and a return-type annotation before the brace or arrow, so near-clones on TypeScript are no longer silently under-reported.

### Changed
- **The five obra Superpowers craft-skill pins move to v7.0.1 (2ce8aa15).** The pinned commit, license URL, and reviewed-script commit on all five obra entries (test-driven development, writing plans, verification before completion, root-cause debugging, and brainstorming) advance to the v7.0.1 commit, with `verified_at` set to 2026-10-26. Non-obra entries and the web-accessibility-audit pin are unchanged.
- **Four prose fold-ins from gsd-core v1.18.0.** The pause-work commit uses `docs(pause):` not `wip:` (#4943); the audit-milestone closure chain distinguishes the insert-after phase from the inserted phase (#5287); the doc writer gains a no-standalone-run-mode fallback and a cite-only-verified-targets rule (#4928); and the TDD gate-sequence review exempts a RED-only probe plan whose GREEN lands in a later plan (#4867).
- **The VibeDrift watch baseline advances to v0.21.7.** Future second-upstream scans start after v0.21.7.

## [5.0.3] - 2026-10-22  (Remove vendored Claude Code skill source, add a divergence-as-root-cause discipline)

Removes twenty TypeScript files that are Claude Code's own bundled-skill source, not Buildomator's. They landed in the gsd-core `skills/` folder upstream and came across in one sync (v1.36.0); nothing in the plugin ever imported or ran them, and the content files their imports pointed at were never present. They only added weight to the shipped `/bm:` plugin. Also adds a small engine discipline: when a bug's root cause is a divergence, the debugger and code fixer surface the eliminate-versus-entrench choice instead of silently taking the minimal patch. Follows the gsd-core v1.17 provenance line.

### Removed
- **`skills/bundled/` and three stray `skills/*.ts` files.** The `skills/bundled/` directory (batch, debug, loop, remember, verify, and the rest of Claude Code's internal skill registry, plus a dead `claudeApi` reference whose model table no longer matched the current generation) and the loose `skills/bundledSkills.ts`, `skills/loadSkillsDir.ts`, and `skills/mcpSkillBuilders.ts`. All were Claude Code internals synced in once and never wired into the plugin, which is why the skill-conformance and namespace tools already skipped them. No user-facing command or behavior changes.

### Changed
- **The debugger and code fixer treat a divergence as the systemic cause.** When a confirmed cause is a conditional keyed on a specific identity, or two parallel schemes for one concept, the engine records both the minimal fix that keeps the split and the fix that removes it, each with its blast radius, and surfaces that choice for a ruling rather than silently applying the narrowest patch. Added as an abstract discipline to `bm-debugger.md` and `bm-code-fixer.md`.

## [5.0.2] - 2026-10-20  (Engine process disciplines mined from Superpowers, and green CI)

Ports seven process-discipline improvements from the Superpowers upstream into the native engine, as instruction changes to the review, fix, executor, and worktree-cleanup paths. Also clears three pre-existing CI failures. No command or config changes for users. Follows the gsd-core v1.17 provenance line.

### Changed
- **Reviews grade behavior the spec is silent on by its effect on a real user.** The code reviewer now judges out-of-plan but user-visible behavior by what a reasonable person using the software gets, not by whether the spec named the trigger, and lists anything it set aside under a "Set aside (needs ruling)" section so nothing is dropped quietly. The same effect-first sentence is mirrored into the verifier.
- **The code fixer can reject a finding, not only apply or skip it.** A finding that is wrong for this codebase, would break existing behavior, or targets code nothing calls is now recorded as rejected with specific technical reasoning (grep evidence when the question was usage), and the fix report carries a Rejected Issues section for a developer to rule on.
- **A stalled fix loop escalates the model instead of retrying the same tier.** On the second and third auto-fix iterations the fixer runs one model tier higher, with the prior skip or reject reason in hand. The executor's fix-attempt limit carries the same note.
- **Autonomous decisions reach the user with their cost if wrong.** The executor records a cost-if-wrong on each deviation and assumption-drift note, and the phase roll-up surfaces a compact "Decisions made autonomously (and cost if wrong)" list so rulings do not die per-plan.
- **Worktree cleanup tries a plain removal before forcing one.** Both removal paths now attempt `git worktree remove` without `--force` first and report any remaining uncommitted paths, falling back to a forced removal only after, so a force never silently discards files a user left in a worktree.

### Added
- **An authoring note on recipes over prohibitions.** A new reference records when to write a rule as a positive recipe rather than a "do not" (shaping failures respond badly to prohibitions), with a no-nuance-clauses guideline, ported from the Superpowers skill-writing method.

### Fixed
- **CI is green again.** Three pre-existing failures are cleared: the state-document freshness guard now gets the typescript dependency it needs in the drift job; the install-smoke hooks assertion tracks the current plugin-segment count (18, not a stale 17); and the tracked internal milestone is realigned to the 5.x line so the version-alignment gate passes.

## [5.0.1] - 2026-10-20  (Sonnet and Haiku tiers move to 5.5)

Brings the two lagging Claude-compatible model tiers up to the current generation, verified live against Anthropic's model documentation. Nothing changes except the model each tier resolves to. Follows the gsd-core v1.17 provenance line.

### Changed
- **The `sonnet` tier is now Claude Sonnet 5.5 (`claude-sonnet-5-5`) and the `haiku` tier is now Claude Haiku 5.5 (`claude-haiku-5-5`)** across the four Claude-compatible runtimes (claude, opencode, copilot, hermes). Sonnet 5.5 costs the same as Sonnet 5 ($2 and $10 per MTok). Haiku 5.5 is far cheaper than Haiku 4.5 (from $0.10 and $0.50 per MTok, against $1 and $5) and moves from a 200K to a 1M context window, so the light-tier agents get a newer model at a large cost reduction. The non-Claude runtime tiers (codex, gemini, qwen) are unchanged, and the opus and fable tiers already tracked the current generation. Both ids were checked against Anthropic's live model documentation before the change.

## [5.0.0] - 2026-10-20  (Superpowers: a sixth upstream, plus seven upstream correctness ports)

A non-breaking milestone. The `/gsd:`, `gsd-sdk`, and `gsd-<role>` spellings all keep working exactly as before: the retirement once planned for v5.0 is deferred to a later major, so no install breaks on this bump. 5.0 marks two other things. Superpowers joins as a sixth upstream, with five of its skills curated into the craft-skill catalog, and seven correctness fixes from gsd-core v1.15 through v1.17 land in both the SDK and CJS twins. Follows the gsd-core v1.17 provenance line.

### Added
- **Superpowers is a sixth upstream, five skills curated into the catalog.** Five MIT-licensed skills from `obra/superpowers` (test-driven development, writing plans, verification before completion, root-cause debugging, and brainstorming) are recorded as catalog entries: metadata and a pinned commit only, never the skill text, each approved once by a human and checked live against GitHub before it was added. They surface through propose-on-fit and pass the same two-axis safety and license gate as every other entry. Buildomator never installs or runs Superpowers, and nothing from it ships as a runtime dependency. Two of the five bundle helper scripts recorded as reviewed but never executed; the brainstorming entry notes that its optional companion server reaches an external logo host unless `SUPERPOWERS_DISABLE_TELEMETRY` or `CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC` is set, which does not matter here because the skill is never run.
- **Propose-on-fit reaches three more agent lanes.** `craft-skill match` now also runs in plan-phase, debug, and verify-work, routing matched candidates to the planner, debugger, and verifier agents. With the six earlier surfaces that brings propose-on-fit to nine, each filtered to the agent it spawns so a skill only surfaces for the lane its catalog entry targets.
- **A CI guard for the propose-on-fit wiring.** A new test scans every workflow that calls `craft-skill match`, confirms each one filters candidates to a valid `bm-` agent, checks that all nine surfaces are present, and runs the filter itself against sample input. It runs in the drift-detectors CI job.

### Fixed
- **Current Plan reset no longer clobbers a prose line in phase-complete (gsd-core #4898).** The field reset now runs against the `## Current Position` section slice when that section exists, falling back to the whole body only when it is absent, so a prose line that happens to start with `plan:` earlier in STATE.md is left alone.
- **Status after phase-complete reflects the next phase's real disk state (gsd-core #5358).** Completing a non-last phase used to write Status as "Ready to plan" unconditionally, which sent the next session back to planning even when the next phase was already planned or executed. It now classifies the next phase from disk and writes the matching status.
- **The next-phase search skips phases already ticked complete (gsd-core #4820).** Out-of-order completion could pick an already-complete phase as the next one. Both the disk scan and the roadmap fallback now skip any phase whose roadmap checkbox is ticked, with the existing sentinel guard intact and the no-roadmap case unchanged.
- **Hard-wrapped Goal and Requirements fields are read past the line break (gsd-core #4826).** The roadmapper soft-wraps long fields, so a wrapped `**Goal:**` or `**Requirements:**` used to truncate at the first newline and drop continuation requirement IDs before the coverage gate saw them. A shared multiline extractor now reads continuation lines until the next field label, blank line, heading, or table row, routed through every read site in both twins.
- **Roadmap-analyze binds each phase's checkbox to its own line (gsd-core #5063).** The checkbox regex is anchored to the line start and requires the label first, so a phase's roadmap-complete state can no longer latch onto an earlier unrelated line that merely mentions "Phase N".
- **The init checkbox-to-phase projection is anchored and first-match-wins (gsd-core #5064).** The same line-start anchoring plus a first-match-wins guard lands at the three init sites that gate phase completion and selection, with bracket-tag tolerance on the progress site so hybrid lines do not regress.
- **Drift output sanitizes the paths it emits (gsd-core #5137).** The `affected_paths` field and the map-codebase message now pass through the existing path sanitizer before they leave the detector.

## [4.9.3] - 2026-10-17  (Craft Skill Catalog: specialist lanes and node resolution)

Grows the craft-skill catalog from two entries to eight, extends propose-on-fit to the UI, security, and code-review flows with per-agent routing, and fixes node resolution for hooks and the MCP server when Claude Code starts without a login shell. Follows the same gsd-core provenance line as 4.9.2.

### Added
- **Six more catalog skills across four agent lanes.** The catalog now holds eight entries, all MIT and pinned to a full commit: postgres-pro, accessibility-a11y, and data-visualization for the executor lane; web-accessibility-audit for the UI research and check agents; security-review for the security auditor; and code-reviewer for the code reviewer. Each was approved once by a human and checked live against the GitHub API before it was added. web-accessibility-audit is the first entry that bundles scripts; its axe-core and standard-library checks were read at the pinned commit and recorded as reviewed.
- **Propose-on-fit reaches the UI, security, and code-review flows.** `craft-skill match` now runs in ui-phase, secure-phase, and code-review as well as quick, discuss, and autonomous. Each of the three new flows shortlists candidates for the agent it spawns, so a specialist lane becomes active only when a matching skill targets its agent.

### Changed
- **Every propose-on-fit surface routes by target agent.** All six surfaces filter matched candidates to the agent they spawn: the UI, security, and code-review flows to their specialist agents, and the quick, discuss, and autonomous flows to bm-executor. A specialist-targeted skill no longer surfaces for the generalist executor, and the executor lane no longer offers a skill meant for a specialist.

### Fixed
- **Hooks and the MCP server start when Claude Code is launched without a login shell (#36).** Each hook command now begins with a short POSIX preamble that, only when `node` is not on PATH, looks in the usual install locations (pixi, Homebrew, /usr/local/bin, volta, mise, asdf, nodenv, nix, linuxbrew, snap, fnm, nvm) and prepends the first hit to PATH. When node is already on PATH nothing changes. The MCP server now launches through a new `bin/gsd-node` wrapper that does the same lookup before running node. A `bin/gsd-node.cmd` twin keeps Windows resolving bare `node`; that path follows the npm shim pattern and has not been run on a Windows host yet, so a confirmation on issue #36 is welcome.

## [4.9.2] - 2026-10-14  (Craft Skill Catalog)

Ships the v4.9 Craft Skill Catalog (phases 16 through 18): a way to reach external domain-craft skills just in time, trust-gated on both safety and license, scoped to the one agent that needs them, with no startup token cost and nothing copied into the plugin. Two post-catalog quick tasks ride along. The catalog is native work; the Agent Skills spec and VibeDrift are watched as idea-only upstreams and never run.

### Added
- **Just-in-time external craft-skill catalog.** A curated catalog (SEO and DuckDB to start) that holds metadata and pinned commits only, never skill bodies, read by matching CJS and SDK twins over a closed schema with a repo-wide no-vendoring guard. `gsd-tools craft-skill` and `bm-sdk query craft-skill.*` list, assess, and insert a skill into a single agent type's `agent_skills` for the length of one task. Ephemeral by default (`craft-skill release`), sticky with `--sticky`, and every insert is recorded in `.planning/craft-skills/pins.json`.
- **Two-axis trust gate on every insert.** A safety axis (publisher allowlist, full-SHA commit pin, https source, bundled scripts either reviewed or refused) and a license axis (an SPDX classifier: permissive allowed; copyleft and source-available flagged; unlicensed, non-commercial, and proprietary blocked). The gate is structural and takes a one-time human approval; the model never vouches for a skill on its own.
- **Propose-on-fit wiring.** When a quick task, a discussed phase, or an autonomous phase enters a catalog skill's domain, `craft-skill match` shortlists the candidate deterministically and the model only judges relevance. Interactive runs show one accept prompt carrying the publisher, the license obligation, and the trust tier before an ephemeral insert; autonomous runs auto-insert only when the gate returns allow and log the pin. Document deliverables (docx, pdf, pptx) skip the catalog and go to Claude Code's built-in document skills.
- **SKILL.md conformance gate and Agent Skills spec watch.** The plugin's own skills are checked against a native subset of the Agent Skills spec (name and description required, allowed-tools well-formed, optional fields reported as advisories), with a fixed skill-count ceiling and a description-length ratchet. It runs in CI and the pre-commit hook and fails loudly instead of regenerating its baseline. The spec and its reference linter join as a fifth idea-only upstream, watched by cron; `craft-skill assess <id> --validate-external <dir>` can optionally run the pinned upstream linter against an external candidate directory and blocks the verdict on any error.
- **Ship preflight warns when a verification predates the revision being shipped.** `/bm:ship` now compares the commit that last wrote the phase VERIFICATION.md against HEAD. If HEAD has moved since, it warns with the commit count and a `git log --oneline` hint so a stale pass does not ship unnoticed. Read-only and advisory: it never blocks and never re-runs verification.

### Fixed
- **SDK craft-skill assess fails closed on a bare `--validate-external`.** It now matches the CJS twin and refuses rather than silently returning the base verdict when no external directory is given; a twin-parity test guards it.
- **Command namespace settled on the `/gsd:` colon form across plugin content.** The remaining `/gsd-<skill>` dash forms in source were rewritten to `/gsd:<skill>`, and the generated `/bm:` surface regenerated from it.

## [4.9.1] - 2026-09-24  (Claude Opus 5.5)

Adopts Claude Opus 5.5 as the top general model tier. No config migration required.

### Changed
- **Claude Opus 5.5 is now the `opus` tier.** The `opus` tier resolves to `claude-opus-5-5` for the Claude-compatible runtimes (claude, opencode, copilot, hermes); `claude-opus-5` is retired to legacy upstream. Non-Claude runtime aliases are unchanged. The model id was verified against Anthropic's live model documentation. Opus 5.5 is cheaper than Opus 5 ($4 per input MTok and $20 per output MTok, versus $5 and $25), so the executor, code-reviewer, and the other opus-tier agents get the newer model at a lower rate.

## [4.9.0] - 2026-09-20  (per-language import-habit drift detection)

Adds a per-language import-habit drift axis to the native convention detection, an idea ported from the VibeDrift second upstream (v0.18.0). First cut covers four regex-reliable dimensions.

### Added
- **Import-habit drift detection for Python, Rust, and Go.** The convention gate now derives and flags four per-language import habits by majority vote, alongside the existing casing and module-system axes: Python wildcard imports (`from x import *`) and absolute-versus-relative import style, Rust glob imports (`use x::*`), and Go import ordering (gofmt alphabetical within a block). Each dimension is voted and directory-scoped on its own, so a file can be consistent on one and drift on another, and it stays advisory (it never blocks). Test, seed, and script files are excluded, and Rust test-module preambles (`use super::*`) are left alone. The existing JS/TS module-system axis is unchanged and stays orthogonal: a file that admits Go or Python source no longer casts a stray vote on it. Parser-dependent habits (Rust intra-crate path style and use-grouping, Go stdlib/third-party/local grouping) are deferred.

## [4.8.1] - 2026-09-20  (resume-gap fixes + trusted global skill roots)

Ports two upstream resume-correctness fixes and adds an opt-in security setting. Follows gsd-core through v1.14.

### Fixed
- **Execute-phase resume no longer strands a phase whose plans are all done but the tail never ran (gsd-core #2868, #3684).** When every plan in a phase was complete, the run exited without checking whether the phase had actually finished. It now makes a status-aware decision: if verification never ran (no VERIFICATION.md) it resumes at the aggregate and verify gates; if verification passed but the run died before the roadmap checkbox was ticked it resumes at the roadmap update; a genuinely finished phase still exits; and a `--gaps-only` or wave-filtered slice that finds nothing still exits as before. Workflow-only change, and the checkbox rewrite stays idempotent.

### Added
- **`agent_skills_security.trusted_global_roots` (opt-in).** A `global:<name>` skill whose real path resolves outside the runtime global skills directory is rejected by default as a symlink escape. This new config array lets you allow-list additional trusted directories so such a skill loads, with an audit note on stderr when the widened boundary is used. Absolute paths only; the filesystem root and your home directory are refused; the default empty list keeps the current strict behavior unchanged. Both resolver twins.

## [4.8.0] - 2026-09-20  (bm- agent names + upstream sync ports)

Renames the internal agents from the `gsd-` prefix to `bm-`, and ports four correctness fixes from upstream gsd-core v1.12 through v1.14. The agent rename is additive: `bm-<role>` is the primary name and the legacy `gsd-<role>` keeps resolving in `.planning/config.json` keys and the CLI through the 4.x line, retiring at v5.0 on 2026-10-01.

### Changed
- **Agents now use the `bm-` name prefix.** All 33 agent definitions are renamed from `gsd-<role>` to `bm-<role>` (for example `gsd-executor` becomes `bm-executor`), and every internal spawn points at the `bm-` name. Existing `agent_skills` and `model_profile_overrides` config keys that use the old `gsd-<role>` spelling keep working: both resolver twins normalize the legacy name to the new one, and the CLI accepts either spelling. This is the agent-name half of the wider `/gsd:` to `/bm:` migration; the `gsd-` spellings retire at v5.0.

### Fixed
- **STATE.md field read and write are line-anchored, closing a data-loss edge (gsd-core #4010, #4243, #4481).** The bold and plain field grammar used a whitespace class that could span a newline, so replacing an empty field could consume the following line, and a field-shaped string in prose could be matched instead of the real row. Both read and write, for bold and plain fields and the `state get` reader, now anchor to line start and match only same-line whitespace. This is the same class as the v4.7.1 fix, on functions it did not cover. Both twins.
- **Init phase ordering is decimal-aware (gsd-core #4023).** Init sorted phase ids by integer part, so decimal ids like `7.1`, `7.2`, `7.10` and inserted phases like `72.1` ordered wrong; init now uses the decimal-aware comparator the rest of the tree already uses. Both twins.
- **Roadmap analyze ignores headings inside code fences (gsd-core #4478).** The phase-heading and checklist scans were not line-anchored and did not skip fenced blocks, so a `## Phase N:` inside a code block could inflate the phase count. Both twins.
- **The next-phase roadmap fallback picks the lowest successor (gsd-core #3701).** When falling back to roadmap order, it returned the first heading after the current one in document order rather than the numerically lowest, so an out-of-order roadmap could point at the wrong next phase. Both twins.

## [4.7.3] - 2026-09-19  (agent_skills plugin skills are now invocable)

Completes the #33 fix. The agents that receive `agent_skills` now hold the Skill tool, so the load-by-name directive that shipped in v4.7.2 is actually followable. Patch release, no config migration.

### Fixed
- **Agents can now act on a `global:<plugin>:<skill>` entry (#33).** v4.7.2 emitted a directive telling the agent to load a plugin skill via the Skill tool, but the agents that receive `agent_skills` did not list the Skill tool, so the directive had no effect. The 19 agents that receive `agent_skills` now grant the Skill tool, so gsd-executor, gsd-planner, gsd-verifier and the rest can load a configured plugin skill by name at start. A capability probe confirmed a granted subagent can invoke the Skill tool and load a plugin skill by name; the static grant and the unchanged directive are covered by the gates. After updating, refresh the plugin and run `/reload-plugins` for the new agent tool grants to take effect.

## [4.7.2] - 2026-09-17  (agent_skills accepts plugin skills)

Adds the documented `global:<plugin>:<skill>` form to the `agent_skills` config, reported as #33. Patch release, no config migration.

### Fixed
- **`agent_skills` now accepts `global:<plugin>:<skill>` so a Claude Code plugin skill can be injected into an agent (#33).** The resolver rejected the namespaced form (its name check allowed no colon) and only ever resolved a personal skill under `~/.claude/skills/`, so a skill that ships as a plugin (for example `superpowers:brainstorming`) could not reach gsd-executor, gsd-planner or gsd-verifier. On the Claude runtime the resolver now emits a load-by-name Skill-tool directive in the agent's `<agent_skills>` block, so the agent loads the plugin skill by name at start. It resolves no filesystem path, because the plugin cache is versioned and has no stable path to reference. A plain `global:<name>` (no colon) still resolves to `~/.claude/skills/<name>/SKILL.md` as before, malformed names are skipped with a warning, and non-Claude runtimes skip plugin entries. Both resolver twins carry the change and matching regression tests. This also fixes a separate case where the CJS `agent-skills` output was truncated on piped stdout.

## [4.7.1] - 2026-09-16  (STATE.md writer data-loss fix)

Fixes a data-loss bug in the STATE.md writer handlers reported upstream as #32. Patch release, no config change.

### Fixed
- **The `state.*` handlers no longer rewrite STATE.md on a path that reports failure, and `update-progress` no longer deletes the frontmatter `total_phases` line (#32).** Two root causes, one per resolver twin, both closed by a "write only what you parsed" rule. A handler that cannot parse the file now returns without writing, so a caller told "nothing happened" really gets an untouched file (same bytes, same mtime). Separately, `update-progress` now edits only the human-readable progress line in the body and leaves the structured frontmatter block alone, so a greedy pattern can no longer cross a newline and drop `total_phases`. The zero-plan no-op guard and the executor-content preservation logic are unchanged. Both twins carry the fix and matching regression tests.

## [4.7.0] - 2026-09-16  (prose-slop ratchet for the plugin's own docs)

Adds a machine-checkable prose gate over the plugin's own README and CHANGELOG, and records a fourth idea-source upstream. This is plugin-self CI infrastructure, not a downstream capability. No config migration required.

### Added
- **Prose-slop ratchet over README and CHANGELOG (`bin/maintenance/check-user-docs-prose.cjs`).** A sibling to the user-docs jargon ratchet. It counts anti-slop violations (em-dash and en-dash characters, a small set of filler marketing words, and cliche opening phrases), strips fenced code blocks first, and fails at commit time and in CI only when a count grows above a recorded baseline. The baseline was captured from the real files, so historical CHANGELOG entries stay frozen in place rather than getting rewritten, and the README side starts and stays at zero. The rule set makes mechanical the anti-slop writing guidance that had no automated check before. Run the checker with `--write-baseline` to accept a deliberate change.

### Changed
- **The Upstream projects list now names four sources.** Added ASD-STE100 Simplified Technical English, the 1986 aerospace controlled-language standard, as a fourth idea-only upstream alongside VibeDrift. Buildomator never runs it; the new prose ratchet is a native port of its machine-checkable subset. See the Upstream projects section of the README.

## [4.6.0] - 2026-09-02  (Fable 5.1 + native drift-detection precision)

Adopts Claude Fable 5.1 as the top model tier and ports two precision heuristics from the VibeDrift second upstream (v0.20.0) into the native drift detection. No config migration required.

### Added
- **Claude Fable 5.1 is now the `fable` tier.** The `fable` tier (the quality-profile default for the heaviest agents: planner, roadmapper, debugger, and the other reasoning-heavy lanes) now resolves to `claude-fable-5-1` for the Claude-compatible runtimes; `claude-fable-5` is retired to legacy upstream. Non-Claude runtime aliases are unchanged. The model id was verified against Anthropic's live model documentation.

### Changed
- **The convention vote and conformance check ignore non-app files.** Test, spec, seed, script, and fixture files no longer participate in the derived per-project naming/style convention, and are no longer flagged against it. Previously a project with many snake_case test files could skew the vote and then flag its own kebab-case app files as drift. App-legitimate names (for example `contest`, `prescript`, `attestation`) are preserved. Ported natively from VibeDrift v0.20.0.
- **The duplicate-code index drops constructor and callback-wrapper phantoms.** The structural duplicate detector was indexing class constructors and test-style callback wrappers (`test("...", function(){...})`) as if they were real functions, producing phantom duplicate pairs at high similarity. The extractor now skips constructor-named and call-shaped-head matches. The exclusion is narrow: genuine duplicated class methods are still detected (guarded by a positive-control test). Ported natively from VibeDrift v0.20.0.

## [4.5.6] - 2026-09-02  (upstream sync ports: parsing, progress, sentinel guards)

Ports ten Claude-relevant correctness fixes from upstream gsd-core v1.10.0 and v1.11.0 into both resolver twins plus the skills and reviewer workflow. The rest of that upstream range was multi-runtime infrastructure (Codex, Cursor, Kimi, Trae, Pi, Gemini, Windows shims) or upstream-only CI and does not apply to this Claude-only plugin. Also repoints the VibeDrift second-upstream release watcher at the project's live GitHub home. No version-facing behavior changes for existing projects; these harden edge cases in roadmap and state parsing.

### Fixed
- **A leading UTF-8 BOM no longer silently drops all frontmatter (gsd-core #2977).** The frontmatter parser matched the opening `---` fence at byte 0, so a document saved with a leading BOM (common from some Windows editors) parsed as having no frontmatter at all. A single leading BOM is now stripped before the fence match. Both twins.
- **Letter-named phase directories are counted in their milestone (gsd-core #3213).** Milestone membership used a greedy match that dropped phase directories named with letters (for example `A-`..`L-`), fabricating phase counts. Membership is now segment-boundary aware. Both twins.
- **`roadmap.analyze` accepts letter-prefixed phase ids (gsd-core #3036).** Custom non-numeric-leading phase ids resolved to a phase count of zero; they are now parsed. Both twins.
- **New phases are inserted inside the active milestone (gsd-core #3163).** Add-phase located the insertion point with a whole-file scan that could file a new phase under an archived milestone; insertion is now scoped to the active milestone section. Both twins.
- **The milestone one-liner is read from a summary-shaped heading (gsd-core #3170).** One-liner extraction could copy the wrong heading's text into `MILESTONES.md`; it now anchors to a summary-shaped heading and yields nothing rather than the wrong text. All three sites.
- **`state update-progress` no longer zeroes a shipped milestone (gsd-core #3233).** When the milestone scan found zero plans (for example just after archiving), progress was rewritten from a shipped 100 percent back to 0; it is now a no-op in that case. Both twins.
- **`init` derives the next phase from roadmap order (gsd-core #3581).** A stray artifact directory could make `init` skip a pending phase and disagree with `analyze`; the next-phase frontier is now derived from roadmap order. Both twins.
- **Sentinel phases (0 and 999.x) no longer trip health warnings (gsd-core #3225).** Backlog and meta sentinel directories fired spurious "exists on disk but not in ROADMAP" (W006/W007) warnings and a false numbering-gap warning; the health and consistency checks now skip sentinel phase ids. Both twins.
- **The Claude reviewer lane no longer inherits `CLAUDE.md` and auto-memory (gsd-core #2483).** The cross-review `claude -p` session now runs with project instructions and auto-memory disabled, so the second opinion is independent and cheaper.

### Changed
- **Skills no longer carry `effort:` frontmatter (gsd-core #3151).** The `progress`, `stats`, and `version` skills emitted an `effort:` line that invalidated Claude's prompt cache on every invocation; the line is removed.
- **The VibeDrift release watcher points at the live repository.** `bin/check-vibedrift-release.sh` fetched release notes from a repository path that no longer resolves; it now uses `VibeDrift/VibeDrift`, matching the `@vibedrift/cli` package's own repository field. Version detection (npm-based) was unaffected; only the notes in the notification email were.

## [4.5.5] - 2026-08-07  (SDK completion-guard parity)

Plugin-native patch. Surfaced while triaging the upstream sync (a divergence in our own two resolver twins).

### Fixed
- **A ticked roadmap checkbox can no longer promote a with-plans paused phase to complete in the SDK resolver.** The checkbox-over-disk override in the SDK's `initProgress`, `initManager`, and `roadmap.analyze` handlers lacked the `planCount === 0` guard the CJS twin already had, so an `- [x]` on a phase whose only summary is paused could force it to `complete` and route or commit out of order (the same class as the earlier resume-ordering fix). All three SDK sites now match the CJS: the checkbox promotes only a zero-plan legacy phase; a phase with plans keeps its status-aware disk state. Both resolver twins are now aligned across every checkbox-override site.

## [4.5.4] - 2026-08-07  (upstream sync ports: project-root, backlog-skip, worktree)

Ports four Claude-relevant fixes from upstream gsd-core 1.8.0-1.9.x into both resolver twins. Other upstream work in that range was multi-runtime infrastructure (OpenCode/Pi/Kimi/VS Code/host-integration) and does not apply to this Claude-only plugin.

### Fixed
- **`findProjectRoot` no longer crosses a nested git-repo boundary (gsd-core #2843).** When a nested child repository sat below the starting directory, the resolver trusted the child's own `.git` and walked up to a wrong ancestor project that happened to have a `.planning/`. It now stops at the nearest git boundary before trusting an ancestor's `.planning/`, so nested repos and worktrees resolve to the correct project. Declared `sub_repos`/multi-repo config still crosses as intended. Fixed in both twins.
- **Phase-completion's next-phase scan skips backlog sentinels (gsd-core #2786).** The stage-2 roadmap scan could advance `next_phase` into a `### Phase 999.x (BACKLOG)` heading; it now skips 999.x sentinels the same way the on-disk scan already did. Both twins.
- **`/bm:code-review-fix` honors `workflow.use_worktrees` (gsd-core #2825).** The code-fixer previously created a git worktree unconditionally; it now respects the opt-out and edits on the current branch when worktrees are disabled.
- **Worktree branch guards accept the `agent-<id>` and `worktree-wf_*` namespaces (gsd-core #1995, #3021).** The per-agent branch guards matched only `worktree-agent-*`; they now also accept the `agent-<id>` and Workflow-backend `worktree-wf_*` shapes, so a Claude Code branch-naming change or the Workflow backend does not hard-fail worktree execution. The protected-ref deny-list is unchanged.

## [4.5.3] - 2026-08-04  (fix doubled command prefix)

Plugin-native patch.

### Fixed
- **Slash commands no longer show a doubled namespace prefix** (`/bm:bm:next`, `/gsd:gsd:next`). Claude Code namespaces a plugin skill as `/<plugin>:<skill-name>`, but every skill's `name:` frontmatter also carried the prefix (`name: gsd:next`, rewritten to `name: bm:next` in the bm build), so the plugin name was prepended onto an already-prefixed name. All 86 skill `name:` fields are now bare, so commands render with a single prefix again: `/bm:next`, `/gsd:next`. Body invocation references and agent names are unchanged. Refresh the plugin and run `/reload-plugins` to pick it up.

## [4.5.2] - 2026-08-02  (/bm:update detects the plugin distribution)

Plugin-native patch.

### Fixed
- **`/bm:update` no longer tries to install upstream open-gsd over a marketplace-plugin install.** The update command was written only for the legacy npm `get-shit-done` layout, so on a Claude Code marketplace-plugin install it would fall through to `npx @opengsd/get-shit-done-redux` and overlay a different distribution. It now detects the plugin distribution first (a filesystem check of the plugins cache, working for both the `gsd-plugin` and `buildomator` marketplace names), reports the installed and latest versions, and points you at the correct refresh path (refresh via `/plugin` Marketplace, then `/reload-plugins`). It only falls back to the legacy npm updater when no plugin cache is present. Documentation is unchanged: this is a behavior fix, and the command still cannot self-reload, so the manual refresh step remains.

## [4.5.1] - 2026-08-01  (self-healing tool-envelope leaks in planning artifacts)

Plugin-native; no upstream port. Mitigation for a Claude Code tool-call serialization defect.

### Fixed
- **Leaked tool-call envelope tags are now stripped from planning artifacts by a PostToolUse hook.** Claude Code intermittently appends its own tool-call closing tags (`</content>`, and often `</invoke>`) to the tail of a large single-shot `Write`, so a generated document ends with stray markup after its last real line. This is a decoder-level model defect (tracked upstream), not something a plugin can prevent at the write, but a new `hooks/gsd-envelope-sanitizer.cjs` runs after the write and removes the trailing unbalanced closers. It is tightly scoped to `.planning/*.md` files, fails closed (it never strips a tag that has a matching opener, so legitimate balanced XML and real content are untouched), is idempotent (safe when both the `gsd` and `bm` plugins are enabled), and is fail-soft (it never blocks or errors a tool call). The trigger correlates with how XML-tag-dense the written content is: a sweep of one user's projects found the leak concentrated in the most tag-heavy artifacts (plans) and absent from plain-markdown ones.

## [4.5.0] - 2026-07-30  (token-lean query output + resolve-model fix)

Plugin-native; no upstream port. Two independent improvements to the `bm-sdk query` path.

### Changed
- **`bm-sdk query` now emits compact single-line JSON instead of pretty-printed output.** Query results are the most-run command surface (state and plan lookups run over a thousand times a month), and the pretty-print indentation was pure token overhead on every call. The output is now minified, which cuts the bytes carried into agent context by roughly 15 to 20 percent on the large `init.*` context bundles (and similar across the board), with no field loss. The `--raw` / text / field-pick output modes are unchanged, and on-disk files the tools write (like `config.json`) stay human-readable. Both resolver twins (CJS and SDK) minify identically, so cross-twin parity is unaffected. The one workflow that parsed the old multi-line output by line position (`ship.md`) now reads structured fields from `state.json` instead.

### Fixed
- **`resolve-model` no longer returns an empty model when `.planning/config.json` is absent.** The SDK resolver had an early return that yielded an empty model for a missing config file (under a comment that wrongly claimed CJS parity), while any present config, even an empty `{}`, resolved correctly. A missing file now flows through the same defaults path as an empty config, so a fresh project resolves the default `balanced` tier like everything else. The CJS resolver was already correct and is unchanged. Regression tests pin missing-config resolution equal to empty-config across both twins.

## [4.4.0] - 2026-07-26  (bm-sdk is the primary CLI name)

Plugin-native rebrand step; no upstream port. Follows the same gsd-core line as 4.3.x for provenance.

### Changed
- **The SDK CLI command is now `bm-sdk`, with `gsd-sdk` kept as a working alias.** This is the `/gsd:` to `/bm:` rebrand reaching the command surface, done additively so nothing breaks in the 4.x line. New `bin/bm-sdk` and `bin/bm-sdk.cmd` wrappers sit alongside the unchanged `bin/gsd-sdk` wrappers (both resolve to the same CLI, verified byte-identical output), `sdk/package.json` lists `bm-sdk` first with `gsd-sdk` second, and every internal invocation across workflows, agents, skills, and hooks now calls `bm-sdk`. Presence-check guards prefer `bm-sdk` and fall back to `gsd-sdk`, so a mixed install keeps working. `gsd-sdk` continues to work through the whole 4.x line and is removed at v5.0 on 2026-10-01, together with the `/gsd:` prefix retirement. If you call the CLI directly, switch to `bm-sdk` at your convenience; there is no rush.

## [4.3.1] - 2026-07-25  (adopt Claude Opus 5)

### Changed
- **Adopted Claude Opus 5 (`claude-opus-5`) as the `opus` model tier.** Claude Opus 5 shipped 2026-07-24 as Anthropic's flagship for agentic coding, replacing Opus 4.8 (now legacy). Updated the `opus` tier for the four Anthropic-compatible runtimes in the shared `sdk/shared/model-catalog.json` that both resolvers read (`claude`, `copilot` -> `claude-opus-5`; `opencode`, `hermes` -> `anthropic/claude-opus-5`); the non-Anthropic tiers (`codex`/`gemini`/`qwen`) are unchanged. The model id was verified against the live models overview, not assumed. No effort override is set: Opus 5 defaults to `high` effort on Claude Code, which is Anthropic's recommended level for routine work, so GSD agents run on Opus 5 at `high` for free. Also refreshed the `settings-advanced.md` runtime-defaults table, which had drifted (it still showed Opus 4.8, and Sonnet 4.6 from before the Sonnet 5 adoption), and updated the `fable-tier` test assertion.

## [4.3.0] - 2026-07-23  (community-health advisory, assumption-drift advisory, valid-YAML frontmatter)

Follows gsd-core 1.7.0 for the two ports. Three independent improvements built in parallel.

### Added
- **`/bm:health` now advises on missing community-health files for public GitHub repos.** When the project has a public GitHub remote and is missing a `LICENSE` and/or `SECURITY.md`, the health check proposes adding them (it proposes, it never auto-writes). The LICENSE advice reconciles declared-versus-file: if a license is already declared in a manifest but there is no `LICENSE` file, it proposes the matching file; if nothing is declared anywhere, it presents the copyleft (GPLv3) versus permissive (MIT/BSD) tradeoff and lets you choose, never picking for you. The `SECURITY.md` advice proposes a disclosure policy routed through GitHub private vulnerability reporting. Detection is fail-soft: no `gh`, a private repo, or a non-GitHub remote simply means the advisory does not fire. New `references/community-health-advisory.md`; wired into `workflows/health.md`.
- **The executor surfaces assumption drift as a non-blocking advisory (gsd-core 1.7.0 #1561).** While executing, `gsd-executor` now watches for its working assumptions drifting from the plan's `<action>` prose or the phase `CONTEXT.md` decisions, and when one drifts materially it emits a one-line advisory and records it under an `## Assumption Drift (advisory)` SUMMARY subsection. It is strictly advisory: no stop, no checkpoint, no prompt, no new resume state; auto-mode continues. It does not weaken the existing deviation rules, the decision-authority rule, or the definition-of-done rule.

### Fixed
- **Frontmatter serialization now emits valid YAML for unsafe scalar values (gsd-core 1.7.0 #1779).** `reconstructFrontmatter` (both resolver twins) previously wrapped a value in quotes without escaping embedded quotes or backslashes (so a value like `a "b": c` produced invalid YAML), and emitted values with leading YAML indicators, leading/trailing whitespace, or an empty string bare (breaking the parse or silently losing data). It now escapes `\` and `"` inside quoted values and quotes any value with a leading indicator, edge whitespace, or an empty string, and the parser (`extractFrontmatter`, both twins) unescapes on read so the round-trip is exact. Deliberately scoped: numeric-looking strings (`phase: 10`) and reserved words (`yes`, `no`, `null`) are left bare, because the GSD parser does not type-coerce and they already round-trip as strings, so nothing in the planning tree churns. CJS and SDK twins stay byte-identical; new round-trip regression tests on both sides, plus guard assertions that keep the bare cases bare.

## [4.2.2] - 2026-07-23  (status-aware plan/phase completion: a paused plan is no longer skipped on resume)

Safety-critical fix. Thanks to Amy Chapman for the forensics-grade report.

### Fixed
- **A plan paused at a blocking `checkpoint:human-verify` is no longer miscounted as complete and skipped, dispatching its successor out of `depends_on` order (#25).** GSD decided plan and phase completion by paired-summary *existence* and never read the summary's own `status:` frontmatter, so a plan that paused mid-execution (writing a partial `status: paused` SUMMARY) was counted complete: on resume it was skipped and its dependent successor ran against unbuilt output, inverting the checkpoint's purpose and, under default auto-commit, committing out-of-order work. Completion is now status-aware everywhere it drives a resume, skip, or advance decision. The v4.2.0 #1988 fix closed this for *stray* summaries (pair-to-a-plan before counting); this closes it on the *status* axis that fix did not cover. A readable SUMMARY with no status, `complete`, or any other value still counts complete; only an explicit incomplete status (`paused`, `partial`, `incomplete`, `blocked`, `gaps`, `gaps_found`, `not-complete`) is excluded. The fix spans every completion gate across both resolver twins and the workflows: the core `scanPhasePlans` counter (`plan-scan.cjs`/`.ts`), per-plan `complete` on `phase-plan-index` (`phase.cjs`/`phase.ts`), `core.cjs` `incomplete_plans`, `verify.phase-completeness` (`verify.cjs` + `verify.ts`), the checkpoint scanner that writes `HANDOFF.json` (`checkpoint.cjs`), the ROADMAP checkbox ticker plus its trust-over-disk override (`roadmap.cjs` + `roadmap-update-plan-progress.ts`, `init.cjs`), the public `PhaseRunner`/`GSD.runPhase` skip filter (`phase-runner.ts`, now keying on `!p.complete`), `check-completion.ts`, and the `transition.md` auto-advance gate. It also adds the inverse `safe_resume_gate` (a partial SUMMARY means resume *that* plan) and surfaces a `STATE.md` `stopped_at`-vs-count disagreement instead of silently trusting the file count. CJS and SDK twins stay byte-identical (golden parity held); new regression tests on both sides.

## [4.2.1] - 2026-07-21  (milestone-lifecycle workflows stop gating on close/sequence mechanics)

Patch release extending the v4.2.0 decision-authority rule into the milestone-lifecycle workflows, which it had not reached.

### Fixed
- **`/bm:new-milestone`, `/bm:complete-milestone`, `/bm:next`, and `/bm:do` no longer ask the user how to sequence a milestone close.** The v4.2.0 "gate only on genuine user decisions" rule reached `gate-prompts.md`, the anti-patterns reference, and the executor/planner agents, but not these workflows, so a prior milestone that was code-complete but never formally closed still produced a "how should I sequence this" menu. `new-milestone` now resolves that itself (close the prior milestone first via `complete-milestone`, then start the next at the following phase number, reported in one line with an easy opt-out), treats cosmetic leftovers (a stale in-progress marker, an empty parked `999.x` dir) as silent tidy-ups, and reserves confirmation for the single irreversible step: the `phases.clear` that permanently deletes phase directories (`.planning/` is gitignored), which now gets a one-line heads-up instead of being bundled into a sequencing menu.

## [4.2.0] - 2026-07-21  (Fable 5 permanent, gsd-core 1.7.0 Tier-1 correctness ports, verifier honesty, self-test enforcement)

Follows gsd-core 1.7.0 (Tier-1 correctness slice). Batches the first cherry-picks from upstream v1.7.0 with two quality refinements and the removal of the now-obsolete Fable 5 gate. No breaking changes; existing installs and config are unaffected.

### Added
- **The verifier abstains honestly instead of guessing (gsd-core 1.7.0 #1154 + #1820).** `gsd-verifier`'s `UNCERTAIN` verdict now carries an explicit sub-reason: `unverifiable_runtime` (real, defined behavior that only a run can confirm) versus `insufficient_spec` (the spec never defined the truth concretely enough to check, so the verifier abstains rather than guessing a PASS or FAIL). `gsd-planner` now authors probe predicates into `must_haves` for truths the spec leaves uncheckable, giving the verifier a ground truth instead of an abstain. The adversarial guard is intact: an observable absence is still a FAILED, never an abstain. Agent-instruction change, carried into `dist/bm`.
- **`/gsd:fast` and the executor now require running the check before calling work done.** The fast workflow's verify step no longer accepts "or do a quick sanity check", and the executor gained a definition-of-done rule: a task is done only once its `<verify>` command has actually been run and its real output observed and reported, never from code inspection or a "should work". If a change genuinely cannot be run (prose-only, or it needs a live host, GUI, or credentials), the report must state what was and was not verified.

### Changed
- **Gates only fire on genuine user decisions, not GSD-internal mechanics.** `references/gate-prompts.md`, `references/universal-anti-patterns.md`, `agents/gsd-executor.md`, and `agents/gsd-planner.md` now direct agents to resolve mechanics themselves (scope-splitting, isolate-vs-main, sequencing, which mechanical fix, safe or obvious gap handling) and report the call in one line, reserving `AskUserQuestion` and `checkpoint:decision` for real product, strategy, scope-vs-effort, or taste decisions. A prompt that offers back the option you already recommended is a rubber-stamp.

### Fixed
- **An empty or unresolvable install manifest no longer deletes every `gsd-*` agent (gsd-core 1.7.0 #2018).** `bin/lib/surface.cjs` `_syncGsdDir` now skips the prune loop when the manifest is empty or unresolvable, so copying genuinely-new agents still runs but a null manifest cannot wipe the agent set. New regression test.
- **`config-set` keeps non-finite and string-typed values verbatim (gsd-core 1.7.0 #1581).** `Number('Infinity')`/`'-Infinity'` no longer coerce to `Infinity` (which JSON-persisted as `null`, silent data loss), and string-typed schema keys like `project_code` no longer coerce a numeric-looking value (`007`) to a number. Uses `Number.isFinite` plus a string carve-out keyed off the config path in `configSet`; both CJS and SDK twins, golden parity kept.
- **A stray non-plan `*-SUMMARY.md` can no longer flip a phase to complete (gsd-core 1.7.0 #1988).** Phase-completion counting now pairs each summary to a real PLAN before counting, wired through every consumer in both resolvers, including the independent duplicate scanners behind `init-manager`/`init-progress` and `roadmap.analyze`. Both twins, golden parity, new fixtures.
- **The MCP server advertises its real version (#24).** `mcp/server.cjs` derives `SERVER_INFO.version` from `.claude-plugin/plugin.json` at startup instead of a hardcoded `1.32.0`, so it tracks each release and cannot drift.

### Removed
- **The Claude Fable 5 sunset/time-gate is gone.** Fable 5 is now a permanent part of the Max plan, so the date-gate, which past its `2026-07-19` cutoff was silently downgrading every `fable` request to `opus`, has been removed from both resolvers (`bin/lib/core.cjs`, `sdk/src/query/config-query.ts`) along with the `fable.mode`/`fable.until` config keys and `tests/fable-sunset.test.cjs`. `fable` is now an ordinary always-available tier resolving to `claude-fable-5` with no date dependency (verified live). The `fable` model tier itself is unchanged.

## [4.1.2] - 2026-07-17  (audit-open no longer flags completed quick tasks)

Patch release on the 4.1.x line. Fixes a milestone-close audit false-positive.

### Fixed
- **`audit-open` (the `complete-milestone` pre-close audit) no longer flags completed quick tasks as "missing."** Two causes: the SDK scanner (`sdk/src/query/audit-open.ts`), which `complete-milestone` runs via `gsd-sdk query audit-open`, only looked for a bare `SUMMARY.md` while the quick workflow writes `<quick_id>-SUMMARY.md`; and both scanners treated a SUMMARY without an explicit `status: complete` field as incomplete. The SDK now discovers the prefixed SUMMARY (matching the CJS `bin/lib/audit.cjs` twin), and both scanners treat a readable SUMMARY as complete unless it explicitly declares an incomplete status (`incomplete`, `gaps`, `gaps_found`, `partial`, `blocked`). The CJS and SDK scanners are now byte-identical, covered by the golden CJS/SDK parity test. Adds `tests/audit-open-quick-tasks.test.cjs`, an SDK vitest unit test, and a cross-boundary parity fixture, wired into CI. In this repo the pre-close audit's quick-task flags dropped from 37 false positives to 3 genuinely incomplete dirs.

## [4.1.1] - 2026-07-16  (Buildomator org move, bm the primary install, marketplace-agnostic fallback, one-time bm auto-enable, Fable window extended)

Consolidates the v4.1 Buildomator rebrand and extends the Claude Fable 5 window. Existing installs are unaffected: the marketplace name (`gsd-plugin`), the plugin cache paths, and the `gsd@gsd-plugin` install identifier are all unchanged, so `/gsd:*` keeps working with nothing to re-enable.

### Added
- **`bm@buildomator` is now the primary install.** A separate `buildomator` marketplace ([github.com/buildomator/marketplace](https://github.com/buildomator/marketplace)) serves the `bm` plugin via a cross-repo source, so the README leads with `/plugin marketplace add buildomator/marketplace` then `/plugin install bm@buildomator`. `bm@gsd-plugin` keeps working, and `gsd@gsd-plugin` is documented as the legacy `/gsd:` prefix.
- **One-time bm auto-enable on the gsd SessionStart hook.** When the `bm` plugin is installed but not enabled, the gsd plugin enables it once (fail-soft atomic settings write, a durable one-time marker, and a stderr notice to run `/reload-plugins`), so migrating users get `/bm:` without hunting through `/plugins`. It never re-enables a plugin the user later deliberately disables. New `bin/lib/bm-autoenable.cjs` with unit tests.
- **The on-use deprecation nudge now names the install steps** (`/plugin install bm@gsd-plugin`, `/reload-plugins`, then `/bm:`), so `/gsd:` users can discover how to move to `/bm:`.

### Changed
- **Buildomator moved to its own GitHub org.** The repo was renamed and transferred to [github.com/buildomator/buildomator](https://github.com/buildomator/buildomator); the old `jnuyens/gsd-plugin` and `jnuyens/buildomator` paths 301-redirect. README and RELEASING now present Buildomator throughout, project-name prose reads "Buildomator", the intro links the former `gsd-plugin` location, a VibeDrift credit was added, and the inline upstream link was dropped from the intro.
- **Extended the Claude Fable 5 cutoff from 2026-07-07 to 2026-07-19.** Anthropic extended Fable 5's plan-included window through 2026-07-19 (11:59:59 PM PT; usage-credit-billed after). Bumped `FABLE_SUNSET_DATE` from `2026-07-07` to `2026-07-19` in both resolvers (`bin/lib/core.cjs` and `sdk/src/query/config-query.ts`, rebuilt `sdk/dist`), so the quality profile's heaviest agents resolve to `claude-fable-5` again through 2026-07-19 and auto-downgrade to `opus` from 2026-07-20. No manual revert; the per-project `fable.mode` / `fable.until` knob still overrides. Updated `tests/fable-sunset.test.cjs`.

### Fixed
- **The plugin-root fallback is now marketplace-agnostic (closes COMPAT-05).** The hook loaders (`hooks/hooks.json`, `hooks/run-bash-hook.cjs`), `bin/check-plugin-update.sh`, and `bin/lib/coexist.cjs` `pluginIdentity` now resolve the plugin under any marketplace cache dir (picking the globally newest version), so a `bm@buildomator` install cached under `~/.claude/plugins/cache/buildomator/bm/` still resolves when `CLAUDE_PLUGIN_ROOT` is pruned. `pluginIdentity` is segment-based, closing the Phase 14 COMPAT-05 gap. `CLAUDE_PLUGIN_ROOT` stays the primary path. New `tests/hook-fallback-resolution.test.cjs`, wired into CI.

## [4.1.0] - 2026-07-14  (Buildomator rebrand + additive /bm: command surface)

Minor release completing the v4.1 milestone. The project is renamed to Buildomator, and a new `/bm:` command surface is added alongside the existing `/gsd:` one. Follows the gsd-core `1.x` line.

### Added
- **Buildomator identity.** The plugin now presents as Buildomator wherever a human reads it: `plugin.json` and both `marketplace.json` entries carry a Buildomator-worded description, and `homepage`/`repository` point at [buildomator.com](https://buildomator.com). The machine `name` stays `gsd` and the `gsd` keyword is kept, so existing installs and searches keep resolving.
- **A `/bm:` command surface, added additively.** Buildomator ships as a second plugin (`name: bm`) generated from the same source, so every `/bm:X` command is identical to its `/gsd:X` counterpart. The marketplace lists both: Buildomator (`/bm:`) as the primary entry new users install, and Buildomator (legacy `/gsd:`) for everyone already on the old prefix.

### Changed
- **`/gsd:` is retained through the whole 4.x line with no disruption.** Nothing to re-enable, no reinstall, no behavior change for current users: `/gsd:*` keeps working exactly as before for the entire 4.x line while `/bm:` runs beside it. The on-use deprecation nudge now names the retirement date.
- **`/gsd:` retires at v5.0 on 2026-10-01.** v5.0 is the breaking release that removes the `/gsd:` prefix and flips the authored identity fully to Buildomator. Until then both prefixes are supported.

### Fixed
- **`argument-hint` frontmatter loads in stricter slash-command loaders.** Quoted the `argument-hint` values in the `health`, `add-todo`, `check-todos`, and `debug` skills so loaders that validate it as a string (GitHub Copilot CLI 1.0.65 and later) stop silently dropping those skills. No behavior change on Claude Code. Reported and fixed by @thejesh23 (#22, #23).

## [4.0.4] - 2026-07-01  (re-enable Claude Fable 5 through its redeploy free-usage window)

Patch release on the 4.0.x line. Claude Fable 5 was redeployed 2026-07-01 and is included in plan usage only through 2026-07-07, so the `fable` tier is switched back on for that window.

### Changed
- **Re-enabled the Claude Fable 5 tier through 2026-07-07.** Fable 5 was withdrawn ~2026-06-12 (the quality profile's heaviest agents fell back to Opus) and has now been redeployed. Bumped `FABLE_SUNSET_DATE` from `2026-06-12` to `2026-07-07` in both resolvers (`bin/lib/core.cjs` + `sdk/src/query/config-query.ts`, rebuilt `sdk/dist`), so quality-profile heavy agents resolve to `claude-fable-5` again through 2026-07-07 and auto-downgrade to `opus` from 2026-07-08 (when Fable moves to usage credits). No manual revert needed; the per-project `fable` knob (`fable.mode` / `fable.until`) still overrides. Updated `tests/fable-sunset.test.cjs`.

## [4.0.3] - 2026-07-01  (gsd-core 1.6.1 correctness slice + Claude Sonnet 5 + watcher fix)

Patch release on the 4.0.x line. Cherry-picks the worthwhile fixes from the gsd-core `1.6.1` line, adopts the newly released Claude Sonnet 5, and fixes a stale second-upstream watcher. Both parallel resolvers (SDK + CJS) stay in sync; `sdk/dist` rebuilt.

### Fixed
- **Roadmap analyze skips Phase 0 / Phase 999 sentinels (gsd-core 1.6.1 #1580).** `roadmap analyze` no longer counts placeholder/backlog sentinel phases in the phase list or flags a `999.x` checklist entry as a missing detail section. Ported to `sdk/src/query/roadmap.ts` and `bin/lib/roadmap.cjs`.
- **No more false "Milestone complete" on `<details>`-wrapped checklists (gsd-core 1.6.1 #1591).** The `phase.complete` isLastPhase fallback now matches heading, checkbox, and bold-checkbox phase forms (`- [ ] **Phase N: Name**`, the roadmap-template form), so completing the last on-disk phase no longer reports the milestone done when a later phase exists only as a checklist entry. Ported to `sdk/src/query/phase-lifecycle.ts` and `bin/lib/phase.cjs`; also closed a CJS/SDK parity gap (the SDK phase scan now skips `999.x` backlog dirs like the CJS already did). New regression tests on both sides.
- **VibeDrift release watcher no longer freezes.** `bin/check-vibedrift-release.sh` hardcoded `/usr/bin/npm`, which does not exist on Homebrew macOS, so under cron's minimal PATH it bailed before the version compare and stuck at an old version. It now resolves npm via `command -v` then known install locations.

### Changed
- **Adopted Claude Sonnet 5 (`claude-sonnet-5`) as the Sonnet model tier (gsd-core 1.6.1 #1847).** Claude Sonnet 5 shipped 2026-06-30, replacing Sonnet 4.6 (now legacy). Updated the Claude-model `sonnet` tier in `sdk/shared/model-catalog.json` (the single catalog both resolvers read); the deliberately non-Anthropic tiers (codex/gemini/qwen) are unchanged.

## [4.0.2] - 2026-06-29  (maintenance: version-alignment CI guard + portable mktemp on macOS)

Patch release on the 4.0.x line (4.1.0 stays reserved for the in-progress Buildomator milestone). Two standalone maintenance items committed during v4.1 planning. Follows the gsd-core `1.x` line.

### Added
- **Version-alignment guard.** `bin/maintenance/check-version-alignment.cjs` (plus `tests/version-alignment.test.cjs`, wired into a `version-alignment` CI job and the `check-drift` umbrella) fails the build when the active milestone major drifts off the product version line (it must equal the plugin major, or plugin major + 1 for a next-major in progress), and when `plugin.json` and `marketplace.json` versions disagree. Skips cleanly when there is no manifest or no milestone; override a deliberate transition with `VERSION_ALIGNMENT_ALLOW=1`. Codifies the single-version-line decision so the old "internal v1.x vs plugin 4.x" split cannot recur silently.

### Fixed
- **Non-portable `mktemp` templates collided on BSD/macOS (cherry-picked from gsd-core 1.6 #1520).** Five callsites used `mktemp ...-XXXXXX.json` / `.md`, putting a suffix after the X's. macOS `/usr/bin/mktemp` leaves those X's literal, so concurrent wave runs returned the same path and collided. Moved the X's to the end at all five (`execute-phase` and `quick` worktree manifests, `ship` PR body, `profile-user` answers and analysis); the temp files are referenced by variable, so the dropped extension was cosmetic. New `tests/mktemp-portable.test.cjs` regression guard, wired into the `drift-detectors` CI job.

## [4.0.1] - 2026-06-28  (fix: checkpoint hook no longer wipes HANDOFF.json or creates .planning/ in non-GSD dirs)

### Fixed
- **Periodic-checkpoint hook destroyed `HANDOFF.json` and created `.planning/` where it should not (#17).** `writeCheckpoint()` in `bin/lib/checkpoint.cjs` had no guards: it created `.planning/` when absent (so the PostToolUse hook spawned a `.planning/HANDOFF.json` in directories that are not GSD projects) and wrote a `phase:null/task:null` skeleton even with nothing to resume (so it silently blanked a hand-authored `HANDOFF.json` in an idle GSD project). Added two early-return guards before any filesystem mutation: no-op when `.planning/` does not already exist, and no-op for any non-`manual-pause` source when both `phase` and `task` are null. `/gsd:pause-work` still writes via the `manual-pause` bypass; active phase/task work still checkpoints. Regression test `tests/checkpoint-write-guards.test.cjs` (8 cases).

### Added
- **Pre-release CI gate for the #17 regression.** The checkpoint write-guards test now runs in CI (`.github/workflows/check-drift.yml`, `handoff-schema` job) on every push, so the data-loss failure mode fails the build before any tag. New `RELEASING.md` documents the pre-release checklist with CI as the source-of-truth gate.

### Changed
- README polish: install flow moved ahead of "What's New"; "Added features beyond upstream" descriptions tightened for scannability; intro reworded ("evolution" of GSD, not "packaging"); redundant "Based on" header dropped (covered by the Upstream projects section).

## [4.0.0] - 2026-06-27  (consistency and code-integrity safeguards, a second upstream, and an independent version line)

This is a milestone release (internal milestone v1.3) and the first on the plugin's own version line. The major bump is a **divergence signal, not a breaking change**: existing commands, config, and planning artifacts work unchanged, and the new capabilities are additive and opt-in. Follows the gsd-core `1.x` line.

### Added
- **Convention and architectural conformance gate.** A zero-dependency `bin/lib/conventions.cjs` derives a project's naming and architecture conventions (identifier/file casing, export/import style) by majority vote with a normalized-entropy signal, exposes `gsd-tools verify conventions --derive|--check`, and wires named-contract output into `gsd-pattern-mapper` (a `## Conventions` section in PATTERNS.md) and `gsd-code-reviewer` (CONVENTION-tier findings: convention deviation, verb-vs-body intent, architectural-split). Runs in the existing review path, never blocks.
- **Native drift detection.** Three native detection layers run as a single sweep over one bounded corpus via `gsd-tools verify drift`: structural near-clones (native MinHash+LCS in `bin/lib/semantic-dup.cjs`, heuristics ported from `@vibedrift/cli@0.14.4`), phantom/placeholder scaffolding (`bin/lib/phantom-scaffolding.cjs`), and convention reuse. A committed, auditable allowlist (`.gsd/drift-allowlist.json`) suppresses intentional duplication (e.g. the CJS/SDK dual resolver) while keeping suppressions visible in the report, and `.vibedriftignore` excludes generated/test paths. Surfaced through `/gsd:scan --drift` (ranked report) and an opt-in, warn-first `/gsd:audit-milestone` integrity gate (`workflow.drift_gate`, with `--fail-on-score N` as the only hard-exit escalation). Never throws, never exits non-zero by default.
- **VibeDrift as a second upstream.** GSD never installs or runs VibeDrift; it ports the heuristics natively (pinned to the v0.14.0 idea baseline) and watches the package for new releases via `bin/check-vibedrift-release.sh` (cron notifier; first-run seed, offline-safe, never fails cron) so future heuristics can be cherry-picked. See [README § Upstream projects](./README.md#upstream-projects).
- **Weekly plugin self-update watch.** `bin/check-plugin-update.sh` compares the installed plugin version (from the Claude Code plugin cache) against the latest `jnuyens/gsd-plugin` tag and emails only when the install is behind, since Claude Code's plugin auto-update is unreliable. Uses tags (not the lagging Releases feed) as the version signal; never fails cron.
- CJS/SDK config-schema parity test (`tests/config-schema-sdk-parity.test.cjs`) wired into CI, guarding the whole class of resolver drift.

### Changed
- **Versioning is now an independent line.** Retired the `plugin_major = gsd-core_major + 2` offset; the plugin major now signals its own milestones. Provenance (which gsd-core line a release follows) is noted per release. See [README § Versioning](./README.md#versioning).

### Fixed
- **`.vibedriftignore` is now applied.** The ignore list was loaded but never used; it now filters the drift corpus before any detector runs, so generated/test paths are excluded as documented.
- **Structural-dup detector now sees class methods.** `METHOD_RE` was declared but absent from the pattern set; added with a control-flow keyword guard so `if`/`for`/`while`/`switch`/`catch` are never extracted as functions.
- **`fable` tier accepted by both resolvers.** The SDK config schema accepted only `opus|sonnet|haiku` for `model_profile_overrides` while CJS accepted `fable` too; aligned the SDK pattern and added the parity test above.
- **Multi-level glob suppression.** `semantic-dup` `globMatch` mistranslated `**` (it matched the never-existing escaped form), so `sdk/src/**` failed to suppress nested paths and the intentional CJS/SDK dual-resolver pairs leaked into findings. Corrected so `verify drift` reports `suppressed: 21` with zero cross-resolver pairs in findings.
- Consumer workflows referenced non-existent `counts.findings`/`counts.suppressed` (the real keys are top-level `findings`/`suppressed` arrays); corrected in `scan.md` and `audit-milestone.md`.

## [3.7.2] - 2026-06-25  (fix: autonomous stops asking you to re-confirm before kicking off)

### Fixed
- **`/gsd:autonomous` paused to confirm scope before starting.** The workflow had no confirm-scope step, so the orchestrator improvised one out of caution before a long, expensive run: it printed the phase plan, then ended its turn waiting for the user to say "go" again, forcing them to repeat themselves and defeating the point of an autonomous command. A new `<autonomous_contract priority="critical">` block makes the rule explicit (show the phase plan, then continue into execution in the same turn; surface a discovered constraint, such as a migration-chain collision, as a one-line notice the orchestrator acts on, not a gate that waits for a reply), and phase discovery now instructs the orchestrator to proceed directly into the first phase rather than ending its turn on the plan table. The only permitted pauses remain the documented decision points: `human_needed` verification, `gaps_found` after one auto-retry, milestone audit gaps/tech-debt, and blockers. Two success criteria lock the behavior in. This is the same principle as the "recommended outcome must be silent" rule, applied to autonomous kickoff.

## [3.7.1] - 2026-06-21  (fix: /gsd:version exit code + resilience sweep extension)

### Fixed
- **`/gsd:version` reported `Error: Exit code 1` when up to date.** The update-hint `&& printf` chain returned non-zero whenever the installed version equaled the latest (the version-equal test fails and short-circuits the chain), so Claude Code flagged the command as an error even though it printed correctly. Switched to an `if/then/fi` block (always exits 0), and compacted the bash from 8 lines to 4 to cut the per-invocation token cost (dropped the curl fallback and comments; `git ls-remote` remains the tag source).

### Changed
- **Resilience sweep extended to `/gsd:validate-phase` and `/gsd:secure-phase`.** Both are genuine-judgment gates (validate: which gaps are auto-testable vs manual-only; secure: verify vs deliberately accept-risk), so they keep their prompt but now mark the fix-it action ("Fix all gaps" / "Verify all open threats") as recommended, since that is the whole reason you ran the command, instead of a neutral menu. secure-phase's accept-risk stays a deliberate security choice (never the default) and its enforcing gate is unchanged.

## [3.7.0] - 2026-06-21  (improved resilience when sessions are broken)

When a session drops and resumes, phases can be left partially delivered. GSD used to either lose the thread or confront the user with hard-to-read internals questions. This release heals instead: it finishes the build-work that was in flight and auto-fixes mechanical gaps, reserving questions for genuine judgment calls in plain language.

### Added
- **Interrupted UATs are never lost.** A started-but-unfinished `{phase}-UAT.md` (`status: testing`/`partial`) is now a hard invariant in `/gsd:next` (Route 0.5, mirroring the existing incomplete-phase invariant): it is routed to `/gsd:verify-work` before any forward action, regardless of `current_phase`. The detour commands (`/gsd:quick`, `/gsd:add-phase`, `/gsd:explore`) also leave a "↩ resume UAT" breadcrumb above their Next-Up (rule 8 in `references/continuation-format.md`). Previously only `/gsd:progress` surfaced a partial UAT, so after a detour advanced `current_phase` the UAT could go silently incomplete and be found out late.

### Changed
- **Coverage gates auto-heal a tagging gap instead of interrogating with internals.** The decision-coverage (§13a) and requirements-coverage (§13) gates grep plans for literal `(D-NN)`/REQ-ID tags. The plan-checker (Dimension 7) already verifies semantic coverage, so a failure is almost always a traceability gap, not a coverage gap. The gates now backfill the missing tags onto the plans that already implement the decision/requirement and proceed silently; only items implemented in NO plan surface, in plain language with re-plan recommended (the requirements gate stays conservative: tag only when a plan really covers it). The old behavior confronted the user with `D-NN`/`must_haves`/`truths` jargon and recommended re-planning over the safe fix. Genuine scope/quality gates (source-audit §9c, plan-checker bounce) are unchanged: they already recommend the fix in plain language.
- **`/gsd:version` is leaner and node-independent.** Inlined into the skill (the separate `workflows/version.md` is removed, roughly a 3x cut in the markdown loaded per call) with a compact `grep`/`git`/`curl` block, so it works even when node is broken.

### Tests
- `tests/uat-resume-invariant.test.cjs`, `tests/coverage-gate-autoheal.test.cjs`; `version-command.test.cjs` rewritten for the inlined skill.

## [3.6.3] - 2026-06-20  (fix: UI-SPEC gate honors auto_advance)

### Fixed
- **The UI-SPEC gate dead-ended even with auto-advance on.** `plan-phase` §5.6 checked only the ephemeral chain flag (`auto_chain_active`, false on manual invocation), so a manual `plan-phase` on a frontend phase with no UI-SPEC.md printed a "run `/gsd:ui-phase` then re-run" gate even though `auto_advance` defaults on (3.6.0). It now reads `active` (chain OR `auto_advance`): with auto-advance on and no `--no-auto`, it auto-generates the UI-SPEC (`Skill ui-phase --auto`) and continues, no gate. `--no-auto` or `auto_advance: false` keep the manual gate; `--skip-ui` still plans without a UI-SPEC; `/gsd:ui-phase` stays available for an interactive design session. The discuss/CONTEXT gate is intentionally left interactive (the discussion is build-critical and worth keeping live).

## [3.6.2] - 2026-06-20  (fix: correct update instructions + leaner /gsd:version)

### Fixed
- **"How to update" instructions were stale.** Both the README Updating section and the `/gsd:version` update hint pointed at the deprecated `/plugin marketplace update` + `/plugin install` commands. Now they describe the actual flow: `/plugins` -> Marketplace -> select gsd-plugin to refresh -> Esc twice (updates it on disk), then `/reload-plugins` in each open session. README also notes `/gsd:version` for checking the active version.

### Changed
- **`/gsd:version` is leaner and node-independent.** The skill runs at `effort: low` (cheap read-only report) with trimmed prose, and the installed-version parse uses `grep`/`sed` instead of `node`, so it keeps working even when node is broken (e.g. the Homebrew simdjson library drift) and skips the node startup.

## [3.6.1] - 2026-06-20  (fix: profile template path in flat-layout installs)

### Fixed
- **Profile commands could not find their templates in installs.** `BUNDLED_GSD_TEMPLATES_DIR` resolved to the nested `get-shit-done/templates` path while the sibling agents dir already used the flat `../../agents`, so `/gsd:profile-user` and dev-preferences generation failed with "Template not found" in the plugin's flat layout. Now resolves to `../../templates`. SDK rebuilt and bundled.
- **CJS/SDK new-project default divergence:** `configNewProject` hardcoded `commit_docs: false` while the CJS `buildNewProjectConfig` and `CONFIG_DEFAULTS` use `true`; aligned to `true`.

### Internal
- Cleaned up a large batch of pre-existing SDK test failures that assumed upstream's nested `get-shit-done/` layout: golden `gsd-tools.cjs` resolution (prefers the repo's `bin/gsd-tools.cjs` when `CLAUDE_PLUGIN_ROOT` is unset), `secrets` / `command-seam` / `agent-skills` / `assembled-prompts` path references, and `config-mutation` test `HOME` isolation. The remaining golden subprocess-parity tests are environmental integration checks and flaky under full-suite subprocess concurrency (they pass in isolation).

## [3.6.0] - 2026-06-20  (less GSD housekeeping prompts: auto-follow recommendations, context-aware auto-advance, severity-routed gaps)

Minor bump. The theme is removing interactions about GSD's own plumbing while keeping every interaction about what you are building. A process prompt that merely confirmed a recommendation is a default, not a question, so those now auto-follow the recommendation (announced, with a per-run escape); build and design prompts are untouched.

### Changed
- **Rubber-stamp prompts removed (process only).**
  - Research gate: the unconditional "Research first (Recommended)?" prompt is gone; plan-phase honors the existing `workflow.research` (default on), with `--research` / `--skip-research` as per-run escapes.
  - Discuss-phase "explore more / ready for context?" gate auto-proceeds to write CONTEXT.md (say "explore more" to open more gray areas).
  - First-run `/gsd:new-project` offers a single "use recommended defaults" gate seeded with built-in defaults instead of roughly 8 back-to-back config prompts ("Modify" / "Configure fresh" still customize fully).
- **`auto_advance` now defaults on, and is context-aware.** Cheap phases (2 plans or fewer) flow plan to execute hands-free; big phases pause for a `/clear` hand-off (clean context plus live wave checkpoints); discuss to plan stays interactive (explicit `--chain` runs the full silent chain). Default flipped in both the CJS and SDK resolvers (kept in sync; SDK rebuilt and bundled). The `settings` recommendation and `references/planning-config.md` default updated to match.
- **Verification gaps auto-route by blocking severity.** The verifier writes `has_blocking_gaps` plus per-gap `severity` to VERIFICATION.md frontmatter (from its existing BLOCKER vs WARNING judgment); `check.verification-status` parses it (fail-safe: unknown severity counts as blocking). `execute-phase` then auto-escalates goal-breaking gaps to gap-closure and auto-parks minor-only gaps to backlog, with no "how should these gaps be handled?" prompt. Each path prints the inverse as a one-line override. Anti-ballooning scope discipline preserved (only minor gaps park).

### Added
- `--no-auto` flag on `plan-phase` / `discuss-phase` to opt out of the now-default auto-advance per run.
- `check.verification-status` now returns `blocking_gaps`, `minor_gaps`, and `has_blocking_gaps`.

### Tests
- `tests/housekeeping-prompt-reduction.test.cjs`, `tests/auto-advance-context-aware.test.cjs`, `tests/gap-auto-routing.test.cjs`, plus SDK `check-verification-status` severity and frontmatter cases.

## [3.5.0] - 2026-06-14  (adopt gsd-core 1.5.0-rc slice: lazy MVP refs + low-effort status reads)

Minor bump opens the 3.5.x line, which begins tracking the `@opengsd/gsd-core` 1.5.x series. This release adopts the two pieces of the 1.5.0-rc that fit a Claude-only plugin; the rest of the roughly 55-feature rc (multi-runtime support, the Capability Registry refactor, `context:fork` on heavy skills, the install-time `disallowedTools` deny-list) was assessed and deliberately not ported (see Notes).

### Changed
- **Lazy-load MVP-only reference bodies on non-MVP runs** (adapted from gsd-core #746/#720). `plan-phase`, `execute-phase`, and the `gsd-planner` / `gsd-executor` agents previously `@`-imported four MVP-only references (`planner-mvp-mode.md`, `user-story-template.md`, `skeleton-template.md`, `execute-mvp-tdd.md`) into context on every run, including non-MVP ones. The `@` sigil is now stripped so each is a lazy path the agent Reads only when `MVP_MODE` / `WALKING_SKELETON` / `MVP+TDD` is active. Behavior is unchanged; non-MVP planning and execution simply carry less context. `workflows/mvp-phase.md` keeps its eager imports (invoking it is itself MVP mode). New `tests/lazy-mvp-refs.test.cjs` guards against any eager `@`-import being reintroduced in the four in-scope files.
- **`effort: low` on the `progress` and `stats` quick-status reads** (slice of gsd-core #820/#769). Both are cheap read-only reports; running them at low reasoning effort (a native Claude Code skill-frontmatter field) saves tokens with no quality cost. New `tests/effort-frontmatter.test.cjs`.

### Notes (1.5.0-rc assessed, not ported)
- **`context: fork` on `execute-phase` / `plan-phase` / `autonomous` (#820): skipped.** A fork runs as a subagent, which cannot prompt the user (AskUserQuestion is unavailable to subagents) and returns only its final result to the parent. That would break these skills' checkpoints, the plan-verification revision loop, the blocker handler, the `Next Up` continuation block, and HANDOFF-based resume.
- **`effort: xhigh` on the heavy orchestrators (#820): declined.** A static high effort is an always-on cost floor with no equivalent of the ultracode cost window, and it does not propagate to the executor/planner subagents that do the actual work, so it mostly pays to think harder about dispatch.
- **Install-time `disallowedTools` deny-list on read-only agents (#1081/#767): skipped.** The plugin's read-only agents already ship `tools:` allow-lists that exclude write tools, so the deny-list is redundant; upstream's install-time injector exists only to work around multi-runtime frontmatter limits the plugin does not have.

Full suite 23/23.

## [3.4.11] - 2026-06-13  (default-branch resolver + Fable availability knob; no upstream change)

### Changed
- **Claude Fable 5 availability is now a tunable knob (`fable.mode` / `fable.until`), defaulting to auto-fallback to `opus`.** Claude Fable 5 became unavailable around 2026-06-12 (earlier than the originally planned 2026-06-22), so the `fable` tier falls back to Opus and quality-profile heavy agents resolve to Opus. Because it may come back quickly, availability is now config-driven and auto-selecting rather than hardcoded:
  - `fable.mode`: `auto` (default, date-gated) | `on` (force available) | `off` (force opus).
  - `fable.until`: ISO date overriding the auto cutoff (default `2026-06-12`).

  When Fable returns, flip it with one command, no code change: `config-set fable.mode on` (or `config-set fable.until 2026-09-30`). The knob is read straight from `config.json` (bypassing `loadConfig`, which builds a fixed key set) and honored on **both** resolution paths (`bin/lib/core.cjs` and the rebuilt SDK `sdk/src/query/config-query.ts`); registered in both config-key schemas so `config-set` accepts it and no "unknown key" warning fires. Verified end-to-end on both paths: `auto` -> opus, `on` -> fable, `off` -> opus, `until: <future>` -> fable. `tests/fable-sunset.test.cjs` gains knob + CJS/SDK-parity coverage. The ultracode 2026-06-22 cost window is unrelated to Fable availability and is unchanged.

### Fixed
- **Default-branch resolution no longer diverges between `main` and `master`.** The branch-forking workflows (`execute-phase`, `quick`, `ship`, `complete-milestone`, `pr-branch`) each ran their own bash that detected only `refs/remotes/origin/HEAD` and then hardcoded a `:-main` fallback, with two of them ignoring the `git.base_branch` config entirely. On any checkout where `origin/HEAD` is unset (a `git init` + `git remote add` repo, a fresh fetch, many worktrees, most CI checkouts) this silently fell back to `main` even on a `master` repo, so GSD forked phase/quick branches off a non-existent base and targeted PRs at the wrong branch (the wasted/diverging work). Replaced all five with a single `gsd-tools.cjs base-branch` resolver (`core.resolveBaseBranch`) whose precedence is `git.base_branch` config -> `origin/HEAD` symref -> **`git remote show origin`** (the authoritative source the old code never consulted) -> local `master`/`main` existence -> `main`. Pure `git`, **no `gsd-sdk` dependency** (it lives in the CJS core the hooks already use, so it survives any future removal of the bundled SDK). New `tests/base-branch-resolver.test.cjs` covers the precedence and guards against any workflow re-introducing a hardcoded `:-main`/`:-master` fallback. Suite 21/21.

## [3.4.10] - 2026-06-12  (/gsd:version resolution fix + token-overhead reduction; no upstream change)

### Changed
- **Reviewed and compacted all 173 token-loaded instruction documents** (`workflows/`, `skills/`, `agents/`, `references/`) for **~1,810 fewer lines** loaded into context per invocation, with no behavior change. Removed pure overhead: verbose multi-paragraph prose, decorative ASCII banners (collapsed to single heading lines), repeated blocks, oversized examples, over-commented bash, and genuinely non-Claude scaffolding (this plugin is Claude Code only). Executed as a multi-agent pipeline (one agent compacts each file under strict preserve-behavior rules, a second independently diff-verifies that only overhead was removed), followed by deterministic integrity checks.
- **Preserved and re-verified** all behavior-bearing content: bash commands and ordering, `${...}` paths and `gsd-sdk`/`gsd-tools.cjs` invocations (632 commands, unchanged), `subagent_type=` spawns (67, unchanged), gates, JSON schemas, frontmatter, `<ultracode_gate>` blocks, security/validation notes, and the Claude-serving runtime fallbacks. Two of those were initially over-removed and restored after the verifiers flagged them: the **`TEXT_MODE` fallback** (required for Claude Code `/rc` remote sessions where AskUserQuestion TUI menus do not work, so NOT non-Claude dead weight) across 40 files, and the **orchestrator-wait rule** (relabeled ALL RUNTIMES upstream in #913) across 25 files. Full suite 20/20; file-layout drift, jargon ratchet, and plugin manifest all pass.

### Fixed
- **`/gsd:version` now resolves the installed version reliably.** The first cut fell back to `$HOME/.claude/plugins/cache/gsd-plugin/current` when `CLAUDE_PLUGIN_ROOT` was unset (which it is in the Bash-tool environment), but recent Claude Code has **no `current` symlink** (the cache layout is `.../cache/gsd-plugin/gsd/<version>/`), so the command reported `Installed: unknown`. `workflows/version.md` now prefers `CLAUDE_PLUGIN_ROOT` when it points at a real manifest, else globs the newest versioned cache dir (`gsd/*/.claude-plugin/plugin.json`, `sort -V`), and only then tries a legacy `current` symlink. `tests/version-command.test.cjs` updated to assert the versioned-dir fallback. Verified against the live cache: `Installed: 3.4.9, Latest: 3.4.9` -> "on the latest release".

- **Hardened the same `…/gsd-plugin/current` fallback in all 16 other executed bash references** (`resume-work`, `graphify`, `from-gsd2`, `plan-phase`, `plan-review-convergence`, `code-review`, `ingest-docs`, `spec-phase`, `gsd-phase-researcher`, `gsd-planner`). Each `node "${CLAUDE_PLUGIN_ROOT:-…/current}/bin/gsd-tools.cjs"` (and the `code-review` `fallow-runner` `require`) now uses a command-substitution default that globs the newest versioned cache dir only when `CLAUDE_PLUGIN_ROOT` is unset: `${CLAUDE_PLUGIN_ROOT:-$(ls -d "$HOME/.claude/plugins/cache/gsd-plugin/gsd/"*/ 2>/dev/null|sort -V|tail -1)}`. The 68 prose (non-executed) `current` mentions are left as-is. `tests/skill-cjs-path-resolution.test.cjs` updated to accept both fallback forms.
- **`workflows/version.md` compacted** from 102 to 40 lines (terser comments, collapsed resolution + status logic) to cut per-invocation token cost, with identical behavior.

## [3.4.9] - 2026-06-11  (/gsd:version command + legacy install-path sweep; no upstream change)

### Added
- **`/gsd:version` command.** A read-only command that prints the installed plugin version (from `.claude-plugin/plugin.json`) and checks GitHub for the latest release, then shows the update steps only when you are behind or the check could not run. The online check is best-effort and never blocks or fails the command. It checks **git tags** (`git ls-remote --tags`, with a `curl` tags-API fallback), because this repo ships releases as tags and the GitHub "Releases" feed lags (it still reported 3.4.5 while tags were at 3.4.8). It is the lightweight, report-only sibling of `/gsd:update` (which performs the upgrade). New `skills/version/SKILL.md` + `workflows/version.md`; listed in `/gsd:help`. New `tests/version-command.test.cjs`.

### Fixed
- **Repointed every dangling `.claude/get-shit-done/` install-path reference across the operational docs** (51 files in `workflows/`, `skills/`, `agents/`, `references/`, starting with `plan-review-convergence.md`). The legacy `$HOME/.claude/get-shit-done/` (and `~/...`, `@./...`) path is the old non-plugin install location and does not exist on a plugin install, so these references silently dangled. Run as a multi-agent sweep: one agent classified and rewrote each file's references by context, a second independent agent adversarially verified each, then a deterministic pass reconciled the form per the established convention:
  - **`@`-includes** (`<required_reading>` / `<execution_context>` directives) use `@${CLAUDE_PLUGIN_ROOT}/<sub>` (Claude Code's plugin loader substitutes `${CLAUDE_PLUGIN_ROOT}`; an `@`-include is not shell-expanded), now 115 across the swept files.
  - **Non-`@` paths the agent reads or executes** (bash commands, "Read template/Load `path`" prose) use the resolver form `${CLAUDE_PLUGIN_ROOT:-$HOME/.claude/plugins/cache/gsd-plugin/current}/<sub>`, which falls back when `CLAUDE_PLUGIN_ROOT` is unset (common in Bash-tool environments) where the bare form would break.
  - Also fixed one genuinely-broken executed require (`workflows/code-review.md`: `require('./get-shit-done/bin/lib/fallow-runner.cjs')` -> resolver form).
  - **Deliberately left** the intentional bare `get-shit-done/` references that are not broken install-path refs: legacy-install detection/management in `update.md` and `reapply-patches.md`, few-shot example data in `references/few-shot-examples/`, the layout table in `gsd-intel-updater.md`, source-location citations, and the `gsd-debugger.md` line that explains the legacy installer.
  - New `tests/legacy-path-sweep.test.cjs` guards against re-introducing a broken `.claude/get-shit-done/` install-path reference (scans 288 operational docs). The file-layout drift baseline was regenerated to 137 (all Category A / targets exist; the increase reflects more references now using the correct `@${CLAUDE_PLUGIN_ROOT}/` form, which the detector also counts).
- **`.claude-plugin/marketplace.json` version sync.** The marketplace manifest had drifted to `3.4.5` while `plugin.json` advanced to `3.4.8`; `marketplace.json` drives `/plugin install`, so the stale value could serve an older version on discovery. Bumped to match, and `tests/version-command.test.cjs` adds a plugin.json/marketplace.json version-parity guard so the two cannot drift again silently.

Full suite 20/20.

## [3.4.8] - 2026-06-11  (ultracode orchestration signal + Fable sunset SDK fix; no upstream change)

### Fixed
- **Fable sunset now applies on the live spawn path** (completes v3.4.7). v3.4.7 added the 2026-06-22 `fable` -> `opus` fallback to `bin/lib/core.cjs` only, but the path that actually resolves agent models for workflows is `gsd-sdk query init.*`, which runs the **SDK** resolver (`sdk/src/query/config-query.ts` `resolveModel`, built into `sdk/dist`), not the CJS module. The SDK `resolveModel` returned the bare `fable` alias with no sunset, so after 2026-06-22 spawns would still request the unavailable tier. Ported `applyFableSunset` (+ `fableAvailable`, `FABLE_SUNSET_DATE`, the `GSD_FABLE_SUNSET_NOW` test override) into the SDK resolver and applied it to both the profile alias and the phase-type tier before the runtime / `resolve_model_ids` / alias exits, mirroring CJS. Verified end-to-end against the rebuilt `sdk/dist`: with `model_profile: quality`, `init.quick` `planner_model` resolves `fable` before the cutoff and `opus` after. `tests/fable-sunset.test.cjs` gains a CJS/SDK parity guard. The v3.4.7 SUMMARY/notes claim that the SDK resolver was off the spawn path was incorrect.

### Added
- **`workflow.ultracode` orchestration signal**, auto-on through 2026-06-22. A Claude Code only config knob that runs the GSD commands where multi-agent fan-out genuinely pays off at maximum depth. It is a **signal, not a mechanism**: a plugin cannot trigger Claude Code's multi-agent Workflow orchestration on the user's behalf, so the flag does not spawn anything by itself. Each good-fit workflow carries a short `<ultracode_gate>` block that resolves whether ultracode is active and, when active, applies that command's deeper behavior; otherwise the command runs exactly as before. **Active automatically through 2026-06-22** (the deeper runs are included during that window, the same cutoff as the Fable 5 sunset) and **off afterward** because it becomes extra-paid; an explicit `workflow.ultracode` value (`true`/`false`) overrides the window in either direction. The gate resolves this with `config-get workflow.ultracode --default auto` plus a `date +%F` comparison, so no resolver code is duplicated (the agent evaluates the window). Wired into the three strongest fits: `/gsd:map-codebase` (spawn the full mapper set, never a trimmed subset, and reconcile overlapping findings), `/gsd:code-review` (run every review dimension regardless of depth, then adversarially refute each finding before reporting), and `/gsd:review` plan-review convergence (add a second independent reviewer panel + an extra convergence pass, keep findings only on panel agreement). `/gsd:execute-phase` and `/gsd:new-project` research already run at full fan-out and are documented as unchanged. Registered in **both** config-key allowlists that the plugin ships, `bin/lib/config-schema.cjs` (CJS) and `sdk/src/query/config-schema.ts` (the SDK that `gsd-sdk query` actually runs, rebuilt into `sdk/dist`); a key added to only one is rejected by `config-set` on the real path, so `tests/ultracode-signal.test.cjs` includes a CJS/SDK parity guard. Surfaced in `/gsd:settings` and defined in the new `references/ultracode-mode.md` (single source: the auto/override truth table, per-command behavior, not-a-good-fit list). Full suite 18/18.

## [3.4.7] - 2026-06-11  (Fable sunset; no upstream change)

### Added
- **Claude Fable 5 auto-falls-back to Opus after 2026-06-22.** Fable is offered only through 2026-06-22, but v3.4.4 made `fable` the quality-profile default for the 9 heaviest agents, so past the cutoff those agents would resolve to an unavailable model. `bin/lib/core.cjs` `resolveModelInternal` now downgrades the `fable` tier to `opus` at resolution time once the date passes (new `applyFableSunset`/`fableAvailable` helpers + `FABLE_SUNSET_DATE = '2026-06-22'`). The downgrade happens right after the tier is computed, before the runtime / `resolve_model_ids` / alias exit points, so every path sees one consistent effective tier. The sunset day is inclusive (available through `2026-06-22T23:59:59.999Z`, falls back from 2026-06-23). No config edit is needed; `GSD_FABLE_SUNSET_NOW` (ISO date) pins "now" for tests, and an unparseable value is treated as still-available so a bad env var never forces the fallback early. `init.cjs` resolves `planner_model`/`executor_model` through this same function, so agent spawns inherit the fallback; non-Claude runtimes (which only alias `fable` to their own top model) and explicit per-agent/`model_overrides` are unaffected. New `tests/fable-sunset.test.cjs` (11 checks) plus an end-to-end check that quality-profile `gsd-planner` resolves `claude-fable-5` before the cutoff and `claude-opus-4-8` after. Full suite 17/17.

## [3.4.6] - 2026-06-11  (community-reported fixes; no upstream change)

Batch of three plugin-local correctness fixes raised through the project's issues and a contributor PR. None are upstream adaptations; all are flat-layout/plugin-install bugs that only surface in the packaged plugin.

### Fixed
- **Agent spawns now use the `gsd:` namespace** (closes #14). Under a Claude Code plugin, `plugin.json` `name: "gsd"` registers every agent as `gsd:gsd-<name>`, so a bare `subagent_type="gsd-<name>"` fails with "agent type not found" and the spawn silently falls back or errors. All 69 bare `subagent_type="gsd-*"` references across `workflows/`, `skills/`, and `agents/` are now `subagent_type="gsd:gsd-*"`, and the `<available_agent_types>` prose lists are namespaced to match. Adds `tests/agent-namespace-spawn.test.cjs`.
- **`workspace.json` lookup extended to a three-slot fallback chain** (closes #10; PR #15 by @qmarcelle, cherry-picked as `41459a5` with authorship preserved). `bin/lib/workspace-json.cjs` now resolves `.agents/workspace.json` first, then the legacy `.agents/agents.workspace.json`, then the oldest `agents.workspace.json`, so workspaces written by any prior layout are still found after upgrade instead of being treated as missing. Adds `tests/workspace-json-integration.test.cjs`.
- **Skill docs point CJS invocations at the plugin resolver** (closes #13). `skills/intel`, `skills/graphify`, and `skills/from-gsd2` documented `gsd-tools.cjs` calls against a hardcoded `$HOME/.claude/get-shit-done/bin/gsd-tools.cjs` path that does not exist in the flat plugin layout, so every documented CJS call was broken on a real install. All 12 references now use the `${CLAUDE_PLUGIN_ROOT:-$HOME/.claude/plugins/cache/gsd-plugin/current}/bin/gsd-tools.cjs` pattern already used by `resume-work`. Adds `tests/skill-cjs-path-resolution.test.cjs`. Full suite 16/16.

### Docs
- Corrected the CHANGELOG header's versioning note from the old `+ 1` offset to the current `+ 2` scheme (gsd-core 1.4.x maps to plugin 3.4.x).

## [3.4.5] - 2026-06-09  (adapts gsd-core #936 from v1.4.3)

### Fixed
- **`workflows/plan-review-convergence.md`** (cherry-pick of upstream #936, `16d9b2e8`): the cross-AI plan-convergence workflow (`/gsd:review` convergence loop) wrapped `gsd-plan-phase` inside `Agent()` at both the initial-planning and replan sites. `gsd-plan-phase` is a spawner skill (it spawns `gsd-planner` and `gsd-plan-checker`); on Claude Code a depth-1 `Agent` has no Agent tool, so the wrapped plan-phase could never spawn its sub-agents and the **replan loop silently produced no revised plan when reviewers flagged HIGH concerns**. Both sites now run plan-phase **inline** (bare `Skill()` at depth 0) so it can spawn its sub-agents at depth 1. `gsd-review` stays wrapped in `Agent()` (it is a Bash leaf with no sub-agent spawns). Adds `tests/plan-convergence-inline-planphase.test.cjs` with a structural guard that no workflow wraps `gsd-plan-phase` in `Agent()`. The other two gsd-core v1.4.3 fixes were assessed and skipped: #934 prunes orphan `gsd-pristine/get-shit-done/` snapshots from the upstream get-shit-done->gsd-core rename, which the plugin's flat layout never had; #935 is upstream changeset-CLI release infrastructure.

## [3.4.4] - 2026-06-09

### Added
- **Claude Fable 5 as a new top model tier.** Fable 5 (`claude-fable-5`) is Anthropic's new flagship, a tier above `opus` (1M context, priced ~2x Opus at $10/$50 per Mtok). Added as a first-class `fable` tier in `sdk/shared/model-catalog.json` for every runtime: the Anthropic-compatible runtimes (claude/copilot -> `claude-fable-5`; opencode/hermes -> `anthropic/claude-fable-5`) get the real model; non-Claude runtimes (codex/gemini/qwen) alias `fable` to their most capable model so a fable-tier agent still resolves; Group-B runtimes carry `fable: null`. The **quality profile** now uses `fable` for the 9 heaviest agents (`routingTier: heavy` — planner, roadmapper, debugger, assumptions-analyzer, debug-session-manager, eval-planner, framework-selector, security-auditor, user-profiler). Standard/light agents and the balanced/budget profiles are unchanged, so cost only rises for quality-profile users on those heavy agents. `fable` is first-class everywhere tiers are accepted: `core.cjs` `VALID_TIERS` and the `config-schema.cjs` `model_profile_overrides.<runtime>.<tier>` regex both include it, so `models.<phase>: fable` and `model_profile_overrides.<runtime>.fable` work too. `settings-advanced.md` tier docs/table updated; the SDK source tier-union types include `fable` and the bundled SDK was rebuilt. Both `bin/lib` and `sdk/dist` read the catalog at runtime. New `tests/fable-tier.test.cjs` (26 checks); full suite 14/14. Verified end-to-end: with `model_profile: quality`, `gsd-planner` resolves to `claude-fable-5` while `gsd-executor` stays `claude-opus-4-8`.

## [3.4.3] - 2026-06-09  (adapts gsd-core #730)

Integrates the highest-value deferred TIER-2 fix from the gsd-core v1.4.x survey.

### Fixed
- **`bin/lib/core.cjs` `extractCurrentMilestone`** (adapts upstream #730, `edd3c6c3`): in a multi-milestone `ROADMAP.md`, the current-milestone window stopped at the next version-bearing heading, which is the milestone's *own* `## Milestone vX.Y … (Phase Details)` section. So every phase of any milestone after the first was invisible to `/gsd:discuss-phase`, `/gsd:plan-phase`, `state`, `roadmap list`, and `validate health` (W006) until a `.planning/phases/<N>/` directory already existed. The parser now also pulls in the current milestone's own `(Phase Details)` section, anchored boundary-aware to its exact version token (so `v3.0` does not match a `v3.0-A` sub-milestone). The fence-aware section-end scan was refactored into a reusable `computeSectionEnd` closure. This is a bespoke adaptation onto the plugin's older single-match base (we never took upstream's intervening `selected[]`-index refactor), not a verbatim port. No-op when no versioned Phase Details section exists, so single-milestone roadmaps are unaffected. Adds `tests/milestone-phase-details-scope.test.cjs` (two- and three-milestone reproduction + non-regression); suite 12/12.

Note on #768 (the other deferred TIER-2 item, CC permissions prepopulation): verified against current Claude Code docs that there is **no supported mechanism** for a plugin to seed `permissions.allow`/`deny` — `plugin.json` has no `permissions` field, and a plugin-bundled `settings.json` only honors `agent`/`subagentStatusLine` (permissions are ignored; an unknown manifest key fails `claude plugin validate --strict`). The only path is a documented snippet users paste into their own `settings.json`, so #768 stays deferred pending that doc decision.

## [3.4.2] - 2026-06-09  (follows gsd-core 1.4.2)

Hotfix follow-on to 3.4.1, integrating both real fixes from gsd-core's v1.4.2 hotfix (the rest of that release was changelog/version chores). Both refine capabilities 3.4.1 just shipped.

### Fixed
- **`hooks/gsd-context-monitor.js`** (upstream #925, `27af8183`): the monitor now echoes the actual invoking hook event (`data.hook_event_name`) instead of hardcoding `PostToolUse`. This is a **required companion** to the #770 `SubagentStop` wiring shipped in 3.4.1: Claude Code rejects hook output whose `hookEventName` does not match the triggering event ("expected SubagentStop but got PostToolUse"), so without this the Stop/SubagentStop/PreCompact context-headroom warnings were silently dropped. Falls back to the runtime heuristic only when the payload omits the field.
- **`workflows/plan-phase.md`** (upstream #921/#922, `a6229ec1`, plan-phase portion): the `<runtime_compatibility>` Agent gate is now attempt-based. Never pre-judge Agent availability by introspection; always attempt the actual `Agent()` call and treat only a real tool-unavailable error as the absence signal. Refines the #913 role-collapse guard. The `commands/` portions of the upstream PR are not applicable (no bundled commands).
- **`tests/context-monitor-hook-event.test.cjs`**: 6 checks locking the #770 + #925 pairing (the SubagentStop wiring and the event-echo fix ship together). Full suite now 11/11.

## [3.4.1] - 2026-06-09  (follows gsd-core 1.4.x; base = GSD 1.42.3-era + selective cherry-picks)

**Version scheme re-base.** Upstream moved to `@opengsd/gsd-core`, which restarted numbering at `1.x`. This release re-bases the plugin version to track the gsd-core line with a `+2` major offset: gsd-core `1.4.1` -> plugin `3.4.1`. The `+2` (rather than the old `+1`) keeps the version monotonically above the prior `2.45.x` lineage instead of regressing to `2.4.x`. See [README Versioning](./README.md#versioning). This single release bundles the auto-memory feature below and the 5 gsd-core v1.4.x cherry-picks.

New capability: automatic capture of durable decisions during ad-hoc work, so context persists between milestones without the user manually typing "remember".

Background: the plugin previously only auto-wrote memory at planned-phase completion, and that path was doubly broken and never wired into any workflow. The `write-phase-memory` dispatch called `memory.writePhaseMemory` (the export is `cmdWritePhaseMemory`, so it threw `not a function` on every call) and read the phase number from `args[0]` (the command name) instead of `args[1]`. The command was added in April and never invoked by a workflow, so in practice the plugin never auto-captured anything: all memory was manual. This release fixes both bugs and fills the ad-hoc gap.

### Added
- **Ad-hoc durable-decision capture** at the close-out of `/gsd:quick`, `/gsd:debug`, and `/gsd:fast`, gated on `workflow.auto_memory_capture` (default `true`). The orchestrating model judges whether a durable decision emerged (a hard preference, a non-obvious rationale, a resolved-bug root cause) and, if so, writes one memory and surfaces a single `Saved memory: <slug>` line. Conservative by design: most ad-hoc tasks capture nothing.
- **`bin/lib/memory.cjs`**: `cmdWriteDecisionMemory` + `appendDecisionIndex`. The model composes the body (durability is a judgment call); the helper resolves the auto-memory path (handling worktree-shared and remote memory dirs), writes `<slug>.md` with consistent frontmatter idempotently, and flat-indexes it in `MEMORY.md` matching the hand-curated one-line style.
- **`bin/gsd-tools.cjs`**: new plugin-only `write-decision-memory` dispatch (flag-parsed `--slug/--title/--description/--type/--body-file`).
- **`references/auto-memory-capture.md`**: shared protocol (config gate, conservative durability test, dedup-before-write, one-line notice) referenced by all three ad-hoc workflows.
- **`tests/auto-memory-capture.test.cjs`**: 23 checks (write + flat index + idempotency, the two phase-memory regressions, and the workflow wiring). Full suite now 10/10.

### Fixed
- **`bin/gsd-tools.cjs` `write-phase-memory`**: now calls `cmdWritePhaseMemory` (was the undefined `writePhaseMemory`) and reads the phase number from `args[1]` (was `args[0]`, the command name). The command was orphaned (never wired into a workflow), so neither bug had surfaced.

### Fixed (cherry-picks from gsd-core v1.4.x)
- **`bin/lib/state.cjs`** (upstream #905, `e0f67c75`): `syncStateFrontmatter` and `cmdStateJson` now preserve `current_phase` / `current_phase_name` / `current_plan` (plus `stopped_at` / `paused_at` / `progress`) from the existing frontmatter when the body lacks those annotations, instead of silently dropping them on rewrite. A real STATE.md data-loss fix, extending the plugin's state-preservation lineage.
- **`bin/lib/init.cjs` + `bin/lib/commands.cjs`** (upstream #904, `bf77c0b2`): normalize the phase token in the `phase_branch_template` so a set `project_code` no longer leaks into branch names (`gsd/phase-CK-01-foo` -> `gsd/phase-01-foo`), which broke branch resolution and could spawn duplicate branches.
- **`agents/` (14 agents)** (upstream #771, `3aed0282`): `color:` frontmatter values changed from hex/`magenta` to the 8 documented Claude Code named colors, so per-agent TUI coloring actually renders.
- **`agents/gsd-verifier.md`** (upstream #25, `ad1203f9`): Step 7b now proves a test EXISTS by enumeration (`--list` / `--collect-only`) and one PASSES by name, and forbids more than one full-suite run per verification, stopping the cross-language full-suite re-runs (`cargo`/`pytest`/`go`) that wasted minutes per must-have.
- **`workflows/plan-phase.md`** (upstream #913, `bb27263d`): adds a `<runtime_compatibility>` block (the Agent tool is available top-level; never collapse researcher/planner/checker roles inline; `--chain`/`--auto` suppress prompts only) and relabels all 7 orchestrator-rule markers from `CODEX RUNTIME` to `ALL RUNTIMES`. The `execute-phase` background-dispatch scoping is deferred (it crosses a plugin divergence).
- **`bin/lib/verify.cjs`** (upstream #892, `fe5c9c05`): `cmdValidateConsistency` and the W006 health check now also match checklist-style roadmap phases (`- [x] **Phase N:**`), not just headings, so a checklist-format ROADMAP no longer false-warns "Phase X exists on disk but not in ROADMAP.md" for every realized phase. Ported as an inline second regex pass (the plugin has no `buildRoadmapPhaseVariants` helper).
- **`hooks/hooks.json`** (upstream #770, `1b6bd66f`, SubagentStop slice): registers `gsd-context-monitor.js` on the new `SubagentStop` lifecycle event in the plugin's stale-path resolver-shim form, so context-headroom warnings also fire when a subagent finalizes. `Stop`/`PreCompact` were already registered; the `FileChanged` + `gsd-config-reload` slice is deferred.

Two further CC-relevant v1.4.x fixes were evaluated and intentionally deferred: #730 (multi-milestone `extractCurrentMilestone`) is a 97-line rewrite on a divergent, patched `core.cjs` base and needs its own focused task with a two-milestone test fixture; #768 (CC permissions prepopulation) lives in upstream's npm installer with no confirmed plugin-manifest equivalent. The multi-runtime emitters and release/CI infra that dominate the v1.3.1->v1.4.1 delta remain out of scope by design, so `3.4.x` tracks the gsd-core 1.4.x line as a selective cherry-pick, not byte-parity.

## [2.45.10] - 2026-06-08  (based on upstream GSD 1.42.3, with 5 cherry-picks from upstream v1.3.1)

Selective cherry-pick of five verified bug fixes from upstream's v1.0.0..v1.3.1 range, ported by hand into the flat layout. This is NOT a wholesale sync: a routine "sync to v1.3.1" investigation found upstream had restructured heavily (build-at-publish for `bin/lib`, the SDK retired, and a second rename to `@opengsd/gsd-core` at repo `open-gsd/gsd-core`), making a full vendor-and-merge a ~350-file migration. We pulled only the portable, low-risk wins instead.

Note on the gsd-core convergence question: upstream now ships its own native Claude Code plugin manifest (#766), but only on `next`, not in v1.3.1. Our manifest remains authoritative (it is a strict superset, adding the MCP server, a churn-resilient hook resolver, and the no-bundled-commands design); convergence is parked until #766 reaches a stable tag.

### Fixed
- **`agents/` (7 writer agents)** (upstream #582 `692343f8`, #571 `c2ebb1ba`): `gsd-eval-planner`, `gsd-ai-researcher`, `gsd-domain-researcher`, `gsd-phase-researcher`, `gsd-ui-researcher`, `gsd-debug-session-manager`, and `gsd-doc-writer` shipped with `Write` but no `Edit`. Their prompts call for surgical in-place section edits on shared files, so with no `Edit` tool they silently fell back to whole-file `Write`, clobbering sibling sections (last-writer-wins) while reporting success. Added `Edit` to all seven. `gsd-doc-writer` fix mode + critical_rules were rewritten to mandate `Edit` and forbid `Write` on existing files, and `workflows/docs-update.md` gained a post-fix >90%-shrink restore guard.
- **`bin/lib/commands.cjs`** (upstream #387 `bd98e568`, fixes #308): the Brave web-search `fetch()` had no timeout, so a hung connection blocked the agent indefinitely. Wrapped it in a per-attempt `AbortController` timeout (configurable via `GSD_WEBSEARCH_TIMEOUT_MS`, default 10s) plus a 2-retry loop for 429/5xx that honors `Retry-After` (capped at 60s). Non-429 4xx fail immediately.
- **`workflows/plan-phase.md`** (upstream #283 `ce945ef7`, fixes #275): the decision-coverage gate parsed only `.data.passed`/`.data.message`; it now reads `(.passed // .data.passed)` with a message fallback, tolerating top-level result fields from the CLI so the gate cannot silently mis-fire.
- **`workflows/{new-project,settings-advanced,settings-integrations}.md`** (upstream #243 `b2a8411e`, fixes #17): `AskUserQuestion` blocks that exceeded Claude Code's 4-option runtime cap (the settings-change multiselect, the runtime selector, and the review/agent-skills pickers) are now split into gated two-block flows, so options are no longer silently truncated.

## [2.45.9] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Behavior change addressing a real felt issue: in larger projects, GSD-managed milestones tend toward unbounded growth because the architecture has 4 workflows that add phases (`add-phase`, `insert-phase`, `add-backlog`, `plan-milestone-gaps`) against 1 that effectively closes them (`complete-milestone`). When `gsd-verifier` returns `gaps_found`, the historical default was to route the gaps into a follow-up phase via `/gsd:plan-phase --gaps`. That kept gap-driven phase multiplication going indefinitely.

This release flips the default. When `gaps_found`, the orchestrator now asks the user how to handle the gaps with three options: **Park to backlog** (recommended, gaps become 999.x backlog entries via `/gsd:add-backlog`, milestone ships when remaining in-scope phases close), **Escalate to current milestone** (gaps become a follow-up phase via `/gsd:plan-phase --gaps`, current behavior preserved), or **Decide later** (just print the summary, no action). The "Park to backlog" option is presented as the recommended default because most gaps are legitimately follow-up work, not blockers, and parking them surfaces the scope decision at the next milestone planning gate rather than mid-flight.

Why this matters: this project's own milestones (v1.0, v1.1, v1.2) all shipped at 3, 2, 3 phases with zero decimal-numbered inserts, which only works because the maintainer actively scope-polices. Larger team projects can't lean on a single judgment-bearer the same way, so the architectural bias toward addition becomes load-bearing.

Tradeoff: looser scope discipline. Teams that WANT exhaustive coverage and want every gap to close before milestone ship will prefer the previous default. They can still pick "Escalate to current milestone" on any individual gaps_found event. A config flag (`workflow.gaps_default_action: park | escalate`) is plausible if requests come in; not shipped yet.

Also bundled: the test stability commit from `834fa51` that landed unreleased on 2026-05-29 (refactor of `tests/mcp-write-tools-end-to-end.test.cjs` to drop the 6-sequential-spawn check, keeping `gsd_add_blocker` end-to-end + `gsd_plan_status` control case). 20/20 deterministic.

### Changed
- **`workflows/execute-phase.md`** verify_phase_goal step: `gaps_found` handling now presents an `AskUserQuestion` with three options ("Park to backlog (Recommended)", "Escalate to current milestone", "Decide later") instead of unconditionally routing to `/gsd:plan-phase --gaps`. Park-to-backlog runs `/gsd:add-backlog` for each gap and marks the phase as `gaps_parked` so the milestone can ship when remaining in-scope phases close. The escalation path is unchanged from the previous behavior.
- **`agents/gsd-verifier.md`**: softened the "Structure gaps for `/gsd:plan-phase --gaps`" guidance in 3 places to mention both downstream paths (backlog and escalation), so the verifier no longer pre-biases the orchestrator's routing choice.

### Fixed
- **`tests/mcp-write-tools-end-to-end.test.cjs`** (from unreleased commit `834fa51`): dropped the racy "all 6 write tools in one server" check. Each MCP write tool's spawnSync of `bin/gsd-tools.cjs` takes 1-3 seconds (node startup cost), so 6 sequential calls hit the test budget. Kept `gsd_add_blocker actually mutates STATE.md` + `gsd_plan_status (control)` which together preserve the regression signal for #11. 20/20 deterministic.

## [2.45.8] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Test stability fix for `tests/mcp-write-tools-end-to-end.test.cjs`. The v2.45.5 fix routes each MCP write-tool call through a `spawnSync('node', ['bin/gsd-tools.cjs', 'state', '<subcommand>'])` subprocess. The end-to-end test sends 6 sequential write-tool calls in one case, which means 6 sequential node-subprocess spawns inside the MCP server, each ~100-200ms. The test's original 1.5s post-request window was too tight: 5 of 5 local runs at v2.45.7 ship produced 1-2 of 3 passes instead of 3 of 3. Bumped the post-request wait to 5s and the overall test timeout to 15s. 5 of 5 runs now pass deterministically. The MCP server behavior itself is unchanged; this is purely a test budget adjustment.

### Fixed
- **`tests/mcp-write-tools-end-to-end.test.cjs`**: `POST_REQUEST_WAIT_MS` raised from 1500 to 5000, `TIMEOUT_MS` from 8000 to 15000, kill-after-stdin-end from 300ms to 500ms. CI determinism restored.

## [2.45.7] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Cuts the per-quick-task commit count roughly in half. The historical pattern was a "feat: do X" work commit followed by a "docs(quick-NN): X" docs commit immediately after, with the same description and the same blast radius. Measurement at v2.45.6 ship: 27 `docs(quick-NN)` commits in the previous 30 days, each one piggybacking on a feature commit above it. Humans reading git log saw twice the noise per task.

The fix is surgical: in `workflows/quick.md` Step 8, fold the docs into the preceding work commit via `git commit --amend --no-edit` when it is safe to do so. Safety conditions: the executor produced at least one new commit this run (HEAD differs from the EXPECTED_BASE captured before Step 6), HEAD is not a merge commit (avoids amending onto worktree-merge commits in worktree mode), `commit_docs` is true, and there are docs actually staged. When any condition fails, falls back to the original separate-commit behavior so worktree flows and `commit_docs: false` projects are unaffected.

What this means in practice: a single `/gsd:quick` task on a non-worktree project (the common case, including this plugin where `.planning/` is gitignored) now produces one commit instead of two. The commit message of the work commit stays the same; the docs files (PLAN.md, SUMMARY.md, STATE.md) just ride along with the code change.

Tradeoff to weigh: amend rewrites the most recent commit hash. If a CI run already started against that hash before the amend, the rewrite invalidates it. In practice this is safe because the amend happens within a single `/gsd:quick` invocation before any push.

Deferred for scope: `workflows/execute-phase.md` has 5 separate commit emission sites (wave-tracking, UAT gap closure, HUMAN-UAT persistence, phase complete, todo auto-close) which together produce many commits per phase. Each has different semantics, so they get their own pass in a future release. Also deferred: the pre-dispatch PLAN.md commit and the worktree-merge commit, both of which are load-bearing for the worktree isolation contract and would need coordinated changes.

### Changed
- **`workflows/quick.md` Step 8**: amend docs into the preceding work commit when safe instead of emitting a separate `docs(quick-NN): ...` commit. Fall back to the original behavior when amend would be unsafe (no new work commit, HEAD is a merge commit, `commit_docs: false`, or nothing staged). Commit count for a single `/gsd:quick` task drops from 2 commits to 1 in the common case.

## [2.45.6] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Nudges the `gsd-executor` agent's bias toward self-testing instead of asking the user. The agent prompt at `agents/gsd-executor.md:306` historically declared that `checkpoint:human-verify` should fire on ~90% of executor checkpoints. In practice this trained the executor to default to "can you verify X?" prompts even when the verification had a plausible automation path (file existence, grep, command exit code, test run). Lowering the declared share to 40% leaves 40% + 9% (decision) + 1% (human-action) = 50%, with the implicit remainder being silent automated checks the executor performs without emitting a checkpoint at all. That is the behavior shift: more self-testing, fewer interruptions for the user.

Why 40 specifically: a starting point we can tune later. If users observe the executor self-testing things it should not have (false positives), bump to 50 or 60. If users still feel over-prompted, drop to 30. The number is a knob, not a measurement; the value of the change is the bias signal, not the precise threshold.

Tradeoff to weigh: an executor that self-tests on a flawed automation (regex passes but semantics are wrong) could ship broken code with a green status. Mitigation: the executor already logs the exact commands it ran in commit bodies and SUMMARY.md, so spot-checks are cheap. We will revisit if the false-positive rate becomes observable.

### Changed
- **`agents/gsd-executor.md` line 306**: `checkpoint:human-verify (90%)` to `checkpoint:human-verify (40%)`. Sibling checkpoint types (`decision (9%)`, `human-action (1%)`) left untouched. The non-summing distribution (50% total declared) is intentional: it tells the executor that the remaining ~50% of checkpoints are silent automated checks, not user prompts.

## [2.45.5] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Fixes [#11](https://github.com/jnuyens/gsd-plugin/issues/11) reported by @tinmanlab (Hyeonseok Seong): all six MCP write tools (`gsd_advance_plan`, `gsd_record_metric`, `gsd_add_decision`, `gsd_add_blocker`, `gsd_resolve_blocker`, `gsd_record_session`) returned the misleading "state module not available" error for every call. The read tool `gsd_plan_status` was unaffected, which is why this slipped past most users (BashTool consumers use the `gsd-sdk query state.*` path which always worked).

## Root cause (two-layer drift)

The `bin/lib/state.cjs` module was refactored to expose `cmdStateX` (e.g. `cmdStateAdvancePlan`) but `mcp/server.cjs` still referenced the pre-refactor names `cmdX` (e.g. `cmdAdvancePlan`). The guard `if (state && state.cmdAdvancePlan)` evaluated false because the export was undefined, so the handler short-circuited to the "state module not available" branch. Even with names aliased, the in-process call would still fail because the handlers used a `process.argv`-mutation + `captureCmd` pattern that the refactored functions do not support. The refactored API expects explicit `(cwd, options, raw)` arguments.

A secondary issue: `bin/lib/core.cjs::output()` writes via `fs.writeSync(1, ...)` directly to file descriptor 1 to dodge the `process.exit` flush race. This bypasses `process.stdout.write` interception, so any in-process capture approach is fundamentally unreliable for state-library output.

## The fix

Replaced the in-process `captureCmd(state.cmdX)` dance with `spawnSync('node', ['bin/gsd-tools.cjs', 'state', '<subcommand>', '--raw', ...])`. This routes through `bin/lib/state-command-router.cjs` (the canonical argv-shape router) which dispatches to `state.cmdStateX(cwd, options, raw)`. MCP consumers now run through the exact same code path as direct CLI use, eliminating future drift. The spawn pattern matches the existing `gsd_commit_docs` handler.

Per the v2.45.0 state-handler preservation contract, `gsd_record_session` omits `--resume-file` when the caller does not pass one, so the existing `Resume File` value is preserved instead of being clobbered to literal `None`.

Thanks to @tinmanlab for the unusually thorough diagnosis. They cited the exact files, line numbers, and the calling-convention drift on first read.

### Fixed
- **`mcp/server.cjs`**: 6 MCP write tool handlers now route through `bin/gsd-tools.cjs state <subcommand>` via `spawnSync`, fixing the state-library API mismatch from the v2.42.x state.cjs refactor. New end-to-end regression test at `tests/mcp-write-tools-end-to-end.test.cjs` drives the MCP server as a child process, asserts no "state module not available" responses, and confirms `gsd_add_blocker` actually mutates STATE.md on disk. Wired into CI as a new `mcp-write-tools` job.
- **`bin/maintenance/pre-commit-drift-baseline.sh`**: the v2.45.4 jargon-ratchet block was unreachable because the file-layout PASS path had an early `exit 0` above it. Restructured as an explicit `if/else` so the jargon detector now runs unconditionally on every commit. Verified by injecting a `.planning/` reference into README.md, confirming the hook aborts, then reverting and confirming it passes.

## [2.45.4] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Adds a CI guard that catches GSD-jargon leaks into the plugin's own user-facing documentation (`README.md`, `CHANGELOG.md`). Scope is PLUGIN SELF ONLY. The guard does NOT police downstream user-project docs because downstream projects can legitimately use phase numbers and plan IDs for their own domain reasons (chemistry phase transitions, deployment phases, project-management methodologies, etc.). Policing user projects would be presumptuous and would generate noise.

The detector mirrors the existing file-layout drift detector: counts-based ratchet, baseline lives at `tests/drift-baseline.json` under a new `user_docs_jargon` section, regenerate with `--write-baseline` when a legitimate addition lands. Fenced code blocks are stripped before scanning so `/gsd:` command examples and file-path examples in `bash` blocks do NOT pollute the ratchet.

Design note: the pre-commit hook deliberately does NOT auto-regen the jargon baseline on regression (unlike the file-layout detector, which auto-regens benign growth). Auto-regen would defeat the catch. The point is to make the author pause, confirm the new mention was intentional, then explicitly run `--write-baseline`. That moment of explicit acknowledgment is the whole feature.

### Added
- **`bin/maintenance/check-user-docs-jargon.cjs`**: counts-based ratchet detector with four pattern categories (`planning_paths`, `artifact_names`, `plan_files`, `generic_phase_num`). Mirrors `check-file-layout.cjs` conventions: `--write-baseline`, `--dry`, requires repo root with `.git/` + `skills/`.
- **`tests/user-docs-jargon.test.cjs`**: 4-case discrimination test (clean fixture passes, injected jargon fails, code-block-stripped jargon is ignored, baseline write preserves the sibling `file_layout` section).
- **`tests/drift-baseline.json`**: new `user_docs_jargon` section with current counts captured as legitimate (36 planning_paths, 41 artifact_names, 3 plan_files, 17 generic_phase_num at v2.45.4 ship).
- **`.github/workflows/check-drift.yml`**: new `user-docs-jargon` job running the detector and the discrimination test on every push and PR.
- **`bin/maintenance/pre-commit-drift-baseline.sh`**: extended to fail-loud when the jargon ratchet regresses, with a clear message telling the author how to regenerate the baseline or override.

## [2.45.3] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Adds regression tests for three plugin-flat-layout patches that have been wiped or contested across past upstream sync cycles. Principle: only test patches that have already broken (paying down debt), not speculative coverage. Each new test discriminates: temporarily reverting the patch produces failures, restoring restores green. Total +9 cases, 3 new files, single commit.

### Changed
- **`tests/getagentsdir-plugin-layout.test.cjs`** (3 cases): regression for `#PLUGIN-AGENTS-DIR` in `bin/lib/core.cjs::getAgentsDir`. Covers env override priority, plugin-flat-layout `agents/` detection via `CLAUDE_PLUGIN_ROOT`, and upstream-traversal fallback when the plugin marker is absent. Without this test, a sync that wipes the patch silently produces `agents_installed: false` warnings on every new project.
- **`tests/model-catalog-resolver-flat-layout.test.cjs`** (3 cases): regression for `#PLUGIN-MODEL-CATALOG-PATH` in `bin/lib/model-catalog.cjs`. Verifies the prepended flat-layout candidate (`bin/lib/__dirname` to `sdk/shared/model-catalog.json` via the patched `..` traversal) resolves successfully, the catalog exposes Anthropic-compatible runtime tiers, and the resolver tolerates a bogus `GSD_MODEL_CATALOG` env override.
- **`tests/phase-deps-on-case-insensitive-cjs.test.cjs`** (3 cases): regression for `#PLUGIN-DEPS-ON-CASE-INSENSITIVE` in `bin/lib/phase.cjs`. The SDK TypeScript side has its own coverage at `sdk/src/query/phase.test.ts`, but the CJS parallel path that the runtime actually executes had no direct test until now. Drives `bin/gsd-tools.cjs phase-plan-index` against tempdir fixtures with lowercase, uppercase, and mixed-case `depends_on` declarations; asserts the wave layout puts dependents into the correct downstream wave. Sanity-verified by reverting the three `toLowerCase()` patch points and confirming 1/3 cases pass (uppercase-canonical only).

## [2.45.2] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Fixes a noisy-resume regression on cold-start after auto-compact. When PreCompact fired in an idle session (between milestones, before any active phase, or after a STATE.md parse failure), the resulting `HANDOFF.json` had `phase: null` and `task: null` (the schema-valid skeleton from `bin/lib/checkpoint.cjs`), but the SessionStart hook unconditionally emitted a `Phase: unknown, Plan: ?, Task: ?` resume nudge plus the "Do this immediately without waiting for user input" directive. Wasteful and confusing on every cold-start in idle projects.

Thanks to @dboeckenhoff (PR [#12](https://github.com/jnuyens/gsd-plugin/pull/12)) for the diagnosis and fix.

### Fixed
- **`bin/gsd-tools.cjs` session-start hook**: skips the resume system message when the `HANDOFF.json` shape is trivial (`phase === null && task === null`). Legacy or missing-field shapes (`undefined !== null` is true) still emit, so the guard is safe-by-default on unknown handoff shapes. Regression test added at `tests/session-start-skip-trivial-handoff.test.cjs` covers 6 cases (the new null-null silence path, both populated-fields paths, the legacy/missing-field path, and the no-handoff-at-all path).

## [2.45.1] - 2026-05-29  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Tracks Anthropic's 2026-05-28 release of `claude-opus-4-8`. Drop-in ID bump across the four Anthropic-compatible runtimes (`claude`, `opencode`, `copilot`, `hermes`); pricing parity with 4.7. Effort controls (`high`/`xhigh`/`max`) and Fast Mode integration are a separate, larger piece of work (tracked upstream as open-gsd/get-shit-done-redux#443) and are NOT included here.

### Changed
- **`sdk/shared/model-catalog.json`**: `runtimeTierDefaults.{claude,opencode,copilot,hermes}.opus.model` now `claude-opus-4-8` (or `anthropic/claude-opus-4-8` for the `anthropic/`-prefixed runtimes). Sonnet and Haiku unchanged.
- **`workflows/settings-advanced.md`**: tier table updated for the same four runtimes.
- **`workflows/execute-phase.md`**: example model reference updated.
- **`README.md`**: "Added features beyond upstream" table notes the bump.

### Not changed
- Test fixtures hardcoded to historical IDs (`sdk/src/*.test.ts`, `sdk/src/runtime-gate.ts`, `sdk/src/types.ts`) are intentional and left as-is.
- Non-Anthropic runtime defaults (`codex`, `gemini`, `qwen`) track their own vendor cadences.
- Effort-control / fast-mode schema. See open-gsd/get-shit-done-redux#443.

## [2.45.0] - 2026-05-27  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Fixes [#9](https://github.com/jnuyens/gsd-plugin/issues/9) reported by @jasonburks23: SDK state handlers (`state.advance-plan`, `state.record-session`, `state.planned-phase`) were overwriting executor-authored STATE.md content with template defaults. Data-loss-shape bug: rich `last_activity`, narrative `Status`, contextual `Stopped at`, and executor-set `Resume file` pointers all got clobbered when the post-execution handlers ran.

Minor version bump because the state-handler contract changed (the handlers now preserve executor-authored content under a defined ownership table, not just blindly overwrite).

### Fixed
- **`sdk/src/query/state-mutation.ts` `stateAdvancePlan`**: stopped unconditionally overwriting `Status` and `Last Activity` with `'Ready to execute'` / `today`. Now uses `stateReplaceFieldIfTemplate` which preserves the existing value if it's not a known template default. Structural fields (`Plan: N of M`, frontmatter progress) still owned by the handler unconditionally.
- **`sdk/src/query/state-mutation.ts` `stateRecordSession`**: removed the `?? 'None'` default for `--resume-file`. When the caller does NOT pass `--resume-file`, the existing Resume File value is preserved (no more clobber to literal `'None'`). When the caller DOES pass `--resume-file`, behavior is unchanged (caller authority wins). Same treatment for `--stopped-at`.
- **`sdk/src/query/state-mutation.ts` `statePlannedPhase`**: same preservation treatment for `Status`, `Last Activity`, and `Last Activity Description`. `Total Plans in Phase` remains handler-owned.
- **`sdk/src/query/state-mutation.ts` `updateCurrentPositionFields` helper**: applies the same preservation to the body-text `## Current Position` section's `Status` and `Last activity` lines. `Plan: N of M` summary line still handler-owned.

### Added
- **`sdk/src/query/state-document.ts` `KNOWN_TEMPLATE_DEFAULTS` set**: the values the handlers historically write (`'Ready to execute'`, the em-dash and ASCII-hyphen variants of `'Phase complete - ready for verification'`, `'unknown'`, `'None'`, `'TBD'`, empty string). Plus bare ISO dates and ISO timestamps with no descriptive suffix.
- **`sdk/src/query/state-document.ts` `isStateTemplateDefault(value)` predicate**: checks a string against the set.
- **`sdk/src/query/state-document.ts` `stateReplaceFieldIfTemplate()` and `stateReplaceFieldIfTemplateWithFallback()` helpers**: the new safe-replace primitives. Return a `{ content, outcome }` object so callers know whether the field was replaced, preserved, or not found. Existing `stateReplaceField` / `stateReplaceFieldWithFallback` retained for handlers that legitimately own a field unconditionally.
- **Regression tests** in `sdk/src/query/state-mutation.test.ts` (7 new cases, 93 total now, up from 86):
  - `stateAdvancePlan` preserves executor-authored Status with rich context
  - `stateAdvancePlan` overwrites template-default Status (`'Ready to execute'`)
  - `stateAdvancePlan` preserves Last Activity with descriptive suffix
  - `stateAdvancePlan` overwrites bare-date Last Activity (template shape)
  - `stateRecordSession` preserves Resume File when `--resume-file` not passed
  - `stateRecordSession` overwrites Resume File when `--resume-file` IS passed (caller authority)
  - `stateRecordSession` preserves Resume File when other args passed but not `--resume-file`

### Field-ownership contract (the new behavior)

| Field | Handler-owned (always overwrite) | Executor-owned (preserve unless template) |
|---|---|---|
| Frontmatter `percent`, `progress.*`, `last_updated` ISO | ✅ | |
| Body progress bar `[██░░] 50%` | ✅ | |
| Body "Plan: N of M" summary line | ✅ | |
| Body "Last session" timestamp | ✅ | |
| `Status` field | only when matching `KNOWN_TEMPLATE_DEFAULTS` | otherwise (preserved) |
| `Last Activity` / `last_activity` field | only when matching `KNOWN_TEMPLATE_DEFAULTS` or bare-date | otherwise (preserved) |
| `Last Activity Description` | only when matching `KNOWN_TEMPLATE_DEFAULTS` | otherwise (preserved) |
| `stopped_at` frontmatter / body `Stopped at` | only when caller passes `--stopped-at` | otherwise (preserved) |
| `Resume File` / `Resume file` | only when caller passes `--resume-file` | otherwise (preserved) |
| Narrative Current Position lines beyond Status/Last activity/Plan | never | always preserved |

### Migration / behavior change notes

If your project's STATE.md previously had `Status: Ready to execute` (template default) and you ran a workflow that calls `state.advance-plan`, the behavior is the same as before: the field gets updated. The change is ONLY visible when the existing value is non-template content (i.e., the executor wrote something rich there).

If a downstream workflow was secretly relying on the `?? 'None'` default to clear a stale Resume File pointer, that's now a no-op when `--resume-file` is omitted. To explicitly clear: pass `--resume-file None` (literal value). To set a new pointer: pass `--resume-file <new-path>`.

### Acknowledgments
Thanks @jasonburks23 for the detailed report with the full diff showing what each handler clobbered, the three workarounds you'd already considered, and the suggested fix direction (Option 2: field ownership). Made this a "build the agreed contract" task instead of an "investigate the bug" task.

### Upstream
- Same handlers exist verbatim in `open-gsd/get-shit-done-redux/sdk/src/query/state-mutation.ts`. Will file as a fix-track bug issue with the same proposed diff + new helper functions + test cases. Sibling-track to [#138](https://github.com/open-gsd/get-shit-done-redux/issues/138), [#160](https://github.com/open-gsd/get-shit-done-redux/issues/160), [#163](https://github.com/open-gsd/get-shit-done-redux/issues/163), [#222](https://github.com/open-gsd/get-shit-done-redux/issues/222).

## [2.44.6] - 2026-05-27  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Fixes [#8](https://github.com/jnuyens/gsd-plugin/issues/8): `/gsd:update` was 404ing because workflows referenced the unscoped `get-shit-done-redux` npm package name instead of the actual scoped `@opengsd/get-shit-done-redux`. Reported by @chendrizzy with a complete patch attached. Thank you.

### Background

The v2.43.6 upstream switch renamed `get-shit-done-cc` to `get-shit-done-redux` across docs, but the npm package actually lives at the scoped name `@opengsd/get-shit-done-redux`. The bundled `bin/check-latest-version.cjs` correctly encoded the scoped name (per a comment explaining it was made a constant *specifically* to prevent LLM-driven misuse of wrong-shaped names), but the workflow-side install commands drifted. Result: `/gsd:update` would reach the install step and 404 on the npm registry.

### Fixed
- **`workflows/update.md`**: four call sites at L329 (manual-install hint), L530 (LOCAL install), L535 (GLOBAL install), L540 (UNKNOWN-fallback install). All now use `@opengsd/get-shit-done-redux@latest`. Patch matches the upstream-tree form exactly.
- **`workflows/new-project.md` L89**: `npx @opengsd/get-shit-done-redux@latest --global` in the agents-not-installed remediation hint.
- **`workflows/new-milestone.md` L238**: same hint, scoped.
- **`workflows/help.md` L21, L579**: install-method docs + the comparison line.
- **`workflows/quick.md` L132**: install-fallback hint when `gsd-sdk` is missing.
- **`README.md`**: Pre-install uninstall list (added the scoped name as a new line), "For users of upstream GSD" reference, comparison table.

### Notes
- The unscoped form `npm uninstall -g get-shit-done-redux` is retained in the Pre-install uninstall list as a clean-up sweep for users who tried installing the unscoped name during the v2.43.6 to v2.44.5 window (it 404s, so nothing was installed, but the uninstall is harmless).
- The bin name `get-shit-done-redux` (without scope prefix) is unchanged: the scoped package registers its CLI entry under that bare name. So `npx -y --package=@opengsd/get-shit-done-redux@latest -- get-shit-done-redux --global` is the correct invocation form.

### Acknowledgments
Thanks @chendrizzy for the issue report with a turnkey patch.

### Upstream
- Upstream `open-gsd/get-shit-done-redux` already has the correct scoped form at all call sites. This is a downstream-only drift fix; no upstream issue needed.

## [2.44.5] - 2026-05-25  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Auth-recipe memory: GSD now auto-detects when you authenticate to external systems and lets you save the recipe for future sessions and future projects. User report: "can you add auto-remembering how to connect to other systems or how to gain access to certain accounts?"

Three components shipped together (the user explicitly picked the "Full" scope from a four-option menu rather than incremental phases):

### Added
- **`hooks/gsd-auth-detector.js`** PostToolUse hook on Bash invocations. Pattern-matches against 18 auth-shaped command shapes (`gh auth login`, `aws configure`, `gcloud auth login`, `vault login`, `ssh-keygen`, `git config user.signingkey`, env-var assignments like `export *_TOKEN=*`, platform CLIs like `heroku login` / `fly login` / `netlify login` / `vercel login` / `supabase login` / `firebase login` / `railway login`, etc.). On match: writes a sanitized JSON line to `.planning/.pending-auth-captures.jsonl` (the inbox). Hooks cannot use AskUserQuestion, so the inbox pattern lets the user review at their convenience instead of being interrupted inline.
- **Secret redaction in the detector**. Before any inbox write, the command line is run through redaction rules: `--token=X` / `--password=X` / `--api-key=X` style flags get the value replaced with `[REDACTED]`; env-var assignments to credential-named vars get the value replaced; long base64-ish tokens (40+ chars) get masked; AWS access keys (`AKIA*`, `ASIA*`) get masked; GitHub PATs (`ghp_*`, `gho_*`, etc.) get masked. The inbox stores the SHAPE of the command, never the secret.
- **`skills/remember-access/SKILL.md`** + **`workflows/remember-access.md`**: new `/gsd:remember-access` skill with two modes. Manual capture (`/gsd:remember-access <system>`) walks the user through documenting auth method, setup commands, credential locations, verification command, and freeform notes. Inbox review (`/gsd:remember-access --review`) surfaces each pending detection and lets the user confirm-and-save or discard per entry. Confirmed recipes go to `.planning/AUTH-RECIPES.md` (per-project) and optionally `~/.claude/auth-recipes/<system>.md` (cross-project, survives across new projects).
- **PostToolUse hook registration** in `hooks/hooks.json` for the auth detector. Follows the same plugin-version-fallback Node inline resolver pattern as the other hooks.

### Changed
- **`README.md` `## Added features beyond upstream` table**: two new rows. `/gsd:remember-access` (v2.44.5) and `/gsd:new-ddd` updated to reference `docs/SPEC.md` instead of legacy `DOCS.md`. Also added the v2.44.4 auto-approve row that was missed in the previous release.

### Privacy notes

The hook never stores secret values. The redaction rules are conservative (over-redact rather than miss). If a command shape gets redacted that you wanted to capture, you can re-enter the raw command during the `/gsd:remember-access --review` flow — the auto-detected inbox entry is a starting point, not the final recipe.

The user-global file at `~/.claude/auth-recipes/<system>.md` is NOT committed to git. It lives outside the project repo so credential-adjacent metadata does not leak through public repos.

### Held for future releases
- Workflow integration: workflows that hit auth-likely operations (`gh api`, `aws s3`, etc.) could surface the relevant recipe before the operation fails on missing credentials. Not in v2.44.5; deferred until usage patterns are clearer.
- Recipe-driven auto-execute: GSD could replay a recipe automatically (with user confirmation) when fresh credentials are needed. High value, higher risk of doing the wrong thing; held.
- More auth patterns: the initial 18 patterns cover the common cases. Add more as users report missed detections.

### Upstream
- Plugin-native concept. Will file as upstream enhancement once the pattern stabilizes through real-project use.

## [2.44.4] - 2026-05-25  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Removes two AFK-blocking approval prompts on non-critical artifact drafts. When the user invokes `/gsd:new-project` or `/gsd:new-ddd` and walks away, the workflow no longer waits indefinitely on a yes-answer for the roadmap or SPEC.md draft. Auto-decisions are logged to a new `.planning/AUTO-DECISIONS.md` file the user can spot-check.

### Background

User report: "if then gsd-plugin comes back to ask for a relatively stupid 'ok to proceed', the end user needs to wait before the system continues, losing valuable total project time." The fix is to skip the prompt for non-critical artifacts (ROADMAP draft, SPEC.md draft) where the user retains full ability to intervene after the fact by editing the artifact or re-invoking the workflow.

Investigated implementing a 5-minute interactive keyboard timeout but Claude Code's Bash tool does not expose stdin to spawned commands, so the obvious `read -t 300` pattern is not feasible. Auto-proceed with prominent logging is the closest workable shape and addresses the actual AFK pain.

### Added
- **`workflow.auto_approve_non_critical` config field** (default `true`). When `true`, approval prompts classified as non-critical are skipped and auto-approved. Set to `false` to restore the old prompt-everything behavior.
- **`.planning/AUTO-DECISIONS.md` file** auto-created on first auto-decision. Markdown table with `| Timestamp | Workflow | Decision | Artifact |` rows. User reviews periodically to spot-check; can revert any artifact and re-run the workflow if disagreement found.

### Changed
- **`workflows/new-project.md` ROADMAP approval gate**: new "Auto-approve gate (non-critical artifact)" subsection added before the existing AskUserQuestion logic. When config is `true` (default), the workflow skips the prompt, logs the auto-decision to `.planning/AUTO-DECISIONS.md`, and continues to commit. When config is `false`, falls through to the original interactive Approve/Adjust/Review prompt.
- **`workflows/new-ddd.md` SPEC.md approval gate**: same shape applied to the DDD spec approval. Default auto-approves; config opt-out restores interactive Approve/Revise/Edit-manually prompt.

### What's classified as non-critical (and why)

Non-critical = the artifact lives on disk after the decision, no destructive action is taken at the gate, and the user can intervene after the fact by editing the artifact or re-invoking the workflow.

- ROADMAP draft: meets all three criteria. Lives at `.planning/ROADMAP.md`; commit is non-destructive; user can edit and re-run `/gsd:plan-phase 1`.
- SPEC.md draft: meets all three. Lives at `docs/SPEC.md`; commit is non-destructive; user can edit before phase execution begins.

### What's still critical (and stays prompting)

- **Verification gaps** (`/gsd:verify-work`): the human-judgment cases where the user's input genuinely matters. Auto-anything here risks accepting bad output.
- **Architectural deviations** (executor agent Rule 4): structural changes requiring user decision. The executor's existing classification (Rules 1-3 auto-fix, Rule 4 always prompt) already handles this layer correctly; no changes needed.
- **Package install failures** (executor Rule 3 exclusion): possible slopsquatted or hallucinated package names. Always require human verification before installing a substitute.
- **`--auto` is not the same as this config**: `--auto` enables a fully automatic flow assuming an idea document is provided. The new config skips only the artifact-approval prompts, not other interactive gates.

### Held for a future release
- **Executor deviation classification with logging**: the executor agent's Rules 1-3 already auto-proceed (no user permission needed), but the auto-decisions go to SUMMARY.md rather than the new central AUTO-DECISIONS.md log. Cross-referencing both logs would give a single pane of glass; held for v2.44.x or v2.45.x.
- **REQUIREMENTS.md approval gate**: `/gsd:new-project` does not have a single explicit "approve REQUIREMENTS.md" prompt; the requirements get built up through several smaller AskUserQuestion prompts. Refactoring to a single approval gate (and applying the auto-approve treatment) is a larger change deferred until the value is clear from real-project use.
- **Other workflows with approval-shaped prompts**: `/gsd:new-milestone` ROADMAP approval, `/gsd:plan-milestone-gaps` plan approval, etc. Same pattern applies; will fold in when users report friction or in a sweep release.

### Upstream
- Plugin-native concept (the `.planning/AUTO-DECISIONS.md` log + `workflow.auto_approve_non_critical` config). Will file as an upstream enhancement proposing the model and per-workflow integration once the pattern has stabilized in real-project use.

## [2.44.3] - 2026-05-24  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Three changes from real-project use of `/gsd:new-ddd`: fixes a synthesizer bug that affects standard `/gsd:new-project` too, moves the DDD spec file to a user-facing path, and adds explicit role separation between PROJECT.md and SPEC.md so GSD-internal language does not leak into the user-facing spec.

### Fixed
- **`agents/gsd-research-synthesizer.md` Step 6 (Write SUMMARY.md)**: agent prompt strengthened with hard rules to prevent the "wrong assumption about restrictions" failure mode observed in real runs. The previous prompt said "ALWAYS use the Write tool" but the LLM sometimes hallucinated a restriction and returned SUMMARY.md content in the response instead of writing the file, leaving the orchestrator to write it manually. New prompt enumerates five hard rules: use the Write tool (it's in the frontmatter allowlist, no restrictions), do not return content in the response, do not ask permission to write, do not use heredoc, surface Write errors instead of silent fallback. Affects both `/gsd:new-project` and `/gsd:new-ddd`.

### Changed (DDD mode)
- **SPEC file path moved from `.planning/DOCS.md` to `docs/SPEC.md`** across `workflows/new-ddd.md`, `agents/gsd-roadmapper.md` `<ddd_mode>` block, `workflows/help.md`, `workflows/do.md`, `skills/new-ddd/SKILL.md`, and README features-table description. Reason: the file is user-facing documentation that ships with the project; `.planning/` is the GSD-internal directory and is conventionally hidden / sometimes gitignored. `docs/SPEC.md` puts the file at a discoverable, user-facing location that survives gitignore patterns and reads as project documentation rather than GSD planning state. Filename "SPEC.md" replaces "DOCS.md" everywhere since "spec" more accurately describes the file's role (canonical specification, not just documentation).
- **New "Role separation between PROJECT.md and `docs/SPEC.md`" subsection** in `workflows/new-ddd.md` Step 6. Explicit guidance table for the orchestrator drafting both files: PROJECT.md is GSD-internal (can talk about phases, plans, roadmap, agent constraints, REQ-IDs, internal decisions); SPEC.md is user-facing (must NOT mention GSD internals; reads as the project's own documentation). Two heuristics for the orchestrator to self-check. Closes a real failure mode observed in early DDD runs where SPEC.md drafts referenced phase numbers and planning artifacts.

### Strategic
- **DDD work stays in gsd-plugin main branch.** A temporary branch-isolation rule (created earlier on 2026-05-24 while the user considered making DDD a standalone sibling project) was rescinded same-day. The user may split DDD into its own project later "when it works decently, which is not yet the case." Until then, DDD evolves in master like any other plugin feature. The `ddd-spike` branch at https://github.com/jnuyens/gsd-plugin/tree/ddd-spike is retired (no longer the destination for new DDD work) but kept on the remote as historical marker.

### Upstream
- Synthesizer fix exists upstream in `open-gsd/get-shit-done-redux` at `get-shit-done/agents/gsd-research-synthesizer.md` with the identical bug-shape (same agent, same Step 6 prompt). Will file as fix-track bug issue with the proposed diff.
- DDD path / role-separation changes extend the existing enhancement issue #212; will be added as a follow-up comment with the new diffs.

## [2.44.2] - 2026-05-24  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Adds `/gsd:new-ddd` to `/gsd:do` smart-router routing. Freeform text describing DDD-shape projects (CLI, library, SDK, API, plugin system) or explicit DDD-mode triggers ("DDD", "docs-driven", "docs-first", "API-first", "README-driven", "write the docs first") now route to `/gsd:new-ddd` instead of `/gsd:new-project`. Generic "start a new project" intent without DDD-shape signals stays on `/gsd:new-project`.

### Changed
- **`workflows/do.md`** routing table: two new rules added BEFORE the existing `/gsd:new-project` rule (since the table uses first-match precedence). The first rule catches explicit DDD-mode triggers. The second rule catches DDD-shape project descriptions that don't explicitly invoke a specific mode and routes to `/gsd:new-ddd` with the option to disambiguate via the new ambiguity-handling section.
- **`workflows/do.md`** project-required exception list updated to include `/gsd:new-ddd` alongside `/gsd:new-project` (neither requires an existing `.planning/` directory).
- **`workflows/do.md`** new "Common ambiguity: `/gsd:new-project` vs. `/gsd:new-ddd`" section documents the prompt template for the dispatcher to ask when shape-ambiguous inputs land. Default fallback is `/gsd:new-project` (older, more general mode) when the user does not pick.

### Upstream
- DDD mode is plugin-native (see #212 enhancement proposal); the `/gsd:do` routing extension follows naturally. No upstream change needed until DDD itself lands upstream.

## [2.44.1] - 2026-05-24  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Docs catch-up for v2.44.0. The `Added features beyond upstream` table in README.md did not list the new Documentation-Driven Development mode shipped in v2.44.0; this release adds the entry. Patch-level bump so existing users get prompted to update via `/plugin marketplace update` and see the corrected feature listing without a fresh install.

### Changed
- **`README.md` `## Added features beyond upstream` table**: new top row documenting `/gsd:new-ddd`. Cross-references the v2.44.0 release for the full description and the held-back items.

## [2.44.0] - 2026-05-24  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

**New mode: Documentation-Driven Development (DDD).** Adds `/gsd:new-ddd` as a sibling to `/gsd:new-project`. DDD mode is for projects where the user-facing surface is the deliverable (CLIs, libraries, SDKs, APIs, plugin systems): the user validates a `DOCS.md` (user-facing documentation as the spec) before any phase work begins, and phases are derived from DOCS.md sections rather than from REQ-ID clusters.

This is a minimal sketch (intentionally not the full implementation). Per-phase docs-sync automation, docs-aware verification, and DOCS.md drift detection in /gsd:next are held for v2.45.x and later, pending real-project usage to inform the design. The minimal sketch encodes DDD in the project-initialization sequence and the roadmapper's source-of-truth choice, which is enough to use the mode end-to-end with manual doc updates during execution.

### Added
- **`skills/new-ddd/SKILL.md`**: new top-level skill `/gsd:new-ddd`. Thin entry point that delegates to `workflows/new-ddd.md`. Inherits the `--auto` flag from `/gsd:new-project`. Includes guidance on when to use DDD vs. standard new-project.
- **`workflows/new-ddd.md`**: full DDD initialization workflow. Reuses shared steps from `workflows/new-project.md` (setup, questioning, brownfield mapping, config capture, research) and overrides the requirements-gathering step with DOCS.md drafting + user validation. Generates a thin `REQUIREMENTS.md` (one `DOC-NN` per DOCS.md H2 section) for traceability compatibility with existing downstream workflows.
- **`agents/gsd-roadmapper.md` `<ddd_mode>` block**: documents the inputs the roadmapper reads in DDD mode, the phase-derivation heuristic (cluster DOCS.md H2 sections), the success-criteria shape (anchored at DOCS.md sections), and the coverage-validation model (every H2 maps to exactly one phase). Adds a per-phase `**DDD spec anchor**:` line to ROADMAP.md output.

### Changed
- **`agents/gsd-roadmapper.md` spawned-by list**: now includes `/gsd:new-ddd`, `/gsd:new-milestone`, and `/gsd:plan-milestone-gaps` (the latter two were always callers but were not documented in the agent header).
- **`workflows/help.md`**: documents `/gsd:new-ddd` in the Discovery & Specification section.

### Held for future releases (v2.45.x and beyond)
- Per-phase `/gsd:docs-sync` workflow that detects implementation-vs-DOCS.md drift during execution and updates DOCS.md sections.
- Docs-aware verification (a `gsd-docs-checker` agent or extension of `gsd-verifier`) that confirms implementation matches the corresponding DOCS.md section.
- DOCS.md drift detection in `/gsd:next` that warns when DOCS.md was edited since last verification.
- Auto-decomposition of DOCS.md into fine-grained REQ-IDs (currently one per H2 section; richer mapping would track per-command / per-endpoint / per-extension-point items).
- Dedicated `gsd-ddd-docs-writer` subagent if inline orchestrator drafting becomes context-pressure problematic on large projects.

### Upstream
- DDD mode is plugin-native; the redux upstream does not have this concept. Will file as an enhancement issue proposing the model and the minimal-sketch shape, with the option to upstream the full implementation later if it proves valuable in real-project use. Same Gate 0 workaround applies (external fork-PRs blocked; diff ships via issue comment).

### Why a minor version bump (2.43.12 -> 2.44.0)
DDD mode adds a meaningful new top-level command and a new mental model for project initialization. Patch-level bumps have been reserved for fixes and small workflow tweaks; introducing a new mode warrants a minor bump to signal the surface change.

## [2.43.12] - 2026-05-23  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Tightens roadmap granularity defaults in `gsd-roadmapper` to reduce thin-phase / over-fragmentation. The user-side observation that drove this change: roadmaps tended to come back with ~15-20% too many phases, often manifesting as "GSD maintenance" phases (single-requirement, internal-quality goal like "improve performance" or "add tests for X", success criteria that read as tasks not user-observable outcomes) that would have been better folded into the most-related neighbor.

The prior Standard 5-8 default was the main driver: it gave the LLM permission to overshoot by padding for "completeness" even when the work didn't justify a separate phase. Tightening Standard to 4-6 forces consolidation as the baseline; the explicit Fine 6-10 bucket remains available for projects that genuinely need it.

### Changed
- **`agents/gsd-roadmapper.md` Granularity Calibration table**: Coarse moves from 3-5 to 2-4, Standard from 5-8 to 4-6, Fine from 8-12 to 6-10. Added an inline guidance paragraph below the table naming the thin-phase failure pattern (single requirement, internal-quality goal phrasing, task-shaped success criteria) and instructing the agent to prefer folding into a neighbor over creating a standalone phase in those cases.

### Affected entry points
- `/gsd:new-project` (initial roadmap generation)
- `/gsd:new-milestone` (next-milestone roadmap)
- `/gsd:plan-milestone-gaps` (post-audit fix phases)

All three spawn `gsd-roadmapper`, so the granularity shift applies uniformly.

### Why default-shift not consolidation-pass
A consolidation pass (re-reading the draft and self-merging thin phases) is a stronger intervention but adds prompt complexity and re-read cost. The granularity tweak is a lighter-touch baseline change; if the pattern persists, a consolidation pass remains the natural next iteration. Tracked as a follow-up if v2.43.12's behavior change is insufficient.

### Upstream
- Same `gsd-roadmapper` agent exists upstream in `open-gsd/get-shit-done-redux` at `get-shit-done/agents/gsd-roadmapper.md` with identical granularity table. Will file as enhancement issue (this is a behavior tuning, not a bug); same Gate 0 workaround applies (fork-PRs blocked; diff ships via issue comment).

## [2.43.11] - 2026-05-23  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Extends the v2.43.10 Route 0 resume-incomplete-phase invariant from `/gsd:next` to `/gsd:progress` (default mode). The two commands are sibling entry points; `/gsd:next` was patched in v2.43.10, but the default `/gsd:progress` report-and-route flow doesn't go through next.md and so still inherited the same bug-shape: routing based on `current_phase` from STATE.md without first verifying that all earlier phases have complete execution.

Audit performed against all workflows that route on phase state. Surfaced one additional vulnerable workflow (progress.md). Confirmed five other workflows are NOT vulnerable because they already scan all phases via `gsd-sdk query roadmap.analyze` or explicit `find PLAN without SUMMARY` loops: `autonomous.md` iterate (uses disk_status filter), `complete-milestone.md` (disk_status check), `resume-project.md` (explicit incomplete-plan loop), `discuss-phase-assumptions.md` auto_advance (within-phase only), `execute-phase.md` (requires explicit phase argument).

### Fixed
- **`workflows/progress.md` `route` step**: new "Step 0: Resume-incomplete-phase invariant" added before the existing Step 1. Scans all phases via the `$ROADMAP` JSON already loaded in `analyze_roadmap`, finds the lowest-numbered phase where `plans.length > summaries.length`, routes to `/gsd:execute-phase <that phase>` if found. The progress report from the `report` step still displays first, so the user sees full project status before the routing decision. Skip with `--no-resume` (falls through to existing current-phase counting) or `--force` (bypasses all gates).

### Changed
- **`workflows/help.md` `/gsd:progress` description**: documents the new mid-execution session safety behavior, including the `--no-resume` opt-out.

### Upstream
- Same Route 0 fix applies. Will extend issue #160 (the existing /gsd:next fix issue) with the progress.md diff. Both files have the same bug-shape and the fix shape is identical, so bundling reduces maintainer review surface.

## [2.43.10] - 2026-05-23  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Fix for a session-resume bug in `/gsd:next` (and `/gsd:progress --next`). When a session died mid-execution (hang, token exhaustion, API connection disruption) and STATE.md's `current_phase` got advanced past the phase that still had unfinished work, `/gsd:next` would route to a forward action and silently skip the partially-executed phase's incomplete plans. The prior-phase scan in `safety_gates` detected the situation but offered Stop/Defer/Force without a "Resume" option, so the default user response either stopped the workflow (Stop) or filed the unfinished plans to a `999.x` backlog and advanced anyway (Defer).

The fix is a new Route 0 invariant: before any other routing decision, scan all phases for incomplete execution and route to `/gsd:execute-phase <lowest-numbered incomplete phase>` if found. Complete-before-advance is now a hard invariant of the routing layer.

### Fixed
- **`workflows/next.md`**: new `resume_incomplete_phase` step between `safety_gates` and `spike_sketch_notice`. Scans all phases in ROADMAP order via `gsd-sdk query roadmap.analyze` + `gsd-sdk query find-phase <N>`; the first phase with `plans.length > summaries.length` is the resume target. Routes silently to `/gsd:execute-phase <N>` with a one-line notice naming the phase. Skip the check with `--no-resume` (falls through to the existing prior-phase prompt for explicit defer) or `--force` (skips all gates including this one).

### Changed
- **`workflows/help.md` `/gsd:progress --next` description**: documents the new auto-resume behavior, the `--no-resume` opt-out, and the existing `--force` bypass.

### Upstream
- Same routing logic exists upstream in `open-gsd/get-shit-done-redux` at `get-shit-done/workflows/next.md`. Will file as a fix-track bug issue (this is a real correctness bug, not just a UX preference: data loss surface via the silent-defer path) and post the proposed diff. Same Gate 0 workaround applies (fork-PRs blocked; diff ships via issue comment).

## [2.43.9] - 2026-05-23  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Extension of the v2.43.8 auto-use-existing pattern to four additional artifact-existence prompts. Same logic applies: when an artifact already exists and the workflow's natural next step is "use it," prompting for confirmation is friction. The explicit-flag escape hatches (`--refresh` to regenerate, `--view` to print, `--update` for partial refresh on map-codebase) cover every deviation path. Default behavior is now auto-proceed with a one-line notice.

### Changed
- **`workflows/ui-phase.md` step 4 (UI-SPEC.md existing-artifact handling)**: when `UI-SPEC.md` exists and neither `--refresh` nor `--view` is set, auto-proceeds to step 7 (checker) on the existing spec instead of prompting Update/View/Skip. Replaces the AskUserQuestion with a one-line notice. `--refresh` re-spawns the researcher (was "Update" in the prompt); `--view` prints to stdout and exits. The previous "Skip" path matches the new default behavior.
- **`workflows/ai-integration-phase.md` step 4 (AI-SPEC.md existing-artifact handling)**: same pattern. Auto-exit with notice when `AI-SPEC.md` exists; `--refresh` re-runs framework-selector and the downstream pipeline; `--view` prints to stdout. Replaces the three-way Update/View/Skip prompt.
- **`workflows/ui-review.md` step 1 (UI-REVIEW.md existing-artifact handling)**: auto-exit with notice when `UI-REVIEW.md` exists; `--refresh` runs a fresh audit; `--view` prints to stdout. Replaces the two-way Re-audit/View prompt.
- **`workflows/eval-review.md` step 1 (EVAL-REVIEW.md existing-artifact handling)**: same as ui-review pattern.
- **`workflows/map-codebase.md` `check_existing` step (codebase/ existing-artifact handling)**: auto-exit with notice when `.planning/codebase/` exists; `--refresh` deletes and remaps; `--update [<docs>]` partial-refreshes (with or without a comma-separated doc list). Replaces the three-way Refresh/Update/Skip prompt.
- **`workflows/help.md`**: command signatures and per-command descriptions updated to document the new `--refresh`, `--view`, and `--update` flags.

### Upstream
- All five prompts exist upstream in `open-gsd/get-shit-done-redux`. Will extend the enhancement issue #159 (filed for the analogous RESEARCH.md fix in v2.43.8) with the four additional prompts, or file a sibling issue if maintainer prefers narrower scope per issue. Same Gate 0 workaround pattern applies (fork-PRs blocked; diff posted as issue comment).

## [2.43.8] - 2026-05-23  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

UX refinement in research-only mode. `/gsd:plan-phase --research-phase N` used to prompt with a three-way Update/View/Skip menu when `RESEARCH.md` already existed for the target phase. The friction outweighed the value in practice: callers reaching for `--research-phase` either want to refresh research (covered by `--research`) or print it (covered by `--view`); the third option ("Skip") was the prompt's reason for existing, but it duplicated what auto-proceed-with-existing would do anyway. The standard `/gsd:plan-phase N` flow at §5.1 already auto-uses existing research without prompting; research-only mode now matches that behavior.

### Changed
- **`workflows/plan-phase.md` §5.0 (research-only existing-artifact handling)**: when `RESEARCH.md` already exists and neither `--research` nor `--view` is set, emit a one-line notice naming the file and exit cleanly. No more Update/View/Skip prompt. The explicit-flag escape hatches (`--research` for force-refresh, `--view` for print) still work and are now the only paths that deviate from "use existing." Help text in `workflows/help.md` updated to match.

### Upstream
- Same prompt exists upstream in `open-gsd/get-shit-done-redux` at `get-shit-done/workflows/plan-phase.md` §5.0. Filed enhancement issue and proposed the diff via issue comment (fork-PRs blocked on the redux per [[reference_upstream_gsd_contribution.md]] Gate 0).

## [2.43.7] - 2026-05-23  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Workflow robustness fix and branding polish. Two workflows had `config-get workflow.nyquist_validation` calls that didn't supply a `--default` value: `workflows/validate-phase.md` was fully unguarded (would emit `Error: Key not found` to stderr and leave the variable empty when the key is unset), and `workflows/audit-milestone.md` redirected stderr but had no fallback (silent empty variable). The downstream "is the variable equal to false" checks behaved correctly by accident (empty != "false" treats absent-key as enabled, matching the documented default), but the stderr noise was real and the empty-variable trail through audit-milestone.md is the kind of silent-failure mode that breaks once a future patch adds a meaningful `--raw` consumer.

### Fixed
- **`workflows/validate-phase.md:28`**: `NYQUIST_CFG=$(gsd-sdk query config-get workflow.nyquist_validation --raw --default true)` (was missing `--default`, also missing `2>/dev/null` and `|| echo`). Now uses `--default true` to match the documented default-when-absent semantic and silence the stderr noise.
- **`workflows/audit-milestone.md:146`**: Same fix. `--raw --default true` replaces `--raw 2>/dev/null`. Removes the silent-empty trap.

### Changed
- **README header**: dropped redundant "GSD Plugin --" prefix from H1 (the new branding logo above the H1 already conveys "GSD plugin"). Title is now "Get Shit Done for Claude Code".

### Upstream
- Same bugs exist in `open-gsd/get-shit-done-redux` at `get-shit-done/workflows/validate-phase.md` and `get-shit-done/workflows/audit-milestone.md`. Filed bug issue and patch PR following the redux contribution-rules ceremony (typed bug_report.yml form, fix.md PR template, `Fixes #NNN` link). PR pending maintainer triage for `confirmed-bug` label.

## [2.43.6] - 2026-05-22  (based on upstream GSD 1.42.3, hosted at open-gsd/get-shit-done-redux)

Upstream pointer change. The original `gsd-build/get-shit-done` repo was locked on 2026-05-22 after the founder rug-pulled the associated `$GSD` Solana token and deleted his social accounts (see [intellectia.ai](https://intellectia.ai/news/crypto/gsd-token-allegedly-rugpulled-after-founder-exit) and [ourcryptotalk](https://ourcryptotalk.com/news/bags-hackathon-winner-gsd-cloud-rug-pull) for independent coverage). Within hours, GSD collaborator [trek-e](https://github.com/trek-e) (Tom Boucher) launched a bit-perfect community continuation at [open-gsd/get-shit-done-redux](https://github.com/open-gsd/get-shit-done-redux): same MIT-licensed code, all 394 branches and 229 tags mirrored, all 77 open issues and 17 open PRs imported with cross-references. The plugin treats `open-gsd/get-shit-done-redux` as upstream from this release forward.

No source code changed at the cutover. The redux is bit-perfect with the pre-rug tree; only URLs and npm package names move. The plugin still ships the same base-tree as v2.43.5 (upstream GSD 1.42.3) and the same `#PLUGIN-DEPS-ON-CASE-INSENSITIVE` patch. trek-e independently landed a more thorough version of that patch in redux as PR [#88](https://github.com/open-gsd/get-shit-done-redux/pull/88) (with collision-detection guard, canonical-casing assertions, and atomic SDK+CJS update); the plugin patch will retire naturally on the first redux-based sync.

### Changed
- **`README.md`**, top-of-file. Updated "Based on" line to point at the redux release tag, added a new "Upstream change (May 2026)" call-out documenting the rug-pull and migration with links to the two press articles and the redux's [migration announcement](https://github.com/open-gsd/get-shit-done-redux/discussions/109). Drift-resilience and "For users of upstream GSD" sections rewritten to reference the redux. Credits section updated to mention both the original (TACHES) and the new maintainer (trek-e + contributors).
- **`workflows/forensics.md`, `workflows/update.md`, `workflows/help.md`, `workflows/new-project.md`, `workflows/new-milestone.md`, `workflows/quick.md`**. User-facing references to `gsd-build/get-shit-done` and the `get-shit-done-cc` npm package retargeted to `open-gsd/get-shit-done-redux` and `get-shit-done-redux`. `/gsd:forensics` issue-filing path now targets the redux for bug reports. `/gsd:update` recipe references the new npm package.
- **Pre-install uninstall guidance.** Now lists both pre-rug (`get-shit-done-cc`, `@gsd-build/sdk`) and post-rug (`get-shit-done-redux`, `@gsd-redux/sdk`) global packages so users with either install can clear conflicts.

### Added
- **Short-form case-insensitive test** (`sdk/src/query/phase.test.ts`, 30 cases up from 29 in v2.43.5): a `05D` phase with `05D-02` declaring `depends_on: [01]` (bare short-form) referencing the uppercase-suffix plan `05D-01`. Exercises the `shortFormToId` lookup tier that the original v2.43.5 test (canonical-prefix form `05c-01`) did not cover. trek-e's upstream review on PR #3786 flagged this gap; the plugin now covers both.
- **`bin/lib/phase.cjs`** comment block explicitly documenting that the CJS path supports a subset of the SDK's lookup forms (full plan ID + canonical prefix only, no short-form). Closes a parity question raised in trek-e's upstream review.

### Deferred to first redux-based sync
- **`bin/maintenance/check-upstream-schema.cjs`** still references `gsd-build/get-shit-done` for the upstream tarball download. The redux's release tarball naming (`get-shit-done-redux-<version>/`) differs from gsd-build's (`get-shit-done-<version>/`). Since gsd-build's frozen v1.42.3 tarball is still downloadable and the plugin remains on v1.42.3, this script keeps working without changes until the first redux-based sync. Tracked in [[project_upstream_switch_2026_05]] memory.
- **`sdk/package.json` / `sdk/README.md`** still self-identify as `@gsd-build/sdk`. These are bundled build artifacts not exposed via npm to plugin users; they will rename on the first redux-based sync.

## [2.43.5] - 2026-05-21  (based on upstream GSD 1.42.3)

Robustness fix in plan-id resolution. The `phase.plan-index` query now resolves `depends_on` references case-insensitively, so a plan with frontmatter `depends_on: [05c-01]` matches a sibling plan whose filename is `05C-01-PLAN.md` (and vice versa). Previously the lookup was strict-case via `Map.has()` on the raw plan ID, which silently dropped the edge, collapsed the dependent into wave 1, and surfaced a misleading "declared wave: N but depends_on DAG places it in wave 1" warning. Real-world repro: plans authored by the `gsd-planner` agent occasionally lowercase letter-suffix phases (e.g. `05c` while files are `05C`), and the dropped edge would only surface once execution ordering produced a downstream failure.

### Fixed
- **`sdk/src/query/phase.ts`** and **`bin/lib/phase.cjs`** (parallel CJS) plan-id lookup maps (`planMap`, `canonicalToId`, `shortFormToId`) now key on the lowercased plan ID, and `dep` is lowercased at lookup time. Resolved deps preserve the canonical-cased plan ID stored as the map value, so output wave assignments and warning messages still use the on-disk casing. The collision surface is negligible: the plan-id namespace is `NN`, `NN-NN`, or `NN-NN-slug` with an optional letter suffix on the phase segment, and a single phase directory cannot host two plans whose IDs differ only in case (POSIX filesystems treat them as distinct files, but the second file would still collide on canonical-prefix indexing).

### Added
- **Test coverage**, new `phase.test.ts` case (30 total, up from 29): a `05C` phase with an uppercase-suffix plan `05C-01-PLAN.md` and a sibling `05C-02-PLAN.md` whose `depends_on: [05c-01]` uses lowercase canonical-prefix form. Asserts wave 1 contains `05C-01`, wave 2 contains `05C-02`, and `warnings` is empty (no unresolved-reference warning, no wave-mismatch warning).

### Plugin patches added
- **`sdk/src/query/phase.ts` + `bin/lib/phase.cjs`** (`#PLUGIN-DEPS-ON-CASE-INSENSITIVE`) tracked in the plugin-patches inventory. Proposed to upstream `gsd-build/get-shit-done` in a separate PR (see commit message for link). If upstream accepts, the markers can be retired during a future sync cycle.

## [2.43.4] - 2026-05-19  (based on upstream GSD 1.42.3)

Discoverability fix. Adds a SessionStart hook that nudges users with stale caches to run `/plugin marketplace update`. Triggered by the fourth re-report of the v2.40.2-fixed MCP framing bug from a user on v2.38.x ([#7](https://github.com/jnuyens/gsd-plugin/issues/7)): the bug has been gone for 12 days, but the marketplace does not auto-update by default and four reporters in a row didn't run the update recipe even though the README documents it.

### Added
- **`hooks/gsd-staleness-reminder.js`** (`SessionStart`) reads the plugin's `CHANGELOG.md`, parses the topmost `## [X.Y.Z] - YYYY-MM-DD` entry, computes the age in days, and if older than the staleness threshold (default 14 days, override via `GSD_STALENESS_DAYS` env var) emits a structured `additionalContext` advisory naming the installed version, age, threshold, and the exact 3-command refresh recipe (`/plugin marketplace update`, `/plugin install gsd@gsd-plugin`, `/reload-plugins`). Silent when the cache is fresh, when `CHANGELOG.md` is unreadable, or when no valid release-date entry is found (defensive failure mode is silence, not noise).
- **Test coverage**, four new sub-cases in `tests/hooks-smoke.test.cjs` (20 total, up from 16): silent when fresh, warns when 30 days stale, silent when CHANGELOG missing, honors `GSD_STALENESS_DAYS=7` override at 10 days.

### Background
- Issues [#1](https://github.com/jnuyens/gsd-plugin/issues/1), [#2](https://github.com/jnuyens/gsd-plugin/issues/2), [#3](https://github.com/jnuyens/gsd-plugin/issues/3), and [#7](https://github.com/jnuyens/gsd-plugin/issues/7) all reported the same MCP framing bug. All four reporters were on v2.38.x; the fix has been on master since v2.40.2 (2026-05-07). The v2.38.x README's "Updating" section already documents the correct recipe, so docs are not the gap; the gap is friction between "user starts a session" and "user thinks to update". A SessionStart advisory closes that gap without requiring user opt-in.
- This is the third user-protection hook in the SessionStart chain after v2.43.1's `gsd-shadowing-sdk-detector.js` (shadowing global SDK in PATH) and the long-standing `gsd-session-state.sh` (project state reminder). The chain is now 4 entries: dispatcher, session-state, shadowing-detector, staleness-reminder.

### Recommended user response
When the advisory fires, run the 3-command refresh recipe. The advisory will then disappear until the next 14-day window. If a user wants the threshold tighter or looser, they can set `GSD_STALENESS_DAYS` in their environment.

## [2.43.3] - 2026-05-17  (based on upstream GSD 1.42.3)

Upstream hotfix sync from v1.42.2 to v1.42.3 (35 commits, primarily phase-removal logic hardening and a `plan-phase` closed-phase guard). All 4 in-tree plugin patches and the 3 SDK source patch markers survive automatically this cycle because upstream did not touch the patched files; only `bin/lib/core.cjs` required surgical re-apply of the `#PLUGIN-AGENTS-DIR` blocks. The bundled SDK was rebuilt because 8 other `sdk/src/` modules changed.

### Changed
- **Version bump**, plugin `2.43.2` to `2.43.3`.
- Refreshed wholesale from upstream: `agents/` (5 files), `bin/lib/` (8 files), `sdk/src/` (8 files including 1 new test), `workflows/` (4 files).
- Rebundled `sdk/dist/cli.js` via `tsc + esbuild`; bundle is 1.66 MB and carries 3 `CLAUDE_PLUGIN_ROOT` matches.

### Fixed (selected upstream highlights)
- **Phase removal logic hardening** (v1.42.3, [#3599](https://github.com/gsd-build/get-shit-done/pull/3599), [#3600](https://github.com/gsd-build/get-shit-done/pull/3600), [#3601](https://github.com/gsd-build/get-shit-done/pull/3601), [#3602](https://github.com/gsd-build/get-shit-done/pull/3602)) prefixed-phase headings now treated as section boundaries, peer-depth decimal phase preservation on integer phase removal, slugged plan-ref renumbering on phase removal, and project-code-prefixed phase dir counting in the milestone filter.
- **`plan-phase` gated on closed phases** (v1.42.3, [#3569](https://github.com/gsd-build/get-shit-done/pull/3569)) `init.plan-phase` surfaces `phase_status`; `/gsd:plan-phase` errors out on closed phases instead of silently re-planning.
- **W007 warning ignores archived phases** (v1.42.3, [#3560](https://github.com/gsd-build/get-shit-done/pull/3560)) repos using a milestone-archive layout no longer get false-positive "Phase N in ROADMAP but no directory" warnings for archived phases.
- **Codex install hardening** (v1.42.3, [#3610](https://github.com/gsd-build/get-shit-done/pull/3610)) fresh Codex installs no longer block when leftover bundled hooks are present in the project tree.
- **Installer migration env override** (v1.42.3) `GSD_INSTALLER_MIGRATION_DIR` honored when resolving the migrations directory.

### Added
- **Antigravity first-class runtime** (v1.42.3, [#3608](https://github.com/gsd-build/get-shit-done/pull/3608)) `update.md` models Antigravity (Google's IDE) as a first-class runtime alongside Claude Code, Cursor, Codex, and the existing runtime list.

### Plugin patches preserved verbatim
- **`bin/lib/core.cjs`** (`#PLUGIN-AGENTS-DIR`) upstream modified `core.cjs` this cycle; the 2x `[PLUGIN PATCH]` blocks (`resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset` helper exports plus the patched `getAgentsDir` body) were re-applied surgically after the wholesale copy.
- **`bin/lib/model-catalog.cjs`** (`#PLUGIN-MODEL-CATALOG-PATH`) upstream did NOT modify this file v1.42.2..v1.42.3; the flat-layout candidate-prepend patch survives automatically.
- **`bin/gsd-tools.cjs`** upstream did NOT modify this file v1.42.2..v1.42.3; 4 dispatch cases (`write-phase-memory`, `checkpoint`, `hook`, `migrate`) survive automatically.
- **`hooks/gsd-context-monitor.js`** (`#PLUGIN-HOOK-CONTEXT-MONITOR`) upstream `hooks/` entirely unchanged v1.42.2..v1.42.3; patch survives automatically.
- **`sdk/src/query/state-project-load.ts` + `sdk/src/query-gsd-tools-path.ts` + `sdk/src/sdk-package-compatibility.ts::legacyAssetProbes`** (SDK source patches) none of the 3 patched files appear in the upstream sdk/src/ diff this cycle; patches survive automatically. Bundle still carries 3 `CLAUDE_PLUGIN_ROOT` matches.

### Plugin-owned (untouched by sync)
- `bin/gsd-sdk` + `bin/gsd-sdk.cmd` (`#PLUGIN-WRAPPER-ENV-EXPORT`) byte-identical (sha256 verified pre/post sync).
- `hooks/gsd-shadowing-sdk-detector.js` (added in v2.43.1) byte-identical (sha256 verified pre/post sync).
- `commands/` remains absent (per plugin policy).

### Tests
- Regression trifecta passes against the synced tree: `tests/mcp-stdio-framing.test.cjs` (8 tools), `tests/workspace-json-integration.test.cjs` (22 checks), `tests/hooks-smoke.test.cjs` (16/16 including the v2.43.1 shadowing-sdk-detector cases).

See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.42.3>

## [2.43.2] - 2026-05-17  (based on upstream GSD 1.42.2)

Docs hotfix on v2.43.1. Replaces the misleading README claim that a pre-v2.42.0 global `gsd-sdk` install "keeps working" with explicit pre-install uninstall instructions. The shadowing global at `/opt/homebrew/bin/gsd-sdk` (or `/usr/local/bin/gsd-sdk`) does NOT honor `CLAUDE_PLUGIN_ROOT` and causes `agents_installed: false` in `/gsd:new-project` and similar workflows, so users with a legacy install must remove it before the plugin can resolve its bundled agents. v2.43.1's runtime SessionStart detector now has a matching README entry to send users to.

### Changed
- **README** Replaced "No prerequisites" wording that downplayed pre-v2.42.0 shadowing globals as "no breakage". Added a new "Pre-install: remove any pre-v2.42.0 global SDK install" subsection with the `which gsd-sdk` diagnostic, the two `npm uninstall -g` commands (`@gsd-build/sdk` and `get-shit-done-cc`), expected post-uninstall outputs, and a forward reference to the v2.43.1 SessionStart detector for users who skip the step.

## [2.43.1] - 2026-05-15  (based on upstream GSD 1.42.2)

Hotfix on v2.43.0. Adds a SessionStart hook that detects a shadowing `gsd-sdk` binary on `$PATH` (typically a leftover `npm install -g get-shit-done-cc` or `@gsd-build/sdk` from the pre-v2.42.0 prerequisite era) and emits a one-time advisory recommending the user uninstall it. The shadowing global takes PATH precedence over the plugin's bundled wrapper, does not honor `CLAUDE_PLUGIN_ROOT`, and causes spurious `agents_installed: false` reports in `/gsd:new-project` and similar workflows.

### Added
- **`hooks/gsd-shadowing-sdk-detector.js`** (`SessionStart`) cross-platform PATH walker. Resolves symlinks before comparing against the plugin's bundled wrapper at `${CLAUDE_PLUGIN_ROOT}/bin/gsd-sdk`. Silent when no shadowing is detected. Emits a structured `additionalContext` payload pointing at the offending binary and giving the exact `npm uninstall` recipe.
- **Test coverage**, three new sub-cases in `tests/hooks-smoke.test.cjs` (16 total, previously 13): silent when only the plugin wrapper is in PATH, silent when no `gsd-sdk` is in PATH, warns when a non-plugin `gsd-sdk` is first in PATH. Validates JSON envelope shape and the presence of the `npm uninstall` guidance.

### Background
- The plugin v2.42.0 bundled `sdk/dist/cli.js` so the standalone `get-shit-done-cc` / `@gsd-build/sdk` npm package became unnecessary. Pre-v2.42.0 users who installed it via `npm -g` are still affected on every session.
- The v2.42.5 `#PLUGIN-WRAPPER-ENV-EXPORT` patch exports `CLAUDE_PLUGIN_ROOT` and `GSD_AGENTS_DIR` from the plugin's wrapper, but only fires when the wrapper itself is invoked. With a shadowing global in `$PATH`, the wrapper is bypassed and the patch is silent. v2.43.1 closes the loop with first-line user-visible diagnosis.

### Recommended user action
If the SessionStart advisory fires, run `npm uninstall -g @gsd-build/sdk` (and `npm uninstall -g get-shit-done-cc` if also installed). `which gsd-sdk` should then resolve to a path under `.claude/plugins/cache/gsd-plugin/`.

## [2.43.0] - 2026-05-15  (based on upstream GSD 1.42.2)

Upstream patch sync, picks up GSD 1.42.0 + 1.42.1 + 1.42.2 (published 2026-05-15). The plugin skipped intermediate v1.42.0 (RC pattern) and v1.42.1 via the daily-sync cadence change; this single bump consolidates all three patch releases plus the post-merge work that landed at v1.42.2. SDK source patch surface evolved (upstream consolidated CLAUDE_PLUGIN_ROOT probes into `sdk-package-compatibility.ts::legacyAssetProbes`), surgically re-applied. Bundled SDK rebundled, 1.66 MB, contains 3 CLAUDE_PLUGIN_ROOT matches (one per patched module + the consolidated probe).

### Changed
- **Version bump**, plugin `2.42.6 to 2.43.0`.
- **`agents/`** refreshed wholesale (28 of 33 files updated, 5 new from upstream).
- **`bin/lib/*`** refreshed wholesale (61 upstream `.cjs` files plus a new `installer-migrations/` subdir with 3 baseline scripts).
- **`bin/gsd-tools.cjs`** refreshed; 4 plugin dispatch cases (`write-phase-memory`, `checkpoint`, `hook`, `migrate`) re-inserted before the `default:` block.
- **`hooks/gsd-context-monitor.js` + `hooks/gsd-workflow-guard.js`** refreshed.
- **`sdk/src/*`** refreshed wholesale (~70 TypeScript modules including new `sdk-package-compatibility.ts` seam).
- **`workflows/` + `templates/` + `references/`** refreshed from upstream `get-shit-done/{workflows,templates,references}/`.
- **`sdk/dist/cli.js`** rebundled via `npm run build` (`tsc + esbuild`); 1.66 MB single-file ESM bundle with `createRequire` shim.

### Added (selected upstream highlights)
- **STATE.md Document Module via generator** (v1.42.2, [#3531](https://github.com/gsd-build/get-shit-done/pull/3531)) Phase 1 of #3524, the CJS to SDK hard-seam ADR. Generated STATE.md surface enforces consistent shape across runtimes.
- **`init.phase-op` / `init.plan-phase` expose `expected_phase_dir`** (v1.42.1, [#3287](https://github.com/gsd-build/get-shit-done/pull/3287)) projects with `project_code` set no longer accumulate two-headed naming conventions (`01-foundation/` mixed with `XR-02.1-spike/`).
- **Statusline `context_position` config** (v1.42.x, [#2937](https://github.com/gsd-build/get-shit-done/pull/2937)) opt-in narrow-terminal layout for context utilization indicator.
- **`gsd-sdk query commit --respect-staged`** (v1.42.x, [#3522](https://github.com/gsd-build/get-shit-done/pull/3522)) opt-in flag so SDK-driven commits no longer silently overwrite staged files.

### Fixed (selected upstream highlights)
- **ROADMAP regex consolidation** (v1.42.2, [#3538](https://github.com/gsd-build/get-shit-done/pull/3538)) every phase-number ROADMAP regex now routes through `phaseMarkdownRegexSource`; fixes spurious "phase in ROADMAP but no directory" warnings on milestone-archive layouts.
- **`buildStateFrontmatter` counts nested plans** (v1.42.1, [#3261](https://github.com/gsd-build/get-shit-done/pull/3261)) repos using the nested `plans/<N>-PLAN-<NN>-<slug>.md` layout no longer get `progress.*` counters silently overwritten downward on every state mutation.
- **Self-healing migration of legacy top-level `branching_strategy`** (v1.42.x, [#3523](https://github.com/gsd-build/get-shit-done/pull/3523)) CJS `loadConfig` no longer emits false-positive warnings for legacy config schemas.
- **`phase.complete` refreshes all STATE.md fields** (v1.42.x, [#3517](https://github.com/gsd-build/get-shit-done/pull/3517)) phase completion now derives `completed_phases` from ROADMAP and rewrites the full body+frontmatter, fixing STATE drift after `phase complete`.
- **`reapply-patches` `gsd-update` filter arm** (v1.42.x, [#3516](https://github.com/gsd-build/get-shit-done/pull/3516)) missing arm in two-way merge filter was silently skipping update-flow patches.
- **`quick.md` cleanup-loop CWD safety** (v1.42.x, [#3521](https://github.com/gsd-build/get-shit-done/pull/3521)) bare `git` commands in the quick-task cleanup loop now pin CWD to project root before executing.

### Plugin patches preserved verbatim
- **`bin/lib/core.cjs`** (`#PLUGIN-AGENTS-DIR`) `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset` helper exports + the `getAgentsDir()` plugin-flat preference. Upstream `core.cjs` diff was substantial (~500 lines); patch surgically re-inserted at lines 21 and 1284 (HEAD), `[PLUGIN PATCH]` markers intact.
- **`bin/lib/model-catalog.cjs`** (`#PLUGIN-MODEL-CATALOG-PATH`) flat-layout candidate prepended to upstream's 3-candidate resolver list. Upstream resolver shape unchanged this cycle; folded in as candidate #0 same as v2.42.4.
- **`bin/gsd-tools.cjs`** 4 dispatch cases (`write-phase-memory`, `checkpoint`, `hook`, `migrate`). Hook subtypes (`session-start`, `pre-compact`, `post-tool-use`, `stop`) preserved; re-inserted as a block before the `default:` clause.
- **`hooks/gsd-context-monitor.js`** (`#PLUGIN-HOOK-CONTEXT-MONITOR`) drops the `get-shit-done` segment from `__dirname` traversal + honors `GSD_TOOLS_PATH` env override. Re-applied at line 138, marker intact.
- **`sdk/src/query/state-project-load.ts` + `sdk/src/query-gsd-tools-path.ts`** (SDK source patches) upstream v1.42.2 consolidated the CLAUDE_PLUGIN_ROOT probe logic into `sdk-package-compatibility::legacyAssetProbes`. Patch evolved: the functional probe lives in the consolidated helper (prepending a plugin-flat candidate), while `[PLUGIN PATCH]` markers + module-load `CLAUDE_PLUGIN_ROOT` references stay in both target files so the bundled SDK carries one match per patched module (gate expects >=2; bundle now carries 3).

### Plugin-owned (untouched by sync)
- `bin/gsd-sdk` + `bin/gsd-sdk.cmd` (`#PLUGIN-WRAPPER-ENV-EXPORT`) byte-identical (sha256 verified pre/post sync).
- `bin/maintenance/`, `bin/validate-plugin.cjs`, `hooks/gsd-prompt-guard.js`, `hooks/gsd-read-guard.js`, `hooks/gsd-read-injection-scanner.js`, `hooks/gsd-validate-commit.sh`, `hooks/gsd-phase-boundary.sh`, `hooks/gsd-session-state.sh`, `hooks/lib/` upstream did not change these between v1.41.2 and v1.42.2, so they remain in place.
- `commands/` remains absent (per plugin policy, see memory entry "No bundled commands/").

### Excluded from this pass
- `hooks/gsd-statusline.js`, `hooks/gsd-update-banner.js` upstream-only, plugin does not ship.
- `gsd-check-update.js` deferred indefinitely (decision from v2.42.6 retained).

### Tests
- Regression trifecta passes against the synced tree: `tests/mcp-stdio-framing.test.cjs` (8 tools), `tests/workspace-json-integration.test.cjs` (22 checks), `tests/hooks-smoke.test.cjs` (13/13).

See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.42.2>

## [2.42.6] - 2026-05-13  (based on upstream GSD 1.41.2)

Pull 8 upstream hook scripts (security and correctness defense-in-depth) into the plugin's `hooks/` tree. First ship is soft-warn: all guards either no-op silently or emit advisory `additionalContext` without blocking the tool call. The conventional-commits validator is the lone exception (blocks on bad commit messages) and is opt-in via `.planning/config.json` `{"hooks":{"community":true}}`. The plugin's existing 5 dispatcher entries (SessionStart auto-resume, PreToolUse Edit|Write, PostToolUse periodic checkpoint, PreCompact, Stop rate-limit nudge) are preserved unchanged: hybrid hook architecture per design.

### Added
- **`hooks/gsd-prompt-guard.js`** (PreToolUse Write|Edit). Scans content destined for `.planning/` files for prompt-injection patterns and invisible Unicode. Advisory only. Always on.
- **`hooks/gsd-workflow-guard.js`** (PreToolUse Write|Edit). Warns when files are edited outside a GSD command context. Opt-in via `.planning/config.json` `{"hooks":{"workflow_guard":true}}` (default off).
- **`hooks/gsd-read-guard.js`** (PreToolUse Write|Edit). Read-before-edit advisory for sub-runtimes. Auto-no-ops in Claude Code (which natively enforces read-before-edit), so this hook is dormant by default for plugin users. Included as defense for cross-runtime configurations.
- **`hooks/gsd-read-injection-scanner.js`** (PostToolUse Read). Scans file content returned by the Read tool for injection patterns plus summarisation-survival patterns. Severity-tagged (LOW/HIGH) advisory. Always on.
- **`hooks/gsd-validate-commit.sh`** (PreToolUse Bash). Enforces Conventional Commits format on `git commit -m '...'` invocations. Blocks (exit 2) with typed code (`CONVENTIONAL_COMMITS_VIOLATION` / `COMMIT_SUBJECT_TOO_LONG`) on violation. Opt-in via `.planning/config.json` `{"hooks":{"community":true}}`.
- **`hooks/gsd-phase-boundary.sh`** (PostToolUse Write|Edit|MultiEdit). Emits `additionalContext` reminder when `.planning/` files are modified, suggesting STATE.md should be reviewed. Opt-in via `hooks.community: true`.
- **`hooks/gsd-context-monitor.js`** (PostToolUse broad matcher). Reads statusline-bridge metrics from `/tmp/claude-ctx-${session_id}.json` and injects context-usage warnings (<=35% remaining: WARNING, <=25% remaining: CRITICAL). On CRITICAL with active GSD project, spawns `gsd-tools.cjs state record-session` as a fire-and-forget breadcrumb for `/gsd:resume-work`. Always on unless `.planning/config.json` `{"hooks":{"context_warnings":false}}`.
- **`hooks/gsd-session-state.sh`** (SessionStart). Injects STATE.md head as `additionalContext` on session start. Opt-in via `hooks.community: true`.
- **`hooks/lib/git-cmd.js`**, token-walk git subcommand classifier (required by `gsd-validate-commit.sh`, handles env-prefix, `-C path`, full-path git invocations).

### Plugin patch
- `#PLUGIN-HOOK-CONTEXT-MONITOR` (`hooks/gsd-context-monitor.js`). Upstream resolves `gsd-tools.cjs` via `path.join(__dirname, '..', 'get-shit-done', 'bin', 'gsd-tools.cjs')` (assumes the upstream `<runtime-config>/get-shit-done/` layout). Plugin layout is flat (`hooks/` and `bin/` are siblings), so the patch drops the `'get-shit-done'` segment and additionally honors `GSD_TOOLS_PATH` env override for testing.
- Added to `feedback_plugin_patches_inventory.md` alongside the existing `#PLUGIN-AGENTS-DIR`, `#PLUGIN-MODEL-CATALOG-PATH`, and `#PLUGIN-WRAPPER-ENV-EXPORT` patches.

### Architecture (hybrid hooks)
- Cross-cutting events (SessionStart auto-resume + migration check, PreCompact checkpoint, PostToolUse periodic checkpoint, Stop rate-limit nudge) continue routing through `bin/gsd-tools.cjs hook <type>`. These share helper imports and would duplicate state if split.
- Tool-specific guards run as individual scripts. Each script is single-responsibility, self-contained, and uses the same plugin-path-stale Node resolver as the dispatcher (so a mid-session plugin upgrade doesn't break in-flight hooks).
- Both `SessionStart` and `PreToolUse Edit|Write` events now have multiple registered hooks (existing dispatcher + new individual scripts). All run independently per Claude Code's hook contract.

### Excluded from this pass
- **`gsd-check-update.js`** (upstream), not pulled in. Its `detectConfigDir()` looks for `get-shit-done/VERSION` which does not exist in the plugin's flat layout, and it duplicates the `/plugin marketplace update` flow that's already the plugin's canonical update mechanism. Decision deferred indefinitely.
- `gsd-statusline.js`, `gsd-update-banner.js`. UI surfaces, separate concern. Can be evaluated for a future release once the statusline contract aligns.

### Tests
- New: `tests/hooks-smoke.test.cjs`, spawn-based smoke test for all 8 hooks. Verifies each script parses, handles a representative event payload without crashing, and produces the expected JSON envelope (or silence) for advisory-on vs. advisory-off cases. Layout patch on `gsd-context-monitor.js` verified by inline grep.
- Regression fence: `tests/mcp-stdio-framing.test.cjs` and `tests/workspace-json-integration.test.cjs` still pass unchanged.

## [2.42.5] - 2026-05-11

Hotfix — restores the *"GSD agents not installed"* false-positive suppression that was supposed to land in v2.40.1 and got partially undone by subsequent upstream syncs. Reported via `/gsd:new-project` from a fresh project tree: the SDK warned to run `npx get-shit-done-cc@latest --global` even though the plugin already ships all 33 agents.

### Fixed
- **`bin/gsd-sdk` + `bin/gsd-sdk.cmd`** (`#PLUGIN-WRAPPER-ENV-EXPORT`) — both wrappers now `export CLAUDE_PLUGIN_ROOT` and `GSD_AGENTS_DIR` (when unset) before exec'ing `node`. Root cause: the bundled SDK's `resolveAgentsDir()` in `sdk/src/query/helpers.ts` checks `GSD_AGENTS_DIR` or runtime-config-dir paths — never `CLAUDE_PLUGIN_ROOT`. And Claude Code does NOT set `CLAUDE_PLUGIN_ROOT` in Bash tool environments (only in skill/agent dispatch envs). So the SDK couldn't locate the bundled `<plugin_root>/agents/` from a Bash subprocess. The wrappers already self-derived the plugin root to find `sdk/dist/cli.js`; they just weren't propagating it. Caller-set values for either env var are still respected (the patch only exports when the variable is unset).
- This is the workflow-layer companion to the v2.40.1 `bin/lib/core.cjs::getAgentsDir()` patch. Two layers of defense now cover the plugin-flat-layout case for any caller that goes through the wrapper.

### Verified
- `gsd-sdk query init.new-project` returns `agents_installed: true` from any cwd, with no env vars set
- Caller-set `GSD_AGENTS_DIR` is respected (not overridden)
- MCP regression test (issue #3) passes
- workspace.json integration test (issue #5/PR #6) 22/22 passes

### Notes
- Earlier in this session we verified that Claude Code's Bash tool environment lacks `CLAUDE_PLUGIN_ROOT`. That property is the load-bearing reason this patch is necessary. If Claude Code starts setting `CLAUDE_PLUGIN_ROOT` for Bash tool calls in a future version, this patch becomes redundant but stays harmless.
- Adds `#PLUGIN-WRAPPER-ENV-EXPORT` to the plugin patches inventory.

## [2.42.4] - 2026-05-11  (based on upstream GSD 1.41.2)

Upstream patch sync — picks up GSD 1.41.2 (released 2026-05-10). Plugin patches in `bin/lib/core.cjs` and `bin/gsd-tools.cjs` untouched upstream this cycle (regression-grep verified intact). The `#PLUGIN-MODEL-CATALOG-PATH` patch shape evolved — upstream replaced the single-path require with a 3-candidate resolver; folded the plugin's flat-layout path into upstream's candidate list as the new first entry.

### Changed
- **Version bump** — plugin `2.42.3 → 2.42.4`.
- **`bin/lib/{config-schema,config,phase,state}.cjs`** refreshed wholesale.
- **`bin/lib/model-catalog.cjs`** ([upstream #3293](https://github.com/gsd-build/get-shit-done/pull/3293)) — replaced single-path require with prioritised candidate list (install-path → source-repo dev path → `GSD_MODEL_CATALOG` env override). Plugin patch prepends the flat-layout 2-level traversal as candidate #0; upstream's three candidates kept intact below.
- **`agents/{gsd-intel-updater,gsd-planner,gsd-verifier}.md`** refreshed.
- **`workflows/{execute-phase,execute-plan,forensics,plan-phase,ship,verify-phase}.md`** refreshed.

### Fixed
Upstream bug fixes flowing through automatically:
- **State write integrity** ([#3291](https://github.com/gsd-build/get-shit-done/pull/3291)) — `state record-metric`, `state add-decision`, and `state add-blocker` no longer silently lose data. Missing target sections auto-created with canonical scaffolds; all three verbs honor `--ws <name>` workstream routing.
- **Verifier hardening — no pass with unresolved markers** ([#3343](https://github.com/gsd-build/get-shit-done/pull/3343)) — phase verification no longer passes with unresolved `TBD` / `FIXME` / `XXX` markers in phase-modified source files. Same-line issue/PR refs and `DEF-*` IDs remain valid formal deferrals.
- **Verifier runs probe scripts directly** ([#3350](https://github.com/gsd-build/get-shit-done/pull/3350)) — no longer accepts SUMMARY-reported probe PASS markers as evidence.
- **Human-needed verification no longer completes phases** ([#3339](https://github.com/gsd-build/get-shit-done/pull/3339)) — SDK keeps `human_needed` and missing verification results pending; `check.ship-ready` only passes explicit pass states.
- **Executor stall detection** ([#3329](https://github.com/gsd-build/get-shit-done/pull/3329)) — safe-resume contracts surface partial-plan drift before dispatching duplicate executor work.
- **`phase remove --force` renumbering** ([#3367](https://github.com/gsd-build/get-shit-done/pull/3367)) — integer phase removal preserves later ROADMAP progress rows and headings instead of collapsing to the removed phase number.
- **`detect-custom-files` scans `skills/`** ([#3318](https://github.com/gsd-build/get-shit-done/pull/3318)) — SDK custom-file detection back in parity with `bin/gsd-tools.cjs`, preventing user-added skills from being silently destroyed during `/gsd:update`.
- **`/gsd:plan-phase` deep-work rules** ([#3326](https://github.com/gsd-build/get-shit-done/pull/3326)) — planners keep action blocks as directive prose, avoid fenced implementation dumps.
- **Codex install hardening** — `gsd-sdk` installs reliably on Windows ([#3282](https://github.com/gsd-build/get-shit-done/pull/3282)); `gsd-tools.cjs` and CJS fallback bridge work post-install via the new `bin/shared/model-catalog.json` path ([#3293](https://github.com/gsd-build/get-shit-done/pull/3293)); `get-shit-done-cc --codex` accepts Codex `hooks.state.*` trust tables ([#3289](https://github.com/gsd-build/get-shit-done/pull/3289)); legacy GSD-managed hooks.json update hooks cleaned up after writing the TOML SessionStart hook ([#3364](https://github.com/gsd-build/get-shit-done/pull/3364)).
- **Gemini install/conversion** — Gemini install output valid on Windows PowerShell, agent conversion drops Claude-only `AskUserQuestion` / `ask_user` tool metadata ([#3368](https://github.com/gsd-build/get-shit-done/pull/3368)); Gemini and Antigravity conversion drops Claude-only agent dispatcher tools ([#3349](https://github.com/gsd-build/get-shit-done/pull/3349)).
- **SDK resolve-model / init.progress** ([#3361](https://github.com/gsd-build/get-shit-done/pull/3361)) — Codex runtime override models reported before `resolve_model_ids: "omit"`.
- **Installer SDK readiness detects stale `gsd-sdk` executables** earlier on PATH ([#3363](https://github.com/gsd-build/get-shit-done/pull/3363)).
- See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.41.2>.

### Removed
- Upstream removed the vestigial `Layout detection returned 'unknown'` line from `gsd-intel-updater` on non-GSD-framework projects ([#3299](https://github.com/gsd-build/get-shit-done/pull/3299)). Plugin follows.

### Plugin patches — 2 preserved verbatim, 1 evolved
- **`bin/lib/core.cjs`** — `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset` + `getAgentsDir` w/ `GSD_AGENTS_DIR` override. Untouched upstream this cycle (regression-grep verified intact).
- **`bin/gsd-tools.cjs`** — `migrate` / `write-phase-memory` / `checkpoint` / `hook` cases. Untouched upstream this cycle (regression-grep verified intact).
- **`bin/lib/model-catalog.cjs`** (`#PLUGIN-MODEL-CATALOG-PATH`) — patch shape evolved. v2.42.2 used a try-plugin-first-with-existsSync-fallback pattern (since the upstream baseline was a single `require()`). v2.42.4 folds the plugin's flat-layout candidate into upstream's new prioritised candidate list as entry #0. Cleaner, integrates with upstream's `_catalogLastErr` diagnostic chain.

### Notes
- Bundled SDK at `sdk/dist/cli.js` still on `v1.50.0-canary.0`. Will refresh on the next significant SDK update.
- v1.42.0 GA still pending — rc2 published 2026-05-10 22:10 UTC, 21 min after v1.41.2 GA. Same rolling-hotfix-while-RC pattern as v1.41.1.
- This is the second sync this week. Cadence is fast; consider folding multiple patches into a single sync next time if upstream patches keep landing daily.

## [2.42.3] - 2026-05-10

Adds optional `agents.workspace.json` SessionStart integration. Architectural discussion in [#5](https://github.com/jnuyens/gsd-plugin/issues/5); implementation in [PR #6](https://github.com/jnuyens/gsd-plugin/pull/6).

### Added
- **Optional `agents.workspace.json` read on SessionStart** ([#5](https://github.com/jnuyens/gsd-plugin/issues/5)). When `.agents/agents.workspace.json` (or the legacy `agents.workspace.json` root path) is present, the plugin injects structured codebase intelligence into the model's context:
  - Empirically-fragile files (filtered to `fragility ≥ 0.7`, with `aiModificationCount` vs `humanModificationCount` history)
  - Detected framework manifest (filtered to `confidence ≥ 0.7`)
  - Human-annotated fragile files and co-change patterns
- **Spec scope honored**: only reads the four agreed buckets — `generated.frameworkManifest`, `generated.fileIndex`, `manual.fragileFiles`, `manual.coChangePatterns`. PROJECT.md remains canonical for `manual.conventions` / `techStack` / `description` (the overlapping fields).
- **Strict major-version gating**: same major version loads, different major refuses with clear error message *"workspace.json requires version X but this plugin supports 0.1. Update gsd-plugin or regenerate your workspace.json."* No silent-corruption-via-load-future-version risk.
- **Configurable cap**: `gsd.workspace_json_max_files` in `.planning/config.json` controls how many fragile files surface (default 5).
- **Spec reference**: <https://workspacejson.dev/spec>

### Zero-token-impact convention
The integration adds an `existsSync` syscall to SessionStart. If the file is absent, the plugin behaves identically to v2.42.2 — no context injected, no tokens consumed. This convention now applies to all future optional integrations as a design rule: opt-in features must not cost anything to users who haven't opted in.

### Safety
- **Prompt-injection sanitization** via `bin/lib/security.cjs`'s `sanitizeForPrompt`. Every user-controlled string in `workspace.json` (file paths, framework names, fragility reasons, co-change notes) is stripped of zero-width characters and neutralized for `<system>` / `[INST]` / `<<SYS>>` markers before injection.
- **DoS guards**: input arrays/objects capped before processing (10K index entries, 100 framework entries, 500 fragile files, 200 co-change patterns).
- **Fail-soft read path**: never throws. Missing file, malformed JSON, schema mismatch, version mismatch — all return `null` with a clear stderr message; SessionStart behavior is unaffected.

### Credits
- **[@qmarcelle](https://github.com/qmarcelle)** — first external contributor to substantive plugin code. Wrote the implementation, the 538-line test suite, and the security/DoS hardening passes (the latter unsolicited).

### Files
- `bin/lib/workspace-json.cjs` (new, 176 lines) — the reader/parser/version-gate module
- `bin/gsd-tools.cjs` (+27 lines) — wires into the existing SessionStart hook
- `tests/workspace-json-integration.test.cjs` (new, 538 lines) — 22 test scenarios

### Notes
- Verified end-to-end on `debian:trixie` install-smoke + Check drift; 22/22 local tests pass.
- The integration carries forward all existing protections from v2.40.2 (MCP stdio framing) and v2.42.1 (bundled SDK with no external prereq).

## [2.42.2] - 2026-05-10  (based on upstream GSD 1.41.1)

Upstream patch sync — picks up GSD 1.41.1 (released 2026-05-09). Plugin-only patches in `bin/lib/core.cjs` (CLAUDE_PLUGIN_ROOT path resolution helpers + agent-dir override) and `bin/gsd-tools.cjs` (`migrate` / `write-phase-memory` / `checkpoint` / `hook` cases) preserved via 3-way merge. One new plugin patch in `bin/lib/model-catalog.cjs` for the flat plugin layout — same fallback pattern as `getAgentsDir()`.

### Added
- **`bin/lib/model-catalog.cjs`** + **`sdk/shared/model-catalog.json`** ([upstream #3230](https://github.com/gsd-build/get-shit-done/pull/3230)) — shared model catalog as the single source of truth for agent profiles and runtime tier defaults. Replaces four drifting truths (CJS `model-profiles`, SDK `config-query`, `settings-advanced.md`, session-runner) with a JSON file consumed by both packages via thin adapters. `resolve-model` now covers all 33 shipped agents; unknown-agent fallback is profile-semantic (`quality→opus`, `budget→haiku`, `balanced/adaptive→sonnet`) instead of hardcoded sonnet.
- See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.41.1>.

### Changed
- **Version bump** — plugin `2.42.1 → 2.42.2`.
- **`bin/lib/{config-schema,model-profiles,phase,state}.cjs`** refreshed wholesale. `model-profiles.cjs` thinned by ~95 lines as it now reads from the shared catalog.
- **`bin/lib/core.cjs`** got 87 lines smaller (-95/+8) — a chunk migrated into `model-catalog.cjs`. Plugin patches re-applied.
- **`bin/gsd-tools.cjs`** picked up the dotted-canonical-form shim ([#3243](https://github.com/gsd-build/get-shit-done/pull/3243)) — callers using `state.update` (dotted) now resolve correctly. Plugin's 4 patched cases unaffected.
- **`agents/{gsd-code-fixer,gsd-code-reviewer}.md`** — `BL-` / `blocker:` accepted as Critical-tier; macOS BSD-grep portability fix.
- **`workflows/{code-review,execute-phase,plant-seed,settings-advanced}.md`** refreshed.

### Fixed
Upstream bug fixes flowing through automatically:
- **Wave 0 plans no longer collapse into wave 1** ([#3276](https://github.com/gsd-build/get-shit-done/pull/3276)) — `phase-plan-index` switched from trusting the `wave:` frontmatter to a Kahn topological sort over `depends_on`. Plus a parsed `wave: 0` is preserved instead of being coerced by `parseInt(...) || 1`.
- **`execute-phase` step 5.5 documents the cross-wave-deviation cleanup tail** ([#3273](https://github.com/gsd-build/get-shit-done/pull/3273)) — deviation cleanup is no longer silently skipped between waves.
- **`state snapshot` prefers YAML frontmatter for canonical fields** ([#3275](https://github.com/gsd-build/get-shit-done/pull/3275)) — body table cells like `**Status:** to ✅ COMPLETE` no longer override the correct frontmatter value.
- **`state.update` on body-only changes preserves curated `progress.*` frontmatter** ([#3252](https://github.com/gsd-build/get-shit-done/pull/3252)).
- **`phase.add` honors `--dry-run` and rejects unknown flags** ([#3246](https://github.com/gsd-build/get-shit-done/pull/3246)).
- **Native `--help` is non-mutating** ([#3272](https://github.com/gsd-build/get-shit-done/pull/3272)) — dispatcher-level guard short-circuits to a help stub on `--help` / `-h`.
- **CJS dispatcher accepts the canonical dotted command form** ([#3248](https://github.com/gsd-build/get-shit-done/pull/3248)).
- **`extractFrontmatter` is anchored at file start** ([#3247](https://github.com/gsd-build/get-shit-done/pull/3247)).
- **`code-review` SUMMARY parser hardened** ([#3274](https://github.com/gsd-build/get-shit-done/pull/3274)) — `BL-` / `blocker:` accepted as Critical-tier-equivalent to `CR-*`.
- **`/gsd:capture --seed` one-shot contract restored** ([#3250](https://github.com/gsd-build/get-shit-done/pull/3250)).
- **Codex install accepts TOML float values** ([#3254](https://github.com/gsd-build/get-shit-done/pull/3254)).
- **`✓ GSD SDK ready` only prints once SDK is genuinely reachable** ([#3249](https://github.com/gsd-build/get-shit-done/pull/3249)).
- **`config-set model_overrides.<agent-id>` accepted** ([#3253](https://github.com/gsd-build/get-shit-done/pull/3253)).

### Plugin patches preserved + 1 new
- **`bin/lib/core.cjs`** — `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset` + the patched `getAgentsDir` reading `GSD_AGENTS_DIR`. Reapplied.
- **`bin/gsd-tools.cjs`** — `migrate` / `write-phase-memory` / `checkpoint` / `hook` cases. Reapplied.
- **`bin/lib/model-catalog.cjs`** (NEW patch — `#PLUGIN-MODEL-CATALOG-PATH`) — upstream's `../../../sdk/shared/model-catalog.json` traversal lands one level too high in the plugin's flat layout. Patched to try `../../sdk/shared/` first, fall back to `../../../sdk/shared/` for upstream installs. Same fallback pattern as `getAgentsDir()`.

### Notes
- Bundled SDK at `sdk/dist/cli.js` still reports `v1.50.0-canary.0`; upstream is at canary.2 but the canary line is separate from the GA line. Will refresh when v1.50.0 stabilises (or v1.42.0 GA arrives, expected in 3-5 days).
- Install-smoke CI ran green on this commit in `debian:trixie` container.

## [2.42.1] - 2026-05-07

Hotfix that completes v2.42.0's "no external prereq" promise. v2.42.0 shipped `sdk/dist/cli.js` (~3 KB tsc shim) without the ~81 MB of runtime npm dependencies it imports (`ws`, `@anthropic-ai/claude-agent-sdk`, transitives). On a truly fresh box (no prior `npx get-shit-done-cc`) the bundled `gsd-sdk` failed at module-resolution time. **Caught by smoke-testing v2.42.0 on a fresh Debian 13 box** (`192.168.1.170`) — the user's existing macOS/laptop installs had an external `gsd-sdk` already on `PATH` so the bug was invisible there.

### Fixed
- **`sdk/dist/cli.js`** — switched the SDK build from plain `tsc` to `tsc && esbuild --bundle --platform=node --format=esm --outfile=dist/cli.js --allow-overwrite`, with a `createRequire` shim banner so CJS deps (ws's transitive `require()` calls) work inside the ESM output. Result: `dist/cli.js` is now a single 1.5 MB self-contained file with all runtime deps inlined. No `node_modules` needed at plugin runtime. Verified against 6 test scenarios on fresh Debian 13 with no prior GSD install: `--version`, PATH-based resolution, `query state.load`, `query commands`, MCP regression test, and workflow-style callsite simulation. All pass.
- **`sdk/package.json`** — added `bundle` script and updated `build` to chain it after `tsc`. Added `esbuild ^0.28.0` as devDependency (build-time only, not shipped).

### Notes
- Plugin tree size grew by ~+1.5 MB (the bundled `cli.js`). Total cost is still ~80 MB less than committing `node_modules/` would have been.
- v2.42.0 is being **superseded immediately** rather than left in the wild. Anyone who already pulled v2.42.0 should run `/plugin marketplace update gsd-plugin` to surface this fix.

## [2.42.0] - 2026-05-07

**No more `gsd-sdk` prerequisite.** The plugin now bundles the GSD SDK inside its own tree, so `/plugin install gsd@gsd-plugin` is genuinely the only install step. Closes [#4](https://github.com/jnuyens/gsd-plugin/issues/4) at the architectural level (v2.41.1's README fix corrected the documentation; this release removes the requirement that documentation was trying to describe).

### Added
- **`sdk/`** — full GSD SDK source tree synced from upstream `gsd-build/get-shit-done@v1.41.0` (`src/`, `prompts/`, `scripts/`, `package.json`, `tsconfig.json`, `package-lock.json`).
- **`sdk/dist/`** — pre-built TypeScript output (`tsc` against the committed `src/`). Plugin commits `dist/` even though upstream gitignores it: plugin users won't run `npm install` / `npm run build`, so the binary needs to be ready immediately after `/plugin install`.
- **`bin/gsd-sdk`** — POSIX shell wrapper that `exec`s `node ${CLAUDE_PLUGIN_ROOT}/sdk/dist/cli.js`. Falls back to script-relative resolution if `CLAUDE_PLUGIN_ROOT` is unset, and to an external `gsd-sdk` on `PATH` if the bundled one is somehow missing (preserves legacy install path as a safety net).
- **`bin/gsd-sdk.cmd`** — Windows batch wrapper with the same logic.

### Changed
- **README** — replaced the "Prerequisites: install the GSD SDK CLI" subsection (added in v2.41.1 as a stop-gap) with a "No prerequisites" notice. Migration §2 now correctly tells users it's safe to `npm uninstall -g get-shit-done-cc` after upgrading to v2.42.0+.
- **Versioning rule exception** — bumping minor (`2.41.x → 2.42.0`) for a plugin-only feature even though upstream is still at `1.41.0`. Standard rule (`plugin_minor = upstream_minor`) resumes when the next upstream sync lands; if upstream then ships `1.42.0`, that sync goes out as `2.43.0` to avoid collision.

### Plugin patches
Two SDK source patches were needed for the plugin's flat directory layout:
- **`sdk/src/query/state-project-load.ts`** — adds `${CLAUDE_PLUGIN_ROOT}/bin/lib/core.cjs` as the first probe candidate. Upstream's resolver expects `<root>/get-shit-done/bin/lib/core.cjs`; the plugin's flat layout is `<plugin_root>/bin/lib/core.cjs`. Tagged `[PLUGIN PATCH]` inline.
- **`sdk/src/query-gsd-tools-path.ts`** — same patch for `gsd-tools.cjs`. Tagged `[PLUGIN PATCH]` inline.

### How resolution works (no callsite rewrite was needed)
Claude Code automatically prepends each plugin's `bin/` directory to `PATH` for every `Bash` tool call. Existing `gsd-sdk query ...` invocations across all 500+ workflow and skill callsites resolve to the bundled wrapper for plugin-only users, with **zero rewrite** required. Users with an external `gsd-sdk` already on `PATH` (e.g. `/opt/homebrew/bin` from a prior `npx get-shit-done-cc` install) keep using their external one because plugin `bin/` is appended (not prepended) by Claude Code — no behavior change for legacy users.

### Verified
- `gsd-sdk --version` → `v1.50.0-canary.0` (bundled, was the npm-published `0.1.0`)
- `gsd-sdk query state.load` returns valid project config block
- `gsd-sdk query roadmap.analyze` returns project milestones
- `gsd-sdk query commands` returns full command list
- `node tests/mcp-stdio-framing.test.cjs` still passes (regression fence from v2.40.2 unaffected)

### Notes
- Bundle adds ~6.8 MB to the plugin tree (`sdk/dist/` 3.9 MB + `sdk/src/` 2.8 MB + prompts/scripts). Plugin total still well under typical Claude Code plugin sizes.
- Long-term: route workflow scripts through the plugin's own MCP server instead of shelling out at all. Tracked separately; this release is the architectural prerequisite that makes the routing achievable.

## [2.41.1] - 2026-05-07

Documentation hotfix — corrects a README instruction that left migrating users (and any new user without a prior `npx get-shit-done-cc` install) with broken `/gsd:*` commands.

### Fixed
- **`README.md` — Manual migration §2** ([#4](https://github.com/jnuyens/gsd-plugin/issues/4)) — earlier versions told users to `npm uninstall -g get-shit-done-cc`, which removes the `gsd-sdk` binary that the plugin's workflow scripts shell out to in 500+ places. After following the step, every `/gsd:*` command failed with `command not found: gsd-sdk`. §2 now explicitly tells users to keep the package installed (with a "this README used to be wrong" callout) and points at the long-term plan to route workflows through the plugin's MCP server.
- **`README.md` — Installation prerequisites** — added a new "Prerequisites: install the GSD SDK CLI" subsection before Step 1, with the exact `npm install -g get-shit-done-cc` command and a verification snippet (`which gsd-sdk` / `gsd-sdk --version`). This closes the same gap for fresh installs that issue #4 surfaced for migrating ones.

### Notes
- Reported by @ThomasHezard ([#4](https://github.com/jnuyens/gsd-plugin/issues/4), 2026-04-28) with a Claude-on-behalf-of-user investigation that pinpointed exact line numbers and counted the `gsd-sdk` ref footprint. Confirmed independently by @herman925 (2026-05-06).
- This is a documentation-only release; no behavior change in plugin code. The architectural fix (routing workflow scripts through the plugin's MCP server so `gsd-sdk` is no longer a separate prerequisite) remains tracked at [#4](https://github.com/jnuyens/gsd-plugin/issues/4).

## [2.41.0] - 2026-05-07  (based on upstream GSD 1.41.0)

Upstream minor sync — picks up GSD 1.41.0 (released 2026-05-07). Plugin-only patches in `bin/lib/core.cjs` (CLAUDE_PLUGIN_ROOT path resolution helpers `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset` + agent-dir override `getAgentsDir` reading `GSD_AGENTS_DIR`) preserved via 3-way merge. `bin/gsd-tools.cjs` untouched upstream this cycle; plugin's `migrate` / `write-phase-memory` / `checkpoint` / `hook` cases verified intact via regression grep.

### Added
- **`/gsd:mvp-phase` workflow** — new MVP-phase command (vertical-slice planning + TDD execution + UAT verification). Includes 8 new references (`mvp-concepts`, `planner-mvp-mode`, `execute-mvp-tdd`, `verify-mvp-mode`, `spidr-splitting`, `skeleton-template`, `user-story-template`, `worktree-path-safety`). New plugin skill `skills/mvp-phase/SKILL.md` exposes the command.
- **3 new workflow bodies** for existing skills: `workflows/add-backlog.md`, `workflows/debug.md`, `workflows/thread.md` (the skills already existed in the plugin; upstream now ships the workflow files they reference).
- **`bin/lib/runtime-homes.cjs`** — runtime-aware `globalSkillsBase` resolution (replaces hardcoded path, upstream #3126).
- 7 agent-prompt updates: `gsd-codebase-mapper`, `gsd-debug-session-manager`, `gsd-executor`, `gsd-plan-checker`, `gsd-planner`, `gsd-roadmapper`, `gsd-verifier`.
- See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.41.0>.

### Changed
- **Version bump** — plugin `2.40.2 → 2.41.0` per `plugin_minor = upstream_minor` versioning (README § Versioning).
- **`workflows/extract_learnings.md` renamed to `workflows/extract-learnings.md`** (snake → kebab; git history preserved via `git mv`).
- **33 workflows refreshed** at top level: `ai-integration-phase`, `audit-fix`, `audit-milestone`, `code-review-fix`, `code-review`, `diagnose-issues`, `discuss-phase-assumptions`, `discuss-phase`, `docs-update`, `execute-phase`, `execute-plan`, `explore`, `help`, `import`, `ingest-docs`, `manager`, `map-codebase`, `new-milestone`, `new-project`, `next`, `plan-phase`, `progress`, `quick`, `resume-project`, `scan`, `secure-phase`, `settings`, `stats`, `ui-phase`, `ui-review`, `update`, `validate-phase`, `verify-work`. Notable: `quick.md` (history-based resurrection guard), `plan-phase.md` (removed stale OpenCode `agent:` directive #3156), `execute-phase.md` + sub-step files (cwd-drift sentinel + absolute-path guard #3097/#3099).
- **3 nested workflow files refreshed**: `discuss-phase/modes/advisor.md`, `execute-phase/steps/codebase-drift-gate.md`, `execute-phase/steps/per-plan-worktree-gate.md`.
- **12 `bin/lib/` modules refreshed** wholesale (no plugin patches in any of them): `artifacts`, `config-schema`, `graphify`, `init`, `milestone`, `phase-command-router`, `phase`, `profile-output`, `roadmap`, `state-command-router`, `state`, `verify`.
- **`templates/README.md`** updated.

### Fixed
- Upstream bug fixes flowing through automatically: milestone version-resolution (#3109), STATE narrative-tail normalization (#3122), `roadmap.cjs` plan-count for nested layout (#3128), `state.begin-phase` idempotency (#3127), workflow contract validation (#3151), and statusline numeric-100 / next_phases parsing (#3154).

## [2.40.2] - 2026-05-07

Hotfix — restores the bundled MCP server's stdio transport so `claude mcp list` reports `gsd: ✓ Connected` and the eight `gsd_*` MCP tools become reachable.

### Fixed
- **`mcp/server.cjs`** (#3) — switched the stdio transport to newline-delimited JSON, which is what the MCP spec and current Claude Code MCP clients send and expect. The previous LSP-style `Content-Length:` framing silently dropped every request: the reader required `\r\n\r\n` that ndjson never produces, and the writer emitted headers ndjson clients won't parse as a response boundary. Reader now tries ndjson first and falls back to Content-Length framing only when a complete LSP header block arrives before the next newline (safe for any legacy transport still emitting it). Verified locally: `initialize` returns 176 bytes, `tools/list` returns all 8 tools.

### Notes
- Reported and patched by @Sovereigntymind (the project's first external contributor!) and confirmed on macOS / 2.40.1 by @jesse-smith. The fix is the contributor's tested patch applied verbatim, with the LSP path kept as a fallback rather than removed.
- Slash commands were unaffected by this bug because they read `.planning/` files directly and don't go through the MCP server.

## [2.40.1] - 2026-05-06

Hotfix — suppresses a false-positive "GSD subagents are not installed" warning that appeared after `/gsd:new-project` and `/gsd:new-milestone` for plugin users.

### Fixed
- **`bin/lib/core.cjs::getAgentsDir()`** (#PLUGIN-AGENTS-DIR) — upstream's `__dirname/../../../agents` traversal assumes the upstream `<root>/get-shit-done/bin/lib/` layout and lands one level too high in the plugin's flattened `<plugin_root>/bin/lib/` layout. Patched to prefer `path.join(resolveGsdRoot(), 'agents')` when that directory exists, so `checkAgentsInstalled()` finds the bundled agents.
- **`workflows/new-project.md` + `workflows/new-milestone.md`** — the `agents_installed: false` warning gate now first overrides the flag for plugin users (`CLAUDE_PLUGIN_ROOT` set + bundled `agents/gsd-planner.md` present), and the fallback warning text clarifies that plugin users can ignore it. The previous warning recommended `npx get-shit-done-cc@latest --global`, which the plugin's `migrations/legacy-cleanup.cjs::autoMigrate` actively undoes — bad advice for plugin users.
- **`workflows/quick.md`** — exports `GSD_AGENTS_DIR=$CLAUDE_PLUGIN_ROOT/agents` before the `gsd-sdk query init.quick` call so the SDK's bundled (un-patched) `core.cjs` consults the plugin's agents directory.

### Notes
- Patches are tagged inline with `[PLUGIN PATCH]` / `#PLUGIN-AGENTS-DIR` markers and recorded in the persistent plugin-patches inventory so future upstream syncs preserve them.
- This is a plugin-side fix only. Standalone `gsd-sdk` invocations outside the plugin's workflows still report the false-negative, because the SDK ships its own bundled `core.cjs` from the npx cache and that copy is not patched. A future upstream PR can land the same `getAgentsDir()` fix at source.

## [2.40.0] - 2026-05-03  (based on upstream GSD 1.40.0)

Upstream minor sync — picks up upstream GSD 1.40.0 (released 2026-05-02). Plugin-only patches in `bin/lib/core.cjs` (CLAUDE_PLUGIN_ROOT path resolution helpers — `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset`) and `bin/gsd-tools.cjs` (`migrate` / `write-phase-memory` / `checkpoint` / `hook` command branches) preserved via 3-way merge.

### Added
- **Upstream v1.40.0 source tree** — full tree-copy of changed files in `bin/`, `bin/lib/`, `references/`, `templates/`, `agents/`, `workflows/`.
- **`bin/check-latest-version.cjs`** — new upstream helper for latest-version detection.
- **`bin/verify-reapply-patches.cjs`** — new upstream helper that verifies plugin patches survived a sync (now bundled — useful tooling for future syncs).
- See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.40.0>.

### Changed
- **Version bump** — plugin `2.39.1 → 2.40.0` per `plugin_major = upstream_major + 1` versioning (README § Versioning). Minor bump mirrors upstream's `1.39.1 → 1.40.0` increment.
- **Workflow bodies updated** — 17 workflows refreshed: add-todo, audit-milestone, check-todos, code-review, code-review-fix, discovery-phase, execute-phase, execute-plan, help, list-workspaces, new-workspace, plan-phase, profile-user, progress, reapply-patches, resume-project, transition, update.
- **References refreshed** — context-budget.md, continuation-format.md, model-profiles.md.
- **Templates refreshed** — README.md, discovery.md, state.md.
- **Agent body** — `agents/gsd-code-fixer.md` updated.

### Removed
- **`workflows/research-phase.md`** — upstream removed `research-phase` workflow in 1.40.0 (consolidated into other phases). Plugin follows.

### Added
- **Rate-limit fallback hint** — new `Stop` hook tails the session transcript and, when it detects a rate-limit message ("You've hit your limit", "usage limit", "rate limit"), prints a bordered hint pointing at the no-token recovery path (`/exit` then `gsd-resume-at HH:MM` from a plain terminal). Best-effort detection because Claude Code renders its rate-limit message before any plugin code runs; the Stop event fires after, giving users a one-paste recovery the next time they look at the terminal. Same example also added to `skills/resume-at/SKILL.md` (No-token fallback callout) and `bin/gsd-resume-at` (head comment + runtime `--help`).

## [2.39.1] - 2026-05-01  (based on upstream GSD 1.39.1)

Upstream hotfix sync — picks up upstream GSD 1.39.1 (released 2026-05-01) on top of yesterday's v1.39.0 sync. Hotfix scope: `bin/gsd-tools.cjs` (1 line — adds `'skills'` to `GSD_MANAGED_DIRS` in `detect-custom-files`, PR #2942), `bin/lib/config-schema.cjs` + `bin/lib/config.cjs` (~20 lines — `SCHEMA_DEFAULTS` for `context_window`, PR #2944), `references/git-integration.md` (worktree hook policy, PR #2924), and roughly a dozen `workflows/*.md` files. Plugin-only patches in `bin/lib/core.cjs` (CLAUDE_PLUGIN_ROOT path resolution helpers — `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset`) and `bin/gsd-tools.cjs` (`migrate` / `write-phase-memory` / `checkpoint` / `hook` command branches) preserved verbatim. Upstream did not modify `bin/lib/core.cjs` between 1.39.0 → 1.39.1, so the plugin's patched copy was kept as-is.

### Added
- **Upstream v1.39.1 hotfix bundle** — full tree-copy of changed files. Notable upstream additions surfaced via the sync:
  - **`config-get` returns schema default for `context_window`** when the field is absent from the merged config (upstream #2944, via new `SCHEMA_DEFAULTS` table in `bin/lib/config-schema.cjs` + matching lookup in `bin/lib/config.cjs`).
  - **`detect-custom-files` adds `skills/` to `GSD_MANAGED_DIRS`** so plugin-managed skill content is properly tracked (upstream #2942).
  - **`--minimal` install profile across all runtimes + Claude local manifest fix** (upstream #2940).
  - **`code-review --fix` dispatch** wired in the workflow body (upstream #2947).
  - **`sketch --wrap-up` flag dispatch** (upstream #2949).
  - **`spike --wrap-up` flag dispatch** (upstream #2948).
  - **Deterministic Step 5 verification gate for `/gsd:reapply-patches`** (upstream #2969).
  - **npm-style `gsd-sdk` shim on Windows under `--sdk install`** (upstream #2962).
  - **`agent-skills` emits raw `<agent_skills>` block** instead of JSON-wrapped string (upstream #2917). Affects planner/executor input parsing — verified post-sync that plugin's `gsd-sdk query agent-skills <type>` consumers still parse correctly.
  - **`claude+global` post-install instructs restart and skill fallback** (upstream #2957).
  - **`help.md` aligned with post-#2824 skill consolidation** (upstream #2954).
  - **Stale deleted-command refs cleaned up in workflow files** (upstream #2950).
- See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.39.1>.

### Changed
- **Version bump** — plugin `2.39.0 → 2.39.1` per `plugin_major = upstream_major + 1` versioning (README § Versioning). Patch bump mirrors upstream's hotfix increment.
- **README counts** — unchanged (82 slash commands, 85 workflow bodies, 33 agent definitions). The hotfix modified existing files in tree-copy scope without adding/removing any.

### Fixed
- **Per-agent branch HEAD asserted before worktree commits** (upstream #2924) — prevents accidental commits to the wrong branch when worktrees drift. The accompanying `references/git-integration.md` change reverses the previous "use `--no-verify` in parallel agents" guidance: hooks now run normally on the introducing commit; opt-out is via the explicit `workflow.worktree_skip_hooks=true` config flag.

## [2.39.0] - 2026-05-01  (based on upstream GSD 1.39.0)

Upstream sync release — picks up upstream GSD 1.39.0 source-tree changes (workflows, references, templates, contexts, bin/lib utilities, bin/gsd-tools.cjs) while preserving plugin-only patches in `bin/lib/core.cjs` (CLAUDE_PLUGIN_ROOT path resolution helpers — `resolveGsdRoot` / `resolveGsdDataDir` / `resolveGsdAsset`) and `bin/gsd-tools.cjs` (`migrate` command, `hook` handlers for session-start / pre-compact / post-tool-use, `checkpoint` command, `write-phase-memory` command, plugin-root-aware paths).

### Added
- **Upstream v1.39.0 source-tree changes** — full tree-copy of `workflows/` (78 → 85 top-level workflow bodies), `references/`, `templates/`, `contexts/`, `bin/lib/*.cjs`, and `bin/gsd-tools.cjs`. Notable upstream additions surfaced via the sync:
  - **`--minimal` install profile** — ~94% cold-start token reduction for local LLMs (32K–128K context), writes only main-loop core skills (upstream #2762).
  - **`/gsd:edit-phase`** — modify any roadmap phase field in place without renumbering (upstream #2617).
  - **Post-merge build & test gate** — execute-phase auto-detects build/test commands across Xcode, Make, Just, Cargo, Go, Python, npm; iOS projects run `xcodebuild` automatically (upstream #2720).
  - **Per-runtime review models** — `review.models.<cli>` config + extended `RUNTIME_PROFILE_MAP` covering `gemini`, `qwen`, `opencode`, `copilot` (upstream #2612, #2748).
  - **Workstream config inheritance** — root `.planning/config.json` deep-merged into each workstream config; explicit `null` overrides parent (upstream #2714).
  - **Skill-surface consolidation** — upstream collapsed 86 → 59 skill entries via four new grouped skills (`capture`, `phase`, `config`, `workspace`) and six parents absorbing sub-operations as flags. The plugin still ships 82 `skills/<name>/SKILL.md` files because `skills/` is not in the tree-copy scope (the plugin owns the slash-command surface; upstream's `commands/gsd/*` consolidation is informational here).
- See full upstream release notes: <https://github.com/gsd-build/get-shit-done/releases/tag/v1.39.0>.

### Changed
- **Version bump** — plugin `2.38.8 → 2.39.0` per `plugin_major = upstream_major + 1` versioning (README § Versioning).
- **README counts** — workflow bodies `78 → 85`, agent definitions `21 → 33` (post-sync `agents/` count corrected). Slash commands stays at 82 (`skills/` not in tree-copy scope).

### Fixed
- **`MODEL_ALIAS_MAP.opus` no longer needs a plugin patch** — upstream caught up (`MODEL_ALIAS_MAP` and `RUNTIME_PROFILE_MAP.claude.opus` updated to `claude-opus-4-7` in upstream #2733). Our patch was previously the only way the plugin pinned the right model ID; now it's parity with upstream and the patch is structurally identical.

## [2.38.8] - 2026-04-27  (based on upstream GSD 1.38.3)

Plugin-only feature release — adds scheduled-resume support and surfaces plugin-only features more prominently in the README.

### Added
- **`/gsd:resume-at <time>` skill** — schedule a future Claude Code session to auto-run `/gsd:resume-work` (or any GSD command via `--cmd`) at a specific time. Accepts `HH:MM` (today/tomorrow), ISO 8601, or `+<duration>` (`+30m`, `+2h`, `+1d`). Thin wrapper over Claude Code's built-in `/schedule` / `CronCreate` primitive — durability is owned by the host CLI; the skill translates GSD-flavored input. Default scheduled command is `/gsd:resume-work` so HANDOFF.json restores context automatically when the future session opens. Use case: hitting a usage cap, pausing for the day, or queuing a phase to run during off-peak quota windows (quick task `260427-rat`).
- **README "Added features beyond upstream" section** — surfaces plugin-only features above the fold in a single scannable table: scheduled resume, auto-resume across `/compact`, mid-session checkpoints, plugin-version churn fallback, drift detection, 92% token reduction, plugin-local workflow bodies, standardized continuation prompts, and cross-session memory. Replaces buried context in the deep-dive comparison tables for fresh visitors.

### Changed
- **README slash-command count**: 81 → 82 (added `resume-at`).

## [2.38.7] - 2026-04-25  (based on upstream GSD 1.38.3)

Plugin-only patch — closes a real read-heavy-session checkpoint gap surfaced by a usage-cap incident, plus a fuller README comparison vs upstream.

### Fixed
- **PostToolUse periodic checkpoint now covers read-heavy research sessions.** Yesterday's matcher (`Bash|Edit|Write|MultiEdit|NotebookEdit`) only fired on file-mutating tool calls. A real research-phase session in another project hit a usage cap with the last checkpoint written 18 minutes earlier — those 18 minutes were almost entirely `Read`, `Grep`, `Glob`, `WebFetch` calls. None in the matcher → PostToolUse never fired → no checkpoint. Matcher broadened to `Bash|Edit|Write|MultiEdit|NotebookEdit|Read|Grep|Glob|WebFetch|WebSearch`. Combined with the existing 60s mtime throttle, write rate stays bounded (≤1/min regardless of how often the hook fires). Smoke-tested under burst load (5 rapid reads → 1 write). Token cost: zero — verified in CC source that PostToolUse hook output is never injected into model context (quick task `260425-rgw`, commit `7497cc6`).

### Changed
- **README "What changed from upstream GSD"** expanded from a single 6-row table to four grouped tables — Install + runtime architecture, Session continuity, Drift resilience, Plugin-environment robustness. Surfaces the v1.1, v1.2, and v2.38.x improvements that previously weren't documented as user-facing differences.

## [2.38.6] - 2026-04-25  (based on upstream GSD 1.38.3)

Plugin-only patch — closes the largest deferred drift category from v1.2 Phase 7.

### Fixed
- **Workflow `@`-includes now resolve.** Skills delegate to operational logic via `@`-include of workflow body files. Previously these used the legacy non-plugin install path (`@~/.claude/get-shit-done/workflows/<name>.md`), which doesn't exist for plugin users — visible to users as a "Falling back to legacy workflow file" graceful-degradation message and silently lost workflow content. v1.2's file-layout detector quantified the impact at 71 dangling refs (Category B) and explicitly deferred the fix as structural. This release ships the fix in two moves:
  - **Plugin-local `workflows/` dir** — 78 workflow markdown files copied from upstream `get-shit-done/workflows/` into the plugin tree, namespace-rewritten to colon-form commands.
  - **Path rewrite to `${CLAUDE_PLUGIN_ROOT}` form** — 270 `@`-include rewrites across 99 files: `@~/.claude/get-shit-done/<sub>` → `@${CLAUDE_PLUGIN_ROOT}/<sub>` for `workflows/`, `references/`, `templates/`, `contexts/`. Claude Code's plugin loader substitutes `${CLAUDE_PLUGIN_ROOT}` in skill/agent content (verified via `_research/claude-code-internals/utils/plugins/pluginOptionsStorage.ts`); at runtime the variable expands to the version-stamped install path so the include resolves to the real plugin file.

  Net: **genuinely-missing dangling refs go from 71 → 0**. Skills now load their workflow bodies as intended (quick task `260425-wfd`).

### Changed
- **`bin/maintenance/check-file-layout.cjs`** detector extended with a third reference pattern for `@${CLAUDE_PLUGIN_ROOT}/<sub>` so the new plugin-local form is validated and future drift in it is caught.
- **`tests/drift-baseline.json`** regenerated: was `109 / 38 / 71` (total / repairable / missing); now `122 / 122 / 0`. Total goes UP because the detector now catches the new resolvable refs; missing goes to ZERO.
- **`.planning/PROJECT.md` "After each upstream GSD sync" checklist** step 1 now includes copying `get-shit-done/workflows/` into `workflows/` so future syncs keep workflow bodies in lockstep with upstream.
- **`README.md` "What GSD Plugin provides"** lists the new `78 workflow bodies` entry.

## [2.38.5] - 2026-04-25  (based on upstream GSD 1.38.3)

Plugin-only patch — two follow-ups to v1.2's session-continuity work, plus an audit-doc fix.

### Added
- **PostToolUse periodic checkpoint** — bridges Claude Code's *microcompact* gap. CC has two compaction paths (verified in `_research/claude-code-internals/services/compact/`): full `compactConversation` (fires PreCompact → plugin checkpoints) and `microcompactMessages` (per-turn lossy GC of stale tool outputs; **does NOT fire PreCompact**, no event hookable). New `post-tool-use` handler in `bin/gsd-tools.cjs` writes a fresh `HANDOFF.json` after any file-mutating tool call (matcher: `Bash|Edit|Write|MultiEdit|NotebookEdit`), throttled by HANDOFF.json mtime to at most once per 60s. New `source: "auto-postool"` value in the schema enum. Net: `HANDOFF.json` is at most ~60s stale during an active session regardless of which compaction path ran (quick task `260425-mct`).
- **`/clear` continuation hints surfaced at end-of-flow boundaries** — six terminal skills (`execute-phase`, `complete-milestone`, `verify-work`, `quick`, `plan-phase`, `ship`) now emit a `## ▶ Next Up` continuation block following `references/continuation-format.md` when the workflow concludes. Each block includes the standard `` `/clear` then [next-command] `` pattern plus a parenthetical explaining that `/clear` is safe (resume-work restores from HANDOFF.json since v1.1's session continuity work). Closes the dormant-template gap — `references/continuation-format.md` was rich but unused (quick task `260425-clr`).

### Changed
- **`bin/lib/checkpoint.cjs`** — `generateCheckpoint` accepts `auto-postool` as a third source value; status mapping treats both `auto-compact` and `auto-postool` as `auto-checkpoint`. Doc comment updated.
- **`schema/handoff-v1.json`** — `source` enum extended from `["auto-compact", "manual-pause"]` to `["auto-compact", "manual-pause", "auto-postool"]` with a `$comment` describing each value.
- **`hooks/hooks.json`** — PostToolUse matcher: `Bash` → `Bash|Edit|Write|MultiEdit|NotebookEdit`.
- **`references/continuation-format.md`** — top-of-file safety footer documents that `/clear` is safe since v1.1's session-continuity work; gives the standard "/clear is safe" parenthetical wording as a single source of truth.

### Fixed
- **`.planning/AUDIT-v1.2.md` self-collision** — the v1.2 milestone audit's own "Plan self-collision" lesson contained a literal dash-form `/gsd-<real-skill-name>` example, tripping the namespace drift detector. Rephrased to a generic placeholder.

## [2.38.4] - 2026-04-24  (based on upstream GSD 1.38.3)

v1.2 Upstream Resilience shipment. Full context in [milestones/v1.2-ROADMAP.md](.planning/milestones/v1.2-ROADMAP.md).

### Added
- **Unified drift check orchestrator** — `bin/maintenance/check-drift.cjs` runs the file-layout, HANDOFF schema, and namespace drift detectors in sequence and reports a consolidated verdict. Intended for local dev loops and post-upstream-sync verification. Offline-deterministic (upstream-schema detector kept separate per v1.2 Phase 9 design). Closes DRIFT-03 (v1.2 Phase 9).
- **README feature tour** for session continuity and drift resilience — new `## Session continuity + drift resilience` section. Two-paragraph prose describing the `/compact` round-trip (PreCompact hook → HANDOFF.json → SessionStart auto-resume → handoff cleanup) and the three-detector CI gate with ratchet baselines plus the post-sync upstream-schema detector. Closes DOCS-01 (v1.2 Phase 9).
- **`CHANGELOG.md`** — this file. Keep-a-Changelog format with plugin-vs-upstream version distinction in section headers. Closes DOCS-02 (v1.2 Phase 9).

### Changed
- **`.planning/PROJECT.md` post-sync checklist** — formalized nine-step sequence including a dedicated CHANGELOG update step, the unified `check-drift.cjs` gate ("must exit 0 before declaring sync complete"), and the separate `check-upstream-schema.cjs` step for upstream schema drift. Closes MAINT-01 (v1.2 Phase 9).
- **README reorganized for new-user-first flow** — install / quick start / updating / maintenance scripts now run contiguously at the top; upstream-user migration content consolidated into a trailing `## For users of upstream GSD` umbrella; versioning section demoted from top to meta. No content deletions (quick task 260421-rnu).

### Fixed
- **Skill command-ID duplication** — renamed all 81 skill directories from `skills/gsd-<name>/` → `skills/<name>/`. Previously Claude Code derived command IDs from the directory basename and prepended the plugin name (`gsd`), producing `/gsd:gsd-<name>` while the tab-completion menu displayed `/gsd:<name>` (from the frontmatter `name:` field). Dir rename unifies display and inserted forms. Also aligns plugin layout with upstream's `commands/gsd/<name>.md` structure — future syncs map 1:1 without a basename-rewriting step (quick task 260424-srn).

## [2.38.3] - 2026-04-21  (based on upstream GSD 1.38.3)

### Added
- **File-layout drift detector** (`bin/maintenance/check-file-layout.cjs`) — scans plugin content for dangling `@~/.claude/get-shit-done/*` references, classifies as repairable (has plugin counterpart) vs genuinely missing, compares counts against `tests/drift-baseline.json` ratchet, exits 0/1/2 per maintenance convention. Runs in CI on every push and pull request (first job of `.github/workflows/check-drift.yml`). Closes DRIFT-01 and the file-layout portion of DRIFT-02 (Phase 7).
- **Committed HANDOFF schema baseline** (`schema/handoff-v1.json`) — JSON Schema draft-07 describing the 19-field HANDOFF.json contract (17 required upstream-compat fields + 2 optional plugin-only fields). Fixture at `schema/fixtures/handoff-sample.json`. Closes SCHEMA-01 (Phase 8).
- **HANDOFF schema validator** (`bin/maintenance/check-handoff-schema.cjs`) — runs `writeCheckpoint()` in an isolated tmp dir and validates the generated HANDOFF.json against the committed schema via ajv. Cleans up tmp dir in a `finally{}` block (never touches real `.planning/HANDOFF.json`). Runs in CI as the second job of `.github/workflows/check-drift.yml`. Closes SCHEMA-02 (Phase 8).
- **Upstream schema drift detector** (`bin/maintenance/check-upstream-schema.cjs`) — downloads or uses a cached upstream GSD release tarball, extracts the declared `/gsd:pause-work` field list from `workflows/pause-work.md`, and diffs against the committed schema. Not in CI (network-dependent; post-sync-only). Set `UPSTREAM_VERSION=v1.x.y` to target a specific release. Closes SCHEMA-03 (Phase 8).
- **Frontier mode for `/gsd:sketch` and `/gsd:spike`** — running either command with no argument (or `frontier`) now analyzes the existing sketch/spike landscape and proposes consistency/frontier targets instead of requiring an explicit idea (from upstream 1.38.3).
- **Extended tool access** for sketches and spikes — both skills now include `WebSearch`, `WebFetch`, and context7 `resolve-library-id` / `query-docs` in allowed-tools, grounding experiments in real API surfaces (from upstream 1.38.3).
- **Second CI job** in `.github/workflows/check-drift.yml` — handoff-schema runs in parallel to file-layout on a separate ubuntu-latest runner with `cache: npm` + `npm ci`. Either regression fails the workflow independently (Phase 8).
- **`ajv` + `ajv-formats` as devDependencies** — first node dev deps on the project. `node_modules/` added to `.gitignore`. `package-lock.json` committed (Phase 8).

### Fixed
- **`bin/maintenance/rewrite-command-namespace.cjs` skip pattern** — generalized from literal `v1.0-` prefix to `v\d+\.` regex so versioned milestone archives (`v1.1-phases/`, future `v1.2-phases/`, …) are preserved as-is on re-runs.

## [2.38.2] - 2026-04-20  (based on upstream GSD 1.38.1)

v1.1 Session Continuity shipment. Full context in [milestones/v1.1-ROADMAP.md](.planning/milestones/v1.1-ROADMAP.md).

### Added
- **Session continuity across `/compact`** — PreCompact hook writes `.planning/HANDOFF.json` with current phase, plan, task, and status; SessionStart hook detects the handoff on next session and auto-invokes `/gsd:resume-work` with zero user intervention. Verified end-to-end via live `/compact` UAT on 2026-04-20. Closes CKPT-01/02/03 + RESM-01/02/03 (v1.1 Phase 4).
- **CLAUDE.md `## Session Continuity` section** — hook-independent fallback trigger. Works for CLIs without hook support or when the hook is overridden. Closes BKUP-01/02 (v1.1 Phase 5).
- **Handoff lifecycle cleanup** — `deleteCheckpoint()` helper in `bin/lib/checkpoint.cjs` + `checkpoint --clear` CLI flag. `/gsd:resume-work` removes the handoff after successful resume, preventing phantom resume attempts. Closes LIFE-01 (v1.1 Phase 5).
- **Hook-command version fallback** — `hooks/hooks.json` resolves the newest cached plugin version when the baked `${CLAUDE_PLUGIN_ROOT}` path is pruned mid-session (e.g. after an upgrade). Keeps long sessions working across plugin updates (v1.1 quick task 260420-vfb).
- **Namespace normalization** — 273 `/gsd-<skill>` dash-style refs rewritten to `/gsd:<skill>` across 100 files, plus a durable maintenance script for post-sync re-runs. Closes the "Unknown command: /gsd-foo" failure mode inherited from upstream's un-namespaced command form (v1.1 quick task 260420-cns).

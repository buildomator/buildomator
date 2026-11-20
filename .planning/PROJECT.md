# GSD Performance Optimization via Claude Code Extension Points

## What This Is

A performance-optimized plugin packaging of GSD (Get Shit Done) for Claude Code, now branded **Buildomator**. Reduces per-turn token overhead by ~92%, exposes project state via MCP tools, and bundles everything into a single-install plugin with cross-session memory. As of v4.1.0 it ships two command surfaces from one source: `/bm:` (Buildomator, the primary prefix) and `/gsd:` (retained through the 4.x line, retires at v5.0). v4.9 adds a just-in-time external craft-skill catalog: domain skills proposed and trust-gated per task, injected into one agent context, never loaded at startup.

## Core Value

Reduce GSD's per-turn token overhead and agent spawn latency without breaking multi-CLI compatibility or creating fork maintenance burden.

## Requirements

### Validated

- ✓ Research confirms fork is unsustainable (~8-16+ hrs/month) — existing
- ✓ Research confirms most GSD features work fine externally — existing
- ✓ Six integration seams identified in Claude Code — existing
- ✓ `context: 'fork'` added to 15 GSD orchestrator skills — v1.0
- ✓ `.claude/agents/*.md` definitions enhanced for all 18 GSD agent types with typed capabilities — v1.0
- ✓ CLAUDE.md reduced from ~2,338 to ~174 words (~92% reduction) — v1.0
- ✓ GSD MCP server exposes project state as 6 queryable MCP resources — v1.0
- ✓ 10 MCP tools registered for workflow mutations — v1.0
- ✓ MCP server auto-starts via plugin manifest for existing and new projects — v1.0
- ✓ Phase outcomes and key decisions written to Claude Code memdir — v1.0
- ✓ Project context auto-recalled across sessions via memdir pipeline — v1.0
- ✓ GSD packaged as Claude Code plugin (60 skills, 21 agents, MCP, hooks) — v1.0
- ✓ Single-step install via `claude plugin install gsd` — v1.0
- ✓ PreCompact hook saves HANDOFF.json checkpoint via shared `generateCheckpoint`/`writeCheckpoint` library — v1.1 Phase 4
- ✓ SessionStart hook detects HANDOFF.json and injects auto-resume system message (startup/compact only, skips clear/resume) — v1.1 Phase 4
- ✓ CLAUDE.md `## Session Continuity` section provides hook-independent backup trigger — v1.1 Phase 5
- ✓ `/gsd:resume-work` clears HANDOFF.json after successful resume via `deleteCheckpoint()` + `checkpoint --clear` CLI — v1.1 Phase 5
- ✓ Hook commands fall back to newest cached plugin version when baked `${CLAUDE_PLUGIN_ROOT}` is pruned — v1.1 quick task 260420-vfb
- ✓ Plugin-side `/gsd-<skill>` references normalized to `/gsd:<skill>` with durable maintenance script for post-sync re-runs — v1.1 quick task 260420-cns

- ✓ File-layout drift detector catches dangling `@~/.claude/...` references before they ship — v1.2 Phase 7
- ✓ Drift detectors (file-layout, schema, namespace) run in CI and hard-fail on detected drift — v1.2 Phases 7+8+9
- ✓ Committed HANDOFF schema baseline; `writeCheckpoint()` output validates in CI — v1.2 Phase 8
- ✓ Post-upstream-sync check compares upstream `pause-work` output vs plugin schema — v1.2 Phase 8
- ✓ Unified `bin/maintenance/check-drift.cjs` umbrella runs every detector in one pass (v1.2 Phase 9). Now five: file-layout, HANDOFF schema, namespace drift, version alignment, and the SKILL.md conformance ratchet added in v4.9 Phase 18. The jargon and prose gates stay out on purpose, being prose ratchets rather than drift detectors.
- ✓ README `## Session continuity + drift resilience` feature tour — v1.2 Phase 9
- ✓ CHANGELOG.md scaffold tracking plugin vs upstream versions — v1.2 Phase 9
- ✓ PROJECT.md post-sync checklist formalized to 9 steps with drift-check gate — v1.2 Phase 9
- ✓ Skill directories renamed `skills/gsd-<name>/` → `skills/<name>/` — fixed duplicated `/gsd:gsd-<skill>` prefix in tab completion — v1.2 quick task 260424-srn
- ✓ PostToolUse periodic checkpoint bridges Claude Code's microcompact gap — file-mutation tool calls trigger a fresh HANDOFF write (throttled to once per 60s) so resume reflects recent state even when only microcompact (not PreCompact) has run — quick task 260425-mct

- ✓ Convention and architectural conformance gate: pattern-mapper Conventions section + code-review convention/verb-vs-body/architectural-split checks, zero new runtime dep (CONV-01..04) — v4.0.0 (Phase 10)
- ✓ Native drift detection: MinHash+LCS structural-dup, phantom/placeholder, and conventions reuse via `verify drift`; ranked `/gsd:scan --drift`; opt-in warn-first audit-milestone integrity gate; committed auditable allowlist + `.vibedriftignore` (DRIFT-02..05) — v4.0.0 (Phase 11)
- ✓ VibeDrift adopted as a second upstream: heuristics ported natively (pinned v0.14.0 baseline), repo watched, never invoked at runtime (DRIFT-01) — v4.0.0 (Phase 11)
- ✓ Agent Skills spec adopted as the fifth idea-only upstream (agentskills.io, agentskills/agentskills, npm skills-ref, skills.sh): the plugin's own skills are validated by a native subset in `bin/maintenance/check-skill-conformance.cjs` (count ceiling 90, description ratchet), the spec and its reference linter are watched by `bin/check-agentskills-release.sh` (npm skills-ref version authoritative, GitHub commit sha best-effort), never vendored, never invoked at runtime; `skills-ref validate` is available only as an opt-in, version-pinned (`skills-ref@0.1.5`) check for untrusted external catalog candidates (CAT-07, CAT-08), v4.9 (Phase 18)
- ✓ Weekly plugin self-update watch + CJS/SDK config-schema parity guard — v4.0.0

- ✓ One build step generates both `bm` and `gsd` packages from one source, version single-sourced, byte-level drift gate (BUILD-01..03) — v4.1.0 (Phase 12)
- ✓ `/bm:` plugin live with full command parity and identical agents, hooks, and MCP surface (BM-01..03) — v4.1.0 (Phase 13)
- ✓ `/gsd:*` unaffected; both plugins coexist without hook double-fire or state corruption; on-use `/bm:`+v5.0 deprecation nudge (COMPAT-01..04) — v4.1.0 (Phase 14)
- ✓ Buildomator identity across README/manifests/marketplace, buildomator.com wired, CHANGELOG migration + v5.0 (2026-10-01) retirement story (BRAND-01..03) — v4.1.0 (Phase 15)

- ✓ Just-in-time craft-skill catalog (metadata + pins only; SEO + DuckDB seeds), CJS/SDK twin readers, closed 18-key schema + no-vendoring tests (CAT-01), v4.9 (Phase 16)
- ✓ Two-axis trust gate: safety (publisher allowlist, full-sha pin, https, bundled-scripts review-or-ban) plus an SPDX license classifier, both twins, parity-tested, one-time human approve, never model-vouched (CAT-03, CAT-04), v4.9 (Phase 16)
- ✓ Scoped insertion into one agent type via agent_skills + trusted_global_roots with a .planning pin record, ephemeral by default and sticky by opt-in, never at startup (CAT-05), v4.9 (Phase 16)
- ✓ Propose-on-fit wired into discuss-phase (record), quick (interactive accept/insert/release) and autonomous (allow-gated auto-insert); document deliverables route to Claude Code built-in doc skills (CAT-02, CAT-06), v4.9 (Phase 17)
- ✓ SKILL.md conformance gate over the plugin's own 86 skills (count ceiling + description ratchet, loud-fail) in pre-commit + CI (CAT-08), v4.9 (Phase 18)

- [x] Decision reconciliation guard: a decision that clearly contradicts a CLAUDE.md or PROJECT.md rule rewrites that rule in place and commits it on its own; an ambiguous one and every session-start case ask first; mechanical candidate retrieval runs no model, a content-hash ledger stops repeat asks, and a safety gate refuses ROADMAP.md, STATE.md, the global CLAUDE.md and auto-managed blocks (RECON-01 through RECON-07), v5.1 (Phase 19)

- ✓ Every workflow file reading two or more gate keys fetches them in one `check.config-gates` call instead of one call per key: 24 live `config-get` invocations became 8 across seven files, a net removal of 16 spawns, with no value or default changing except a recorded `auto_advance` decision; the composite honors the active workstream; `tests/config-gates-adoption.test.cjs` proves it in CI (CALL-01, CALL-02, CALL-03, TWIN-02), v5.2 (Phase 20)

### Active

Next milestone being defined. Nothing active until its requirements are scoped.

Deferred (carried to ROADMAP `## Backlog`): LIFE-02, LIFE-03, BEHAVIOR-01, UPST-03/04, COMPAT-06 (SessionStart first-event TOCTOU). Also deferred: `allowed-tools` on verification skills, tool restriction profiles. Field-projected query output is parked by measurement, not by preference: the original "halves the init bundles" estimate came from a source checkout where `agents_installed:false` padded `missing_agents` with all 33 agent names (38% of the bundle); through the installed plugin the bundle is mostly load-bearing and the win is 15 to 20% at full cross-consumer audit risk. (COMPAT-05 resolved 2026-07-14 via quick 260714-coq.)

### Out of Scope

- Forking Claude Code — research proved unsustainable for solo maintainer
- Modifying Claude Code source — use public extension points only
- Progress UI integration — requires internal API access, low value vs effort
- Coordinator mode integration — feature-gated, wait for public API
- WorkflowTool registration — feature-gated, wait for public API
- Offline mode — real-time context is core value

## Current State

**Shipped (closed 2026-11-20, not released):** v5.2 Token-lean `bm-sdk query` (Phase 20 only). Phase 20 Adopt the composite that already exists completed 2026-11-14 (6 plans, 3 waves). The seven files that read two or more keys `check.config-gates` already exposes now fetch them in one call: 24 live per-key `config-get` invocations became 8 composite fetches (`plan-phase.md` 8 to 2, and `autonomous.md`, `execute-phase.md`, `code-review.md`, `verify-work.md`, `quick.md` and `agents/bm-executor.md` to 1 each), a net removal of 16 spawns. `check.config-gates` also now honors the active workstream, so a `GSD_WORKSTREAM` user keeps workstream-scoped values instead of root-config ones. One default changed on purpose and is recorded in `20-ADOPTION-RECORD.md`: an absent `workflow.auto_advance` resolves to `true` (the composite default) rather than the `false` the executor's inline fallback produced, per the decision of 2026-11-14. `tests/config-gates-adoption.test.cjs` is the mechanical proof of CALL-01 through CALL-03 and runs in CI. Verification scored 5/5 roadmap criteria with one minor non-goal gap parked as CALL-04, which was resolved on 2026-11-16.

The milestone closed at one phase on measurement rather than fatigue. Block locality (a shell variable does not survive between Bash invocations, so a config read can only collapse if it shares a fenced block with another read) caps the remaining collapse at about 9 calls, 8 of them inside `/bm:review`. SURF-01's 26 target sites sit in 25 separate fenced blocks, so 24 of them are one-call-for-one-call swaps that Phase 20's own CALL-03 forbids, while adding roughly 50 tokens to all 9 existing fetches on every run. Phases 21 and 22 were dropped to Backlog as SURF-01/02/03, MEAS-01/02 and TWIN-01. No release tag was cut; the manifests stay at 5.1.0 and these changes batch into the next release. Full v5.2 details: [milestones/v5.2-ROADMAP.md](milestones/v5.2-ROADMAP.md).

Four correctness bugs were found and fixed during close-out, each measured rather than inferred: `check.auto-mode` read string booleans through `Boolean("false")` and ignored the workstream; both `jq` gate extractions flipped a configured `false` to `true` without jq installed; `workflows/fast.md` could never write its STATE.md row; and `git add` under a gitignored `.planning/` silently staged nothing for new files, which left `bm-sdk query commit` unable to commit anything in this repo while still exiting 0.

Two reported findings were corrected rather than acted on, and both corrections matter for how future reports are read. The `check.config-gates` workstream fix was never inert: only the installed `gsd/5.1.0` binary on PATH predates it, proven by running the repo build and the installed binary side by side on one fixture. A grep hit inside a 6,000-line bundle is not a call site. And the two composites never disagreed on the `auto_advance` default, because `mergeDefaults` injects `CONFIG_DEFAULTS.workflow.auto_advance = true`, making the `?? false` dead code; the real asymmetry is that a single-key `config-get` of an unset key exits non-zero with "Key not found" and hands the caller's inline fallback the decision, while every composite returns the declared default. Remaining residual: the twelve single-site files are deliberately untouched.

**Shipped (released as plugin v5.1.0 on 2026-11-04):** v5.1 Decision Reconciliation Guard (Phase 19). the no-model reconcile engine ships in both the CJS and SDK twins (decision-log reader, same-topic candidate retrieval, content-hash ledger, merge-preserving pending record, target-doc safety gate), plus the agent-procedure reference. Capture-time attaches a reconcile directive so a clear contradiction is rewritten in place and committed on its own with a notice; ambiguous and session-start cases route to one shared pending record and always ask, via the SessionStart sweep hook and the on-demand `/reconcile` skill. `dist/bm` is regenerated, `build-bm --check` passes on a clean tree, and a `reconcile-guard` CI job runs the reconcile unit, parity and drift checks. RECON-01 through RECON-07 verified at the mechanical and wiring level; the three agent-driven behaviors await a human UAT run (19-HUMAN-UAT.md). Human UAT ran 3 of 3 pass on 2026-11-04 (19-HUMAN-UAT.md), and the milestone was released as plugin v5.1.0 (tag `v5.1.0`) the same day. Two residuals carried forward: the session-start sweep is noisy on same-topic restatements (13 flagged on this repo, most of them refinements rather than contradictions), and `state.add-decision` still injects an em-dash into decision text. Full v5.1 details: [milestones/v5.1-ROADMAP.md](milestones/v5.1-ROADMAP.md).

**Shipped (released as plugin v4.9.2 on 2026-10-14):** v4.9 Craft Skill Catalog (Phases 16-18). Buildomator can now reach external domain-craft skills just in time: a curated catalog holds metadata and pinned commits only (SEO, DuckDB), a two-axis trust gate (safety plus SPDX license) and a one-time human approve gate insertion, and an accepted skill is scoped into exactly one agent type via `agent_skills` + `trusted_global_roots` (ephemeral by default, sticky opt-in), never loaded at startup and never vendored (Phase 16). Propose-on-fit surfaces a candidate when a phase or quick-task scope matches a trigger, wired into discuss-phase, quick, and autonomous; document deliverables route to the built-in doc skills (Phase 17). The plugin's own 86 skills are held to a SKILL.md conformance gate (count ceiling plus description ratchet) in pre-commit and CI, the Agent Skills spec is tracked as a fifth idea-only upstream, and `skills-ref validate` is an opt-in pinned check for untrusted external candidates (Phase 18). CAT-01 through CAT-08 delivered. The work landed additively after the v4.9.1 tag and shipped as plugin v4.9.2 on 2026-10-14, carrying the catalog plus the ship verification-freshness warning. Full v4.9 details: [milestones/v4.9-ROADMAP.md](milestones/v4.9-ROADMAP.md).

**Shipped:** v4.1 Buildomator Rebrand, released as plugin **v4.1.0** (2026-07-14, GitHub release marked latest). The project is now Buildomator with a `/bm:` command surface added additively: one `bin/build-bm.cjs` step generates the committed `dist/bm` package from the tracked gsd source under a byte-level drift gate (Phase 12), `/bm:` has full command/agent/hook/MCP parity (Phase 13), the two plugins coexist without hook double-fire or state corruption and `/gsd:*` is untouched with an on-use v5.0 nudge (Phase 14), and Buildomator identity plus buildomator.com and the 2026-10-01 `/gsd:` retirement story are wired across README, manifests, marketplace, and CHANGELOG (Phase 15). BUILD/BM/COMPAT/BRAND requirements validated; two minor non-blocking coexistence gaps parked (COMPAT-05, COMPAT-06). Also folded in the PR #23 argument-hint YAML quoting fix (thejesh23). Full v4.1 details: [milestones/v4.1-ROADMAP.md](milestones/v4.1-ROADMAP.md).

**Shipped:** v1.3 Consistency & Code-Integrity Safeguards, released as plugin **v4.0.0** (2026-06-27). Phase 10 delivered the convention conformance gate (`bin/lib/conventions.cjs` + `verify conventions` + pattern-mapper/code-review wiring, CONV-01..04). Phase 11 delivered native drift detection (`semantic-dup` + `phantom-scaffolding` + `drift-allowlist` composed via `verify drift`), `/gsd:scan --drift`, the opt-in warn-first audit-milestone integrity gate, and VibeDrift adopted as a second upstream (heuristics ported natively, never invoked at runtime). DRIFT-01..05 validated; both phases nyquist-compliant. v4.0.0 also moved the plugin to its own version line (decoupled from the gsd-core `+2` scheme). Full v1.3 details: [milestones/v1.3-ROADMAP.md](milestones/v1.3-ROADMAP.md).

**Shipped:** v1.2 Upstream Resilience — 2026-04-24. Three detectors now run in CI on every push (file-layout, HANDOFF schema, namespace drift), each with a committed ratchet baseline that hard-fails on regression. Unified `check-drift.cjs` orchestrator + post-sync upstream-schema detector close the loop. Plus a skill-directory rename that fixed a duplicated-prefix UX bug in tab completion. Full v1.2 details: [milestones/v1.2-ROADMAP.md](milestones/v1.2-ROADMAP.md).

**Previously shipped:** v1.1 Session Continuity (2026-04-20) — checkpoint/resume across `/compact`; details: [milestones/v1.1-ROADMAP.md](milestones/v1.1-ROADMAP.md). v1.0 MVP (2026-04-06) — plugin packaging + MCP + memory; details: [milestones/v1.0-ROADMAP.md](milestones/v1.0-ROADMAP.md).

## Current Milestone: v5.3 Plugin and Skill Ecosystem Catalog

**Goal:** Track the Claude Code plugin ecosystem as a new upstream, scanned weekly into a categorized index, so Buildomator can propose an apt plugin or skill at the moment it is relevant without carrying the catalog in context.

**Target features:**
- The plugin ecosystem adopted as a new idea-only upstream with a weekly scan, alongside the existing watchers (gsd-core, VibeDrift, Superpowers, the workspace.json spec, the Agent Skills spec). Never vendored, never loaded at startup.
- A committed, categorized index of what each plugin actually does, derived from its manifest and components rather than its description text.
- `anthropics/knowledge-work-plugins` indexed as a curated source, and its skills assessed for inclusion in the existing craft-skill catalog. Measured in a clone on 2026-11-20, not taken from its README: 18 plugin directories, 123 marketplace entries, and 252 `SKILL.md` files. The README's "11 plugins" is stale, and its claim that every component is markdown and JSON with no code is false: 26 script files exist, 25 of them in `bio-research` and 1 in `data`, so those two trip the catalog's `bundles_scripts` review-or-ban flag while the other 16 plugins are genuinely script-free. The directly relevant one is `engineering`, whose 10 skills (architecture, code-review, debug, deploy-checklist, documentation, incident-response, standup, system-design, tech-debt, testing-strategy) map onto roles this project already has agents for.
- A pass over upstream skills for ones worth adopting or updating, so the catalog's 13 entries stay current rather than frozen at their pinned commits. Scope decided 2026-11-20: re-pins only, no new skills, because 87 of a hard 90 skill slots are used and the gate warns from 88.
- Job-function domains the index must cover, not just coding: sales, support, legal, finance, marketing, operations, HR, data, design, and social media management. Measured 2026-11-20: 64 community entries match social-media keywords, though most are vendor MCP connectors needing credentials and remote servers, so they are listed on request rather than proposed proactively. `knowledge-work-plugins` covers this ground with its `marketing` plugin (8 skills, one of which is its own `seo-audit`, colliding with the catalog's existing pinned `seo-audit` from a different publisher).
- Propose-on-fit extended to plugins: a suggestion surfaces only when the task at hand matches a trigger, trust-gated, shown with publisher and license, and never auto-installed.
- Token overhead stays near zero by construction: nothing at startup, a deterministic pre-filter before any catalog read, and the index read only on a hit. The v5.2 lesson applies directly, since the cost is the call.

**Scope decided after research (2026-11-20).** The index is a curated cap of 250 entries: roughly 60 for coding work and roughly 190 across the other job functions above. This is a deliberate widening of the researcher's recommended 60, because Buildomator's usefulness is not limited to software tasks. The full-ecosystem index of about 2,462 entries is explicitly not built: no entry anywhere declares a license and 93 percent carry no category, so it would be metadata authorship for about 2,300 rows at 4.79 MB. Skills: re-pins only, no additions. Full reasoning and the scope ladder are in `.planning/research/SUMMARY.md` section 4.

**Open question that research has now settled (kept for the record).** There is no single authoritative registry. Counts found on 2026-11-20 range from 13 (the bundled marketplace file) to 315 from 147 publishers (an undated report on the official directory) to 31,904 across all marketplaces (a third-party aggregator); the figure of 532 free plugins that prompted this milestone matches none of them. Worse, the obvious scan target is being withdrawn from under the use case: `anthropics/claude-plugins-official` does carry a machine-readable `.claude-plugin/marketplace.json` with a `category` field already, but third-party submissions moved to `claude.ai/directory/manage` and that file is being phased out until it covers only Anthropic's own plugins. A scan with an undefined source of truth produces a number that means nothing, so the source of truth is requirement zero.

**Why this fits what already exists.** The v4.9 craft-skill catalog is the same architecture: committed metadata and pinned commits only, a two-axis trust gate (safety plus SPDX license), a one-time human approve, scoped injection into exactly one agent type, ephemeral by default, never vendored, never at startup. The catalog currently holds 13 skills from 8 publishers, none of them Anthropic, so a curated Anthropic source would be its first vendor-official publisher. One difference drives the trust work: a skill contributes prose, while a plugin ships hooks and MCP servers that execute, so `bundles_scripts` review-or-ban and the publisher allowlist carry far more weight here than they did for skills.

**Standing context for whatever comes next:**
- Repo + cache id stay `gsd-plugin`, so no `CLAUDE_PLUGIN_ROOT` or hook-path breakage. Full repo/cache rename still deferred (high-risk lever).
- Backward-compat: `/gsd:*` still works. The retirement once targeted at v5.0 is deferred; both prefixes ship from one source, and `gsd-sdk` remains a working alias for `bm-sdk`.
- Single version line: the milestone number tracks the plugin minor (see Key Decisions). v5.2 closed without a release, so its changes batch into the next release cut.

Carried backlog (see ROADMAP `## Backlog`):
- **LIFE-02**: staleness threshold detection for HANDOFF.json
- **LIFE-03**: dedicated `/bm:checkpoint` skill (optional polish; manual path already works)
- **BEHAVIOR-01**: integration tests for upstream skill behavior drift (needs integration-test infra). Directly relevant to this milestone, since an indexed plugin can change behavior under a stable name.
- **UPST-03/04**: upstream PR packaging (blocked on upstream-direction review)
- **COMPAT-06**: SessionStart first-event TOCTOU, the one remaining minor non-blocking coexistence residual parked from Phase 14 (COMPAT-05 resolved 2026-07-14 via quick 260714-coq)
- **SURF-01/02/03, MEAS-01/02, TWIN-01**: rehomed from the dropped v5.2 Phases 21 and 22 on measurement
- **WS-01**: 15 `loadConfig(projectDir)` sites in the SDK query handlers that ignore the active workstream

## Context

Shipped v1.0 with 3 phases, 10 plans, 27 tasks over 7 days (2026-04-01 → 2026-04-06).
Shipped v1.1 with 2 phases, 5 plans, plus 4 structurally related quick tasks over 9 days (2026-04-11 → 2026-04-20).
Shipped v1.2 with 3 phases, 3 plans, 14 tasks, plus 3 structurally related quick tasks over 5 days (2026-04-20 → 2026-04-24).
Shipped v4.1 with 4 phases, 16 plans, 26 tasks (2026-07-04 → 2026-07-14); released as plugin v4.1.0. Added the generated `dist/bm` Buildomator package alongside the gsd source.
Shipped v4.9 with 3 phases, 15 plans, 37 tasks (2026-10-05 to 2026-10-12): the just-in-time craft-skill catalog, the two-axis trust gate, propose-on-fit, and the SKILL.md conformance gate. Released as plugin v4.9.2 on 2026-10-14.
Tech stack: Node.js CJS (bin/lib), MCP server (stdio JSON-RPC), Claude Code plugin system.
~14k LOC in bin/*.cjs, ~573 LOC MCP server, 86 self-contained skill files (~21k LOC).
Published as [buildomator/buildomator](https://github.com/buildomator/buildomator) on GitHub.
Based on the [GSD](https://github.com/open-gsd/gsd-core) base tree by TÂCHES (Lex Christopherson), now community-maintained at open-gsd; selectively cherry-picked from the gsd-core 1.x line. As of v4.0.0 the plugin tracks its own version line.

## Constraints

- **No fork**: Use only public extension points
- **Solo maintainer**: Must be maintainable by one person
- **Multi-CLI compat**: GSD also works with other AI CLIs — improvements should be additive, not breaking
- **Update resilience**: Must survive Claude Code monthly updates
- **Measurable**: Token savings must be quantified before and after

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| No fork | 8-16+ hrs/month maintenance, security risk, solo dev | ✓ Good |
| Extension points only | HIGH stability, no upstream coupling | ✓ Good |
| MCP server over prompt injection | Structured tools > token-heavy context | ✓ Good — 6 resources + 10 tools via @modelcontextprotocol/sdk |
| CLAUDE_PLUGIN_ROOT env var | Plugin path resolution with dev-mode fallback | ✓ Good — clean separation of installed vs development paths |
| Self-contained skills | Embedded workflow content, no execution_context indirection | ✓ Good — zero external file reads at skill load time |
| Lightweight MCP transport | Custom stdio JSON-RPC instead of full SDK in plugin | ✓ Good — reduces dependency footprint |
| memdir project-type memories | Lean phase memories with Why:/How to apply: structure | ✓ Good — auto-recalled by Claude Code's existing pipeline |
| Plugin hooks via hooks/hooks.json | Auto-loaded by plugin loader, not manifest.hooks | ✓ Good — avoids duplicate registration |
| VibeDrift as a second upstream (native port, never run) | Keep drift detection 100% native/zero-dep while still learning from VibeDrift heuristics | ✓ Good — DRIFT-01; ops-only release watch, nothing on the runtime path (v4.0.0) |
| Agent Skills spec as a fifth idea-only upstream (native subset for own skills, opt-in pinned skills-ref for external candidates) | keeps the own-skill gate offline and zero-dep like the VibeDrift port while borrowing real upstream fidelity only where third-party code is being vetted; the spec repo cuts no releases, so npm skills-ref is the authoritative watch signal | ✓ Good: CAT-07/CAT-08; ops-only watch via bin/check-agentskills-release.sh, nothing on the runtime path (v4.9) |
| Plugin on its own version line (v4.0.0) | A second upstream plus features with no upstream equivalent make a gsd-core-coupled major misleading | ✓ Good — major now signals plugin milestones; gsd-core line noted per release for provenance |
| Single version line: milestones track the plugin v4.x version (2026-06-29) | The parallel "internal v1.x" milestone line vs the real 4.x plugin version forced tracking two numbers; nothing in GSD code required it (milestone version is free-form `vX.Y`) | ✓ Good — milestone number = plugin minor (this one = v4.1 → 4.1.0); v1.0–v1.3 archives unchanged |
| Additive rebrand via a second generated plugin (v4.1) | Claude Code gives one plugin exactly one command prefix with no aliasing, so keeping `/gsd:*` alive while adding `/bm:` required shipping `bm` as a second plugin generated from the same source; retiring `/gsd:` is deferred to the v5.0 breaking major | ✓ Good — zero-disruption for existing users; `dist/bm` stays in lockstep via `bin/build-bm.cjs` + byte-level drift gate |
| Measure the call, not the read, before optimizing it (v5.2) | A `bm-sdk query` costs about 110ms per invocation (node start plus a 1.73MB bundle parse) against 0.032ms for the file read inside it, so the per-session read cache the milestone was built around would have saved 0.018 percent and zero tokens. The milestone was re-aimed mid-flight onto call elimination. | ✓ Good: withdrew a whole milestone's premise on one measurement rather than shipping it |
| Close a milestone on measurement rather than finish its planned phases (v5.2) | Block locality caps the remaining config collapse at about 9 calls, and SURF-01's 26 sites sit in 25 separate fenced blocks, so 24 of them would be one-call-for-one-call swaps that the same milestone's CALL-03 forbids while taxing all 9 existing fetches. Phases 21 and 22 were dropped to Backlog with the numbers recorded. | ✓ Good: first deliberate use of closure against the known scope asymmetry (4 phase-adding workflows against 1 phase-closing one) |
| Just-in-time external craft-skill catalog, metadata and pins only, trust-gated per task (v4.9) | Reach real domain expertise (SEO, DuckDB) with no startup token tax, no vendoring of third-party bodies, and no model self-vouching; a structural safety-plus-license gate and a one-time human approve decide insertion | ✓ Good: CAT-01 through CAT-06; injected into one agent context, ephemeral by default, never at startup |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd:transition`):
1. Requirements invalidated? -> Move to Out of Scope with reason
2. Requirements validated? -> Move to Validated with phase reference
3. New requirements emerged? -> Add to Active
4. Decisions to log? -> Add to Key Decisions
5. "What This Is" still accurate? -> Update if drifted

**After each milestone** (via `/gsd:complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state
5. Update `plugins/gsd/` in [davepoon/buildwithclaude](https://github.com/davepoon/buildwithclaude) — bump version, sync agents and skills, update README

**After each upstream GSD sync** (via `/gsd:quick`):
1. Sync `bin/lib/*.cjs` (preserve local patches in core.cjs), `bin/gsd-tools.cjs` (preserve local patches), `get-shit-done/workflows/` → `workflows/` (full copy — these are the bodies referenced by `@${CLAUDE_PLUGIN_ROOT}/workflows/<name>.md` from skills), `references/`, `templates/`, `contexts/`
2. Bump version in: `package.json`, `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`
3. **Update README.md**: bump "Based on" version line, update skill/agent counts, add/update feature descriptions for new upstream capabilities
4. Update this file's Context section (`Based on [GSD x.y.z]`)
5. **Update `CHANGELOG.md`**: add a new section at the top for the new plugin version, noting the upstream base version in trailing parens (`## [x.y.z] - YYYY-MM-DD  (based on upstream GSD a.b.c)`), with `### Added` / `### Changed` / `### Fixed` subsections summarising what the sync brings
6. Smoke-test: `node -e "require('./bin/lib/core.cjs')"` + verify local patches (resolveGsdRoot, resolveGsdDataDir, resolveGsdAsset)
7. Run `node bin/maintenance/rewrite-command-namespace.cjs` to normalize any new dash-style command refs the upstream sync introduced (`/gsd-<skill>` → `/gsd:<skill>`)
8. Run `node bin/maintenance/check-drift.cjs` — **must exit 0** before declaring the sync complete. If any detector fails, either fix the drift or (if the increase is intentional and reviewed) regenerate the relevant baseline with that detector's `--write-baseline` flag
9. **Run `UPSTREAM_VERSION=v1.x.y node bin/maintenance/check-upstream-schema.cjs`** (use the just-synced version) — must exit 0 before declaring the sync complete. If upstream added fields, decide whether to absorb them into `schema/handoff-v1.json` as optional or bump to a `handoff-v2.json` alongside

---
*Last updated: 2026-11-20: closed and archived v5.2 Token-lean `bm-sdk query` at its one shipped phase with no release tag (Phases 21 and 22 dropped to Backlog on measurement), corrected the drift-umbrella detector count from three to five, and recorded the four close-out correctness fixes plus the two re-measured findings that were withdrawn rather than acted on. Prior: 2026-11-14: Phase 20 complete, the seven multi-key callers now read gate config through one `check.config-gates` call (24 per-key calls to 8), with the `auto_advance` default change and the jq-dependency gap both recorded. Prior: 2026-11-12: closed v5.1 Decision Reconciliation Guard (released as plugin v5.1.0 on 2026-11-04, human UAT 3 of 3 pass, archived to milestones/v5.1-ROADMAP.md) and started v5.2 Token-lean `bm-sdk query`, scoped to the per-session cache for deterministic reads after the minify half was found already shipped in v4.5.0 and field projection parked by measurement. Prior: 2026-11-03 after v5.1 Phase 19 Decision Reconciliation Guard was built (reconcile engine, capture-time and session-start firing points across both twins, RECON-01..07 verified at code level, awaiting human UAT and release). Prior: 2026-10-14 after v4.9 Craft Skill Catalog shipped as plugin v4.9.2 (Phases 16-18: the just-in-time craft-skill catalog, two-axis trust gate, propose-on-fit, and the SKILL.md conformance gate; CAT-01 through CAT-08 delivered; released 2026-10-14). Prior: 2026-07-14 after the v4.1 Buildomator Rebrand milestone shipped as plugin v4.1.0 (Phases 12-15: two-plugin build foundation, the `/bm:` plugin, backward-compat coexistence, and Buildomator identity; BUILD/BM/COMPAT/BRAND validated, COMPAT-05/06 parked). Prior: 2026-07-04: Phase 12 complete. Prior: 2026-06-29: started milestone v4.1; adopted a single version line so milestones track the plugin v4.x version. Prior: 2026-06-27 after the v1.3 milestone shipped as plugin v4.0.0 (Phase 10 convention conformance gate + Phase 11 native drift detection, VibeDrift second upstream; plugin moved to its own version line). Prior: 2026-05-11 synced upstream GSD 1.41.2 (plugin v2.42.4). Bundled SDK v1.50.0-canary.0.*

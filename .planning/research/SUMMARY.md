# Project Research Summary

**Project:** Buildomator (GSD plugin), milestone v5.3 Plugin and Skill Ecosystem Catalog
**Domain:** Third-party plugin discovery and suggestion layered on the existing trust-gated craft-skill catalog
**Researched:** 2026-11-20 (every measurement below was taken on this date unless stated)
**Confidence:** MEDIUM-HIGH on facts, LOW on maintenance-cost and trigger-precision numbers

Detail lives in the four research files: STACK.md (sources, fetch and pin mechanics, Anthropic skills), FEATURES.md (categories, signals, suggestion interaction, skill adoption, re-pin table), ARCHITECTURE.md (file layout, twins, call budget), PITFALLS.md (risks and maintenance reality). This file synthesizes and does not restate them.

The v1.0-era research that previously occupied these filenames (fork versus extend feasibility, 2026-03-31) is preserved at `.planning/milestones/v1.0-research/`.

## Executive Summary

This is a discovery-and-suggestion feature on top of the shipped v4.9 craft-skill catalog, not a new product. The ecosystem it targets is large, mostly pinned by commit, and almost entirely uncategorized and unlicensed in machine-readable form. Ecosystems that do this well either enforce a closed vocabulary at the host (VS Code) or fall back on text and structural facts (npm, Homebrew, Obsidian). Claude Code enforces nothing, so the working signal is component structure (skills, hooks, MCP, bin, scripts) read at a pinned commit, not the `category` field and not the description.

The shape is: discover wide, commit narrow. A weekly, deterministic, model-free scanner reads the three Anthropic marketplace files and reports counts and deltas. Only a human-reviewed, allowlisted subset enters a committed index, stored in a file separate from the craft catalog and read only on a trigger hit, inside the existing single `craft-skill.match` call. Plugin suggestions are display-only: print the install command, never install, never write settings. Whether proactive suggestion ships at all is decided by a precision harness that replays this repo's own planning history, the same measure-first move that withdrew v5.2's premise.

The main risks are scope (a full-ecosystem index is mostly metadata authorship), a false sense of pinning (the index cannot control what Claude Code installs), executable surface (hooks and MCP run for the whole session), and a silent-failure scanner (the watcher template this repo already uses exits 0 on failure).

## 1. What is settled

**The source-of-truth question is answered. No phase should rediscover it.** There is no single registry. The machine-readable, commit-pinned universe is three GitHub marketplace files. The web directory is membership evidence only.

| Source (measured 2026-11-20) | Entries | Pin coverage | `category` set | `license` set | Notes |
|---|---|---|---|---|---|
| `anthropics/claude-plugins-community` | 2,283 | 2,273 carry a source sha | 159 (7%), 13 distinct values, `development` holds 105 of the 159 | 0 | 1,876 `url`, 400 `git-subdir`, 7 local. Read-only mirror of Anthropic's review pipeline. One researcher called this repo `claude-community`, which 404s; the real name is `claude-plugins-community`. |
| `anthropics/claude-plugins-official` | 317 | 261 of 261 remote pinned; 1 `command` source (`xcode`) unpinnable | 303 (96%) | 0 | 55 local, 163 `url`, 98 `git-subdir`. README says third-party entries are being phased out, so this file shrinks toward Anthropic-only. Has an 11-pair `renames` map. Re-pinned by bot several times a day. |
| `anthropics/knowledge-work-plugins` | 123 | all 101 remote entries pinned | 87 (none of the 22 in-repo) | 0 | Exactly 22 in-repo (`./` source), 101 relist third-party repos. 252 SKILL.md files, 26 script files (25 in `bio-research`, 1 in `data`). |
| `claude.com/plugins` and its sitemap | 539 slugs (list payload matches sitemap exactly) | none: no sha anywhere | none in payload | none | 312 declare Claude Code compatibility. `claude.ai/directory` returns a Cloudflare 403 to a plain client. No JSON API found in five probes. |

Across the three marketplace files: 2,723 entries, 2,462 distinct names. 158 source locations appear in both official and community, and 21 of the 166 shared names point at different sources. **Names are not identity. Dedupe on (repo, path, sha).**

Counts to retire, never to be quoted in a requirement or doc: 532 (reproduces nothing; the listing payload has no free-versus-paid field), 315 (not reproducible, probably 317 on an earlier date), 13 (this repo's own catalog size), 31,904 (third-party aggregator, unverifiable). Never sum the three files with the directory.

## 2. What the research changed about the milestone's premise

1. **Categories cannot be the index key.** Only 7% of community entries carry one, 105 of those 159 are the catch-all `development`, and the field is free-form. Official is better at 96% but also lumps. Derive a small internal `domain` plus factual `shape` facets (component counts, hooks, MCP, bin, scripts) and keep the source `category` as one weak input.
2. **A full index is metadata authorship, not indexing.** No entry anywhere declares a license, so license, trust verdict, domain, summary and triggers would all be authored by us. At the catalog's measured 1,944 bytes per entry, 2,462 entries project to 4.79 MB.
3. **The craft catalog is parsed at module load for every command, in both twins.** Proven, not inferred: with `GSD_CRAFT_SKILL_CATALOG` pointed at corrupt JSON, both `bm-sdk query check.config-gates` and `gsd-tools generate-slug` exit 1 with no output, while a valid catalog gives exit 0. The load sites are `bin/lib/craft-skill-catalog.cjs:281` and `sdk/src/craft-skill-catalog.ts:344`, both `const catalog = loadCraftSkillCatalog()` at module scope. The v4.9 claim "never loaded at startup" is **true for skill bodies and token cost, and false for the metadata file's robustness**. No new index may be loaded at module scope, and that file must not grow.
4. **`knowledge-work-plugins` is not a curated Anthropic source.** 22 of 123 entries are Anthropic's own in-repo plugins; 101 relist third-party repos. Its README ("11 plugins, every component markdown and JSON with no code") is stale and false: 26 script files exist. Hosting in an Anthropic marketplace confers no publisher trust. Trust attaches to the source repo owner, never to the listing marketplace.
5. **Pinning does not control what Claude Code installs.** Claude Code refreshes the marketplace before an install and uses its live entry; a sha `ref` is refused for reserved marketplace names, and official entries are bot-re-pinned daily. Only community entries carrying a sha are pin-enforced by the client. So a `reviewed_sha` is audit evidence shown honestly, and the live sha must be compared at accept time.
6. **Claude Code already ships a plugin suggester.** Marketplace entries may carry a `relevance` block (`cwd`, `cli`, `hosts`, `filesRead`, `manifestDeps`), shown only for marketplaces an administrator allowlists. Adoption: 0 of 2,723 entries. The only defensible reason for Buildomator to suggest is context the platform lacks: phase goal and requirement text. Any trigger computable from cwd, files read or CLI names duplicates the platform.
7. **Plugins cannot be injected like skills.** There is no ephemeral, one-agent, one-task analogue. Install is user or project scope, hooks and MCP run outside the sandbox, and a project-scope install reaches collaborators. So no `plugin.insert`, no approve-then-write, no `target_agents`, no `pins.json` entry. The proposal is a command for a human to run.

## 3. Where the researchers disagreed, and the call

| Question | Positions | Call and reason |
|---|---|---|
| In-repo kwp plugin count | 11 (PITFALLS, the stale README figure), 22 (ARCHITECTURE, FEATURES) | **22 in-repo marketplace entries, 101 relisted.** Re-measured by the orchestrator on 2026-11-20 by filtering `./` sources. |
| Are the kwp engineering skills worth adopting | FEATURES: poor fit, thin, overlapping (read 7 of 10). The milestone text as first written: optimistic. ARCHITECTURE: defer to an assessment phase | **Adopt none.** They are command-shaped (slash usage blocks, `@$1` arguments, dangling `CONNECTORS.md` and `~~` placeholders), 32 to 158 lines, and weaker than entries already in the catalog. Confidence MEDIUM: 3 of 10 unread. This is now moot anyway, see section 4. |
| Per-call cost of `bm-sdk query` | Project record about 110 ms; ARCHITECTURE timed 0.31 s for match and 0.75 to 0.89 s for `check.config-gates`, single runs on a loaded machine | **Quote neither in a requirement.** The design depends only on the cost being per call, not per byte, which both support. Re-measure once on a quiet machine in Phase 1 and record the method. |
| Scan failure behavior | STACK: exit 0 on network failure, matching existing watchers. PITFALLS: a data-committing scan must fail loud | **PITFALLS wins.** The existing watchers only mail a notice; this scan produces a reviewed data file. Exit non-zero on any failure, on a source shrinking more than 5%, or on an allowlisted row going missing. Use a separate workflow file so a red scan never turns `check-drift.yml` red, which was STACK's valid point. |
| Scheduling | STACK: GitHub Actions `schedule:`. ARCHITECTURE: maintainer cron plus staged diff, no new secret | **Undecided on evidence.** Default to a separate Actions workflow with `workflow_dispatch`, with the script runnable locally. Two unverified inputs decide it: whether `origin` is public (60-day auto-disable) and whether Actions may open PRs. Check both in Phase 2. |
| How components are read | STACK: blobless `git fetch` at the pinned sha plus rules. PITFALLS: use `claude plugin details` as parser of record | **Rules over the git tree for the scan; `claude plugin details` is run by the human during review of a promoted row.** The CLI is not a CI dependency. The scan must also read entry-level `mcpServers` and `strict` fields, not only `plugin.json`. |
| Community mirror freshness | FEATURES: repo pushed 2026-11-16. PITFALLS: HEAD commit 2026-11-06 is a CI change, last plugin-entry change 2026-10-13 | Not reconciled; a push time and a commit-path listing measure different things. The scanner's run record logs upstream last-changed per source. Do not claim the mirror is live or frozen. |

One correction to the brief given to the synthesizer: only PITFALLS.md proposed a numeric cap (60 rows). FEATURES.md limits what is surfaced, not what is indexed, and ARCHITECTURE.md argues the proposable subset grows with reviewer capacity without naming a number.

## 4. Scope, as decided

The maintainer settled both open scope questions on 2026-11-20, after seeing the measurements above.

**Index scope: a curated cap of 250 entries.** Roughly 60 of those relate to coding work; the remaining ~190 cover the other job functions that matter inside a company (the knowledge-work side: sales, support, legal, finance, marketing, operations, HR, data, design). This is a deliberate widening of the researcher's recommended 60, and the rationale is that Buildomator's usefulness is not limited to software tasks. At the measured 1,944 bytes per entry, 250 rows is roughly 486 KB, which is acceptable **only** in a separately loaded, lazily read file, never in the craft catalog and never at module scope (see premise 3).

**Skills scope: re-pins only, add nothing.** No new skills are adopted this milestone. The binding constraint is measured: 87 skills exist, `WARN_AT = 88` warns at `count >= 88`, and `CEILING = 90` fails at `count > 90`, so only 3 slots remain and a warning starts at the first one. Re-pins edit catalog metadata and consume no slots. This also settles the kwp engineering-skill question from section 3 without needing the unread 3 of 10.

Scope ladder for reference, smallest honest version first:

| Rank | Scope | Cost driver |
|---|---|---|
| 0 | Catalog upkeep only (the four re-pins in section 7) | Four diff reviews. No new surface, no tokens. |
| 1 | Census and watcher: a deterministic weekly delta report over the three files, no committed rows, no runtime consumer | Scanner upkeep and run-record discipline. Zero runtime cost. |
| 2 **(chosen)** | Rank 1 plus a curated, lazily loaded index capped at 250 rows (about 60 coding, about 190 other job functions), suggest-only propose-on-fit folded into the existing `craft-skill.match` call, gated by a precision harness | Human review per row, estimated at 20 to 40 minutes each and 3 to 6 hours per month at steady state (LOW confidence: an estimate, not a measurement). Plus twin parity work. The 250 cap is roughly 4x the reviewed volume the researcher sized, so the review budget is the risk to watch. |
| 3 | Rank 2 plus new skill adoption | Declined: only 3 slots remain and the candidates are weak. |
| 4 | Full committed index of all 2,462 entries | Taxonomy and license authorship for ~2,300 rows, 4.79 MB, collision and dead-source triage. Judged unsustainable for one maintainer. |
| 5 | Rank 4 plus the 539-entry web directory as a source | Everything in rank 4 plus an undocumented payload that breaks silently, with no sha or license to pin to. |

Do not expand past rank 2 without a maintenance measurement from running it for a quarter. If the precision harness fails, ship the census plus the curated index as a maintainer-facing lookup with no proactive prompt, and say so plainly.

## 5. Build order

Reconciles ARCHITECTURE's 4 phases with PITFALLS' P-A to P-E. Nothing reads the index at runtime until Phase 4, so Phases 1 to 3 cannot regress behavior.

**Phase 0 (quick tasks, outside any phase): the four re-pins.** See section 7. Independent of everything below.

### Phase 1: Decisions, schema and lazy loaders
Settles: the 250 cap and how it is enforced by a test; the coding versus other-job-function split and whether `domain` encodes it; the sunset criterion (retire the suggestion half if Claude Code suggests to non-admin terminal users by default); the identity tuple (marketplace, entry name, source owner/repo, path, sha, git tree id) with `publisher` split from `listed_via[]`; the plugin safety rule after a full read of `checkSafety`, with distinct flags for hooks by event, remote MCP, unpinned launchers such as `npx` and `uvx`, `bin/`, monitors and `command` sources; the license rule including a `service_connector` class and a per-path license read; whether the index is excluded from `dist/bm`; and whether the existing eager craft-catalog load becomes lazy (a visible change to shipped code, decided deliberately, not silently).

Delivers: `sdk/shared/plugin-sources.json`; a closed-key plugin schema and validator in both twins with no top-level load; 3 to 5 hand-reviewed seed rows and a trigger-derive step; shape and no-vendoring tests (no hook or MCP command strings stored); a corrupt-file regression test proving the new index cannot take down unrelated commands; and one quiet-machine per-call measurement.

### Phase 2: Scanner and review loop
Settles: scheduling (Actions versus cron), the rate-limit approach, whether the first real index fits the cap, and community mirror freshness.

Delivers: `bin/scan-plugin-ecosystem.cjs`, CJS only, with a header stating that no twin exists on purpose; sha-incremental fetch that never deletes (it adds, updates, or marks `unavailable_since`); `renames` applied and unrecognized source types treated as loud errors; a run record with per-source counts that fails on shrink or a missing allowlisted row; a staged candidate plus diff report outside tracked paths; a separate workflow file; known-bad fixtures proving each failure mode; and the first human-reviewed index commit.

Uses blobless `git fetch --filter=blob:none` at the pinned sha and `git ls-remote` for snapshots. No new dependency.

### Phase 3: Catalog refresh
Depends on Phase 2 only for diff machinery, and can run in parallel with Phase 4. This is the phase to trim if the milestone needs it, not Phase 4. Delivers the re-pins not already done in Phase 0, plus the optional `accessibility-a11y` re-pin after checking that the insert path resolves `references/`. No new skills.

### Phase 4: Precision harness, then propose-on-fit
Settles whether proactive plugin suggestion ships at all.

Order inside the phase matters: (a) build the harness first and replay this repo's own `.planning` phase and quick-task descriptions through the pre-filter, hand-judging every hit; (b) only then extend `craft-skill.match` in both twins to return `plugin_candidates`, with the key absent when empty so the miss payload stays byte-identical; (c) add `references/plugin-propose-on-fit.md`, read only on a hit; (d) wire discuss-phase and quick, interactive only; (e) add a per-project decline ledger, one suggestion per session, word-boundary triggers of at least 4 characters, and at most 3 candidates per call.

Delivers a suggest-only prompt showing `name@marketplace`, owner/repo, reviewed sha with a live-sha comparison, license, component counts, hook events, auto-update status, and the exact command as text. Autonomous gets at most a run-log line, never a prompt.

Call budget: **0 added `bm-sdk query` invocations.** Candidates ride the existing single `craft-skill.match` call. Plan zero new skills, so this is a query-handler extension plus workflow steps.

## 6. Do not build

| Do not build | Reason |
|---|---|
| A committed full-ecosystem index (ranks 4 and 5) | Metadata authorship for ~2,300 rows, no license data anywhere, 4.79 MB, unsustainable for one maintainer |
| Plugin rows inside `craft-skill-catalog.json`, or new keys in `ENTRY_KEYS` | Closed 18-key schema with a forbidden-keys guard, and that file is parsed for every command in both twins |
| Any module-top-level load of the plugin index | Reproduces the proven global-outage mode at larger scale |
| A `plugin.match`, `plugin.list` or `plugin.insert` query | One extra call per surface, against the v5.2 lesson that the cost is the call. `insert` would imply an approval record that guards nothing |
| Auto-install, auto-enable, `marketplace add`, or any agent write to `enabledPlugins` or settings | Hooks and MCP run outside the sandbox, project-scope installs reach collaborators, and poisoned task text could steer an agent-run install |
| Proactive proposals for plugins with hooks, monitors, remote MCP, unpinned launchers or `command` sources | Whole-session cost and risk. List only on explicit user request |
| Triggers computable from cwd, files read, CLI names or hosts | Duplicates the platform's `relevance` block |
| A `/bm:plugins browse` or category-browser command | Duplicates `/plugin` Discover and spends scarce skill slots |
| Live network at suggestion time, except one short-timeout live-sha check after the user says yes | Non-reproducible, leaks scope text, breaks the call budget |
| Anything at startup: hook, init field, CLAUDE.md line, skill description | Violates the never-at-startup rule |
| Ranking by stars, installs or badges; trusting `category`, `description` or the hosting marketplace for safety | Not in any pinnable file, author-written, and hosting is not publisher trust |
| Scraping `claude.ai/directory` or using the Next.js payload as a primary source | Cloudflare 403, undocumented and fragile; usable only as enrichment cross-checked against the sitemap |
| Third-party aggregators as a source | Unverifiable, and figures disagree by two orders of magnitude |
| A scanner that deletes rows, exits 0 on failure, or uses a model to categorize | Silent shrinkage; a model is non-deterministic, costs tokens, and would be fed untrusted text |
| Stored hook or MCP command strings, or vendored plugin bodies | Executable content in a metadata file defeats the forbidden-keys guard and adds a license surface |
| Name-keyed trust or approvals | 21 of 166 shared names point at different sources, and names rot on rename |
| A claim that BEHAVIOR-01 is solved | Only the executable surface is fingerprintable; prose drift stays open |
| New npm or pip dependencies | `git`, `curl` and Node JSON parsing suffice |
| Quoting 532, 315, 13 or 31,904, or summing counts | Not reproducible, or not a plugin count |

## 7. Immediately actionable work found incidentally

Re-pins edit catalog metadata only. They add no skill, so they consume none of the 3 remaining conformance slots. Compared 2026-11-20 against each upstream's default-branch HEAD (FEATURES.md section 5). These are researcher-reported file comparisons and were not independently re-verified by the orchestrator.

| Entry | Pinned | What changed upstream | Action |
|---|---|---|---|
| `brainstorming` (obra) **urgent** | `2ce8aa1` (v7.0.1) | v7.0.2 `22f0b46` (2026-11-03): `SKILL.md` +60/-38 and `scripts/start-server.sh` +7 | Redo the script review before re-pinning. The only entry where upstream changed a bundled executable. Its `scripts_review` is bound to `2ce8aa1`, so it describes a script that no longer matches upstream. The pinned sha still serves the reviewed content, so the exposure is gate integrity rather than a live fault, but the review cannot be carried to a new pin. The four other obra entries share the pin and are unchanged in their own paths, so do not move them. |
| `postgres-pro` (Jeffallan) | `1be15d8` | `a57ac17` (2026-10-15): credential-like literals replaced with placeholders in two reference files. The entry's `verified_at` of 2026-10-14 predates it | Re-pin. Low risk, safety-hygiene fix. |
| `code-reviewer` (Jeffallan) | `1be15d8` (shared) | `433c01f` (2026-10-29): one-line frontmatter change | Take in the same re-pin as `postgres-pro`, since both share one pin. |
| `seo-audit` (coreyhaines31) | `dda3841` (2026-10-03) | 24 commits touch the skill path; `SKILL.md` edited 20 times (499 to 497 lines), plus new references and an evals file | Re-pin after a real diff review. The churn is measured; the improvement is not. |

Optional: `accessibility-a11y` was restructured on 2026-11-10 (SKILL.md cut to an overview, content moved into `references/`). Leave it pinned until the insert path is checked. `duckdb-query`, `data-visualization`, `web-accessibility-audit` and `security-review` are current.

## 8. Open questions

| Question | Who closes it | When |
|---|---|---|
| How the 250 cap is enforced, and whether the coding versus other-job split is encoded in `domain` or tracked separately | Phase 1 planner | Phase 1 |
| Is the craft catalog made lazy, or left eager with only the new index lazy? Making it lazy is a behavior change to shipped code with unmapped consumers | Maintainer, informed by Phase 1 research | Phase 1 |
| Full read of `checkSafety` and the resulting plugin safety rule | Phase 1 researcher | Phase 1 research |
| Does `build-bm` include new `sdk/shared` files and `bin` scripts in `dist/bm` (it enumerates `git ls-files`, so likely yes), and should the index be excluded? | Phase 1 planner | Phase 1 |
| Per-call cost on a quiet machine (110 ms against 0.31 to 0.89 s) | Phase 1 executor | Phase 1 |
| Is `origin` public (60-day schedule auto-disable), and may Actions open PRs? | Maintainer, a one-line `gh` check | Start of Phase 2 |
| Does fetch-by-sha work on very large monorepos and repos that disallow it? Rate limits for `raw.githubusercontent.com` and `claude.com` are undocumented | Phase 2 researcher | Phase 2 research |
| Community mirror freshness | Scanner run record | First Phase 2 run |
| Installed-plugin detection (`installed_plugins.json`, `enabledPlugins`, `@synced`): the on-disk format is unverified | Phase 4 researcher | Phase 4 research |
| Does the precision harness pass, and so does proactive suggestion ship at all? | Harness result, maintainer decides | End of Phase 4 step (a) |
| Whether 250 reviewed rows is actually reachable at the estimated 20 to 40 minutes per row | Measured by running Phase 2 | After the first full review pass |

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Sources and counts | HIGH | Live files; the community, kwp and catalog-size figures were independently re-measured by the orchestrator |
| Eager-load defect | HIGH | Reproduced with a corrupt-file test and a valid-file control, in both twins |
| Skill ceiling | HIGH | Read from the gate source and confirmed against its live output |
| Features and interaction design | MEDIUM-HIGH | Counts measured; component-inventory rates rest on n=29 and the hooks rate is a floor; engineering-skill fit judged from 7 of 10 files |
| Architecture | MEDIUM-HIGH | Repo behavior read and executed; `checkSafety` not read end to end; installed-plugin dedupe and `dist/bm` inclusion unverified |
| Pitfalls | HIGH on platform facts, MEDIUM on prescriptions, LOW on maintenance hours | Maintenance figures are estimates, labeled as such |

**Overall:** MEDIUM-HIGH. The facts driving the recommendation (counts, pin coverage, the eager load, the native suggester, the skill ceiling) are measured. The numbers sizing it (the cap, review time, trigger precision) are judgment, to be tested by Phases 1, 2 and 4.

### Gaps to address
- Review time per row and achievable cap are unmeasured. Treat the first full review pass as the measurement, and do not extend scope before it.
- Component rates rest on 29 repos. Re-derive from the first full scan before using them in any user-facing text.
- All counts are 2026-11-20 snapshots of volatile sources, and the official file shrinks by policy. Any doc that quotes a count must name its source and date.

## Sources

### Primary (HIGH confidence)
- Live marketplace files for `anthropics/claude-plugins-community`, `anthropics/claude-plugins-official` and `anthropics/knowledge-work-plugins`, plus the GitHub tree and commits APIs, fetched 2026-11-20 and re-measured by the orchestrator
- `code.claude.com/docs/en/plugins/` pages: security, marketplace-reference, relevance, loading, org, install, host-marketplace, publish, anthropic-marketplaces
- Repo files read or executed: `sdk/shared/craft-skill-catalog.json`, `bin/lib/craft-skill-catalog.cjs`, `sdk/src/craft-skill-catalog.ts`, `references/craft-skill-propose-on-fit.md`, `bin/maintenance/check-skill-conformance.cjs`, `bin/build-bm.cjs`

### Secondary (MEDIUM confidence)
- `claude.com/plugins`, its sitemap and detail pages (undocumented payload); GitHub Actions and REST rate-limit docs; comparison ecosystems (VS Code manifest, npm registry search, Homebrew API, Obsidian community-plugins.json)

### Tertiary (LOW confidence)
- Third-party aggregator figures (search snippet only); maintenance-hour estimates; the n=29 component sample

---
*Research completed: 2026-11-20*
*Ready for roadmap: yes*

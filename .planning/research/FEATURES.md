# Feature Landscape: Plugin and Skill Ecosystem Catalog (v5.3)

**Domain:** categorized plugin index with just-in-time suggestion, plus curated-skill adoption, on top of the shipped v4.9 craft-skill catalog
**Researched:** 2026-11-20 (every external figure below was fetched or computed on this date)
**Overall confidence:** MEDIUM-HIGH. Counts and schemas are measured from the live files (HIGH). Interaction design and the fit judgments are reasoned from those facts (MEDIUM). The component-inventory rates come from a 29-plugin sample (LOW-MEDIUM).

## Read this first: three premises in the milestone text are out of date or wrong

1. **The source-of-truth question is answerable.** Three machine-readable, git-hosted marketplace files exist and are mostly SHA-pinned (table below). The milestone text only knew the first. The one it did not know, `anthropics/claude-plugins-community`, is the big one (2,283 entries).
2. **`anthropics/knowledge-work-plugins` is no longer "11 plugins, no code".** At HEAD `0e0fcac` (2026-11-19) it has 22 locally hosted plugins (17 first-party directories plus 5 under `partner-built/`) and a 123-entry `marketplace.json` that also points at 101 vendor-hosted plugins. It now includes an `engineering` plugin (10 skills), `design` (7), `human-resources`, `operations`, `small-business` and `pdf-viewer`, none of which the milestone lists. Two of the original 11 contain code: `bio-research` has 25 `.py`/`.sh` files, `data` has one (`data/skills/data-context-extractor/scripts/package_data_skill.py`). All 16 first-party plugins that carry an `.mcp.json` point at third-party HTTP MCP endpoints (Slack, Linear, Atlassian, Datadog and so on). No first-party plugin ships hooks, monitors or `bin/`. So "markdown and JSON, no build step" holds for skills, not for the whole plugin.
3. **Claude Code already ships a just-in-time plugin suggester.** Marketplace entries may carry a `relevance` block (signals: `cwd`, `cli`, `hosts`, `filesRead`, `manifestDeps`). It is local-only and never auto-installs, but it is operator-authored and, in the terminal, shows nothing until an administrator allowlists the marketplace in managed settings (`pluginSuggestionMarketplaces`). Measured adoption: 0 of 2,723 entries across the three files carry a `relevance` block. So the native feature exists but is empty and admin-gated for an individual user. Details in section 3.

## 0. Source of truth (settles "requirement zero")

Fetched 2026-11-20 with `gh api` and `curl`, parsed with Python.

| Source | Entries | Remote entries with 40-char `sha` | Category set on | Other facts |
|--------|---------|-----------------------------------|-----------------|-------------|
| `anthropics/claude-plugins-community` (marketplace name `claude-community`), `.claude-plugin/marketplace.json`, 1.57 MB | 2,283 | 2,273 of 2,276 remote (3 lack a sha: `geo-audit-by-alignment-ai`, `seedflip`, `telegram`) | 159 (7%) | 1,876 `url` + 400 `git-subdir` + 7 local; 26 distinct `author.name` values (field mostly empty); `tags` on 1 entry |
| `anthropics/claude-plugins-official`, 191 KB | 317 | 261 of 261 remote | 303 (96%) | 148 distinct authors; 55 local; 1 `command` source (`xcode`, unpinnable); README says third-party entries are being phased out, file shrinks to Anthropic-only over time |
| `anthropics/knowledge-work-plugins`, `.claude-plugin/marketplace.json` | 123 | all 101 remote entries pinned | 87 of 123 (none of the 22 local plugins) | 22 local plugins, 101 remote |

- Name union across the three: 2,462 distinct names (community 2,283, official 317, kwp 123; 166 names are in both official and community, 88 in both kwp and official, 47 in both kwp and community). 158 source locations appear in both official and community. **The index must dedupe by source location plus sha, not by name.**
- Claude Code's own security docs say that for `claude-community` "the catalog pins a plugin to a commit SHA, which it does for nearly every entry, Claude Code refuses to install a different commit." That matches the measured 2,273 of 2,276. Pinnability is a property of this ecosystem, not a hope.
- The "532 free plugins" figure matches none of these files. It should be dropped, not chased.
- Confidence: HIGH (live files, official docs). URLs in Sources.

**Recommendation:** scan `claude-plugins-community` as the primary source, `claude-plugins-official` and `knowledge-work-plugins` as secondary (they overlap heavily), and treat the 31,904 aggregator figure as irrelevant (unpinnable, third-party, no review tier).

## 1. Category scheme

### What is actually in use (measured)

| Source | Entries | Distinct category values | Top values | Verdict |
|--------|---------|--------------------------|------------|---------|
| claude-plugins-official | 317 | 14 (+14 entries with none) | development 123, productivity 70, database 39, monitoring 22, security 18, design 9, deployment 9, automation 3, learning 3, location 2, testing 2, math 2, migration 1 | Usable but coarse. `development` is 39% of entries |
| claude-plugins-community | 2,283 | 13 | none 2,124 (93%), development 105, productivity 19, database 11, monitoring 6, security 5, deployment 4 | **Unusable as an index key.** Also contains a stray `Developer Tools` (different casing and spelling from `development`) |
| knowledge-work-plugins | 123 | 11 (+36 entries with none) | productivity 31, development 15, finance 11, monitoring 8 | Set only on vendor-hosted entries; none of the 22 local plugins (the ones this milestone cares about) has one |
| wshobson/agents (third-party, 93 plugins) | 93 | 25 | languages 10, workflows 8, development 6, ai-ml 6, security 6, marketing 6 | Own vocabulary |
| jeremylongshore/claude-code-plugins-plus-skills (428) | 428 | 19 | saas-packs 96, ai-ml 36, devops 36, productivity 28, security 28, testing 28, crypto 27 | Own vocabulary |
| ComposioHQ/awesome-claude-plugins (24) | 24 | 9 | frontend 6, git 5, quality 4, backend 3 | Own vocabulary |
| anthropics/skills (5), obra/superpowers-marketplace (10), anthropics/financial-services-plugins (19) | 34 | 0 | none | No categories at all |

The official docs define the field as "Free-form category for organizing the catalog" and `tags` as "Free-form tags for search". Nothing is controlled.

**Are the real values consistent enough to index on? No.** Only about six strings recur across marketplaces (`development`, `productivity`, `security`, `database`, `testing`, `design`). Reasons it fails as a key:
- 93% of the largest source has no value.
- `development` is a catch-all. In the official file it holds language tooling, AWS bundles (`aws-core`, `aws-serverless`), vendor SDK skills (`appwrite`, `apollo-skills`) and agent SDKs.
- `productivity` is a second catch-all that holds Asana, Airtable, Box, Carta cap table, Chronograph and BlackRock plugins (observed from names in the official file; qualitative, not hand-classified).
- Every third-party marketplace invents its own set.

### How other extension ecosystems do it (verified 2026-11-20)

| Ecosystem | Mechanism | Evidence | Lesson |
|-----------|-----------|----------|--------|
| VS Code Marketplace | Fixed controlled list in `package.json` `categories`: Programming Languages, Snippets, Linters, Themes, Debuggers, Formatters, Keymaps, SCM Providers, Other, Extension Packs, Language Packs, Data Science, Machine Learning, Visualization, Notebooks, Education, Testing (17). Plus `keywords`, capped at 30 | code.visualstudio.com/api/references/extension-manifest | A small closed set works when the host enforces it. Claude Code does not |
| npm | No taxonomy. Free-form `keywords`; search is text plus popularity | registry search 2026-11-20: `keywords:mcp` returns 94,453 packages, `keywords:claude-code-plugin` returns 773 | Free keywords at scale are noise. Fine as a filter, poor as an index |
| Homebrew | No category field at all. The JSON API exposes structural facts instead: `dependencies`, `service`, `caveats`, `deprecated`, `disabled`, `tap_git_head`, `license` | `formulae.brew.sh/api/formula/git.json` key list | Discovery by structural facts and text, not taxonomy |
| Obsidian community plugins | `community-plugins.json`, 10,648 entries, exactly five keys: `id`, `name`, `author`, `description`, `repo`. No category, no tags | raw file parsed 2026-11-20 | Ten thousand entries survive on name plus description search. Size alone does not force a taxonomy |

The pattern: where a host enforces a closed list (VS Code), categories work. Where it does not (npm, Claude Code, Obsidian, Homebrew), the working discovery signal is text plus structural facts. Claude Code is in the second group.

### Recommendation for a few hundred to a few thousand entries

Do not index on the source `category`. Keep it as a raw, untrusted field and derive three things the scan can compute:

1. **`domain`** (controlled, about 14 values, assigned by deterministic rules from keywords in name, description and skill names, with the source `category` as one weak input). It must be small enough to read in one glance in a phase-scope prompt. Suggested set, sized for an engineering build tool: `language-tooling`, `frontend-ui`, `backend-api`, `database-data`, `devops-deploy`, `observability`, `security`, `testing-quality`, `code-review-git`, `docs-content`, `agent-and-mcp-dev`, `vendor-service` (SDK or connector for one SaaS), `design-creative`, `business-function` (sales, legal, finance, HR; kept so the scan can say "out of scope" rather than drop silently), `other`. The existing 13-entry catalog already uses a free `domain` string per skill (`seo`, `data`, `database`, `accessibility`, `visualization`, `security`, `code-quality`, `testing`, `planning`, `verification`, `debugging`, `ideation`), so a controlled set is a tightening of an existing field, not a new concept.
2. **`shape`** (factual facets from the component inventory, section 2): counts and booleans, not words.
3. **`triggers`** (phrases for the pre-filter, same field the skill catalog already uses).

Complexity: Medium. The rules are cheap, but the vocabulary needs one hand-review pass over a sample (about 100 entries) and a stated policy for `other`. Put `business-function` in so non-engineering plugins are visible in the index instead of silently dropped.

## 2. What "index what the plugin does" means

A description is marketing text (community median 274 characters, official 182). The factual signal is the component inventory at the pinned sha.

**What Claude Code itself shows today.** The `/plugin` details pane has a "Will install" section, but per the security docs it shows "Component summary not available for remote plugin" for a plugin fetched from elsewhere, and "Components will be discovered at installation" for local ones. Real inventory is available only after cloning (`claude --plugin-dir <dir> plugin details <name>`, which prints a `Component inventory`) or after install. So for the 2,276 remote community entries, **the pre-install inventory does not exist natively.** That is the real gap an index can fill.

**Measured on a random sample** (seed 7, n=29 of the 2,276 remote community entries that are GitHub-hosted and sha-pinned; one repo errored; one API call per plugin with the git tree endpoint at the pinned sha):

| Signal | Count of 29 | Share |
|--------|-------------|-------|
| ships at least one skill | 26 | 90% |
| `hooks/hooks.json` present | 11 | 38% (a floor: hooks can also be declared in `plugin.json`, which this check did not parse) |
| `.mcp.json` present | 7 | 24% |
| `bin/` present | 2 | 7% |
| any script file (`.py .sh .js .ts .mjs .cjs .rb .go`) | 17 | 59% |
| no `.claude-plugin/plugin.json` | 2 | 7% |
| skills only: no hooks, no `.mcp.json`, no `bin/`, no script files | 5 | 17% |

Treat the rates as order of magnitude. n=29 is small. The direction is not in doubt: about four in ten community plugins run something on every tool call, which the milestone text correctly flagged as the dominant risk.

### Table stakes signals (cheap, factual, predict both usefulness and risk)

| Signal | Why it earns its place | Complexity |
|--------|------------------------|------------|
| counts of skills, commands, agents | Tells "one narrow skill" from "a whole workflow suite"; predicts overlap with Buildomator's own surface | Low (tree listing) |
| `has_hooks` plus the event names | The behavior-affecting component. `PreToolUse` or `SessionStart` hooks are the whole-session risk | Low to read the file, Medium to parse `plugin.json` inline hooks too |
| `has_mcp` plus server type and host (stdio command or http URL) | A stdio server is a process on the user's machine; an http one is a data-egress endpoint | Low |
| `has_bin`, `has_monitors`, `has_mod` | Per the security docs these also run with user privileges outside the sandbox | Low |
| `has_scripts` (file extensions) | Direct input to the existing `bundles_scripts` review-or-ban rule | Low |
| pinned sha, source host, marketplace tier | Already required by the trust gate | Low |
| license (SPDX from repo) | The second gate axis; the skill catalog already needs it | Medium (per-repo fetch) |
| overlap flag against Buildomator and against installed `bm`/`gsd` | A plugin that ships its own planner or SessionStart hook can fight ours | Medium |

### Nice-to-have (predictive but costlier or noisier)

| Signal | Note |
|--------|------|
| declared `dependencies`, `engines` | 0 of 2,723 entries use them; skip until adoption exists |
| Claude Code's own "Context cost" (every-turn tokens) | Shown natively only for official-marketplace plugins; `claude plugin details` gives `Always-on` tokens for installed ones. Cannot be computed offline reliably. Cheap proxy: total bytes of `description` fields across skills and agents, because those load at session start |
| last-commit age, repo archived flag | Weak freshness signal, one extra call |
| per-skill description text for trigger mining | Useful for deriving triggers, but only the first 200 characters |

### Not predictive (do not index)

Stars, download counts, "Anthropic verified" badge (web-only, not in any file), author reputation scores, description sentiment. See anti-features.

## 3. The suggestion trigger for a plugin

### What is genuinely different from suggesting a skill

| Dimension | Craft skill (shipped) | Plugin (new) |
|-----------|----------------------|--------------|
| Effect | Prose into one agent's context for one task | Hooks, MCP servers, `bin/` on PATH, monitors for the whole session (and project scope for the whole team) |
| Reversibility | Release after the task, automatic | Uninstall, then cached files linger 14 days; persistent data is deleted unless `--keep-data` |
| Activation | In-session, immediate | `/reload-plugins`, which may invalidate the prompt cache (docs: warns, and `/reload-plugins --force` "costs one uncached request") or next launch |
| Who acts | Buildomator inserts after one approve | Only the user, through `/plugin` or `claude plugin install`; an agent cannot and must not |
| Updates after approval | Pinned, never moves | Official marketplaces auto-update by default (except `knowledge-work-plugins` and `first-party-plugins`); community and third-party default off. An auto-updating plugin can change under an approval |
| Cost of a wrong suggestion | One declined question | Interrupt plus possible restart plus ongoing context cost |

### Expected interaction

**When to surface.** At the moments a task scope first becomes known, same as skills: discuss-phase, new-milestone, plan-phase, and `/bm:quick` with interactive human. Never mid-execution, never per turn, never at SessionStart. Use the same two-signal rule as skills (a deterministic trigger hit AND a model relevance judgment), but require a stricter trigger form than the skill matcher's raw substring test (see below).

**What to show** (one `AskUserQuestion`, header `Plugin suggestion`, data between `DATA_START` and `DATA_END` as the skill prompt already does):
- name, marketplace and tier (official, community, third-party), publisher, license with the existing one-line obligation
- the pinned sha, first 7 characters, and whether Claude Code will refuse a different commit (true for `claude-community` entries)
- the component inventory as facts: "3 skills, 0 commands, 1 agent, hooks on PreToolUse and SessionStart, MCP: http to api.example.com, no bin/"
- auto-update status for that marketplace (on or off by default)
- what it overlaps with in Buildomator, if anything
- the exact command to run, as text: `/plugin install <name>@<marketplace>`
- options: `Not now`, `Never suggest this plugin in this project`, and, when the plugin is skills-only, `Offer its skills through the craft-skill gate instead` (see differentiators)

**What must never happen automatically:**
- installing, enabling, or running `claude plugin install`, `/plugin install`, or `marketplace add`
- editing `~/.claude/settings.json`, `enabledPlugins` or any `.claude/settings*.json`
- adding a marketplace
- any network call at suggestion time
- suggesting from autonomous mode as an interactive prompt; autonomous may only append a line to the run log or CONTEXT.md (same shape as the existing "notice line", never an auto-insert, because there is nothing to insert)
- re-suggesting a declined plugin in the same project
- suggesting a plugin whose hooks or MCP servers have not been through the inventory step

**Stricter matching than skills.** The shipped matcher lowercases the scope and uses `scope.includes(trigger)`. That is fine for a skill (a miss costs one dismissed question), and the existing catalog already has short triggers like `bug`. For plugins use phrase or word-boundary triggers only, a per-session cap (suggest at most one plugin per session) and a per-project decline ledger under `.planning/`. Claude Code's own throttle is a useful reference: at most once every three sessions per plugin, and at most two session-start notifications total.

## 4. Feature classification for this project

### Table stakes

| Feature | Why | Complexity | Depends on |
|---------|-----|------------|-----------|
| New upstream watcher for the three marketplace files, weekly, idea-only, never vendored | Milestone goal; same pattern as the 5 existing watchers (`bin/check-*-release.sh`) | Low-Medium | source decision in section 0 |
| Committed index with a derived `domain`, `shape` facets and `triggers`, source `category` kept raw | Section 1 and 2 | Medium | scanner |
| Pre-install component inventory at the pinned sha, computed by the weekly scan (CI-time, not runtime) | The native pane cannot show it for remote plugins | Medium (about 2,300 API calls per full scan; the git tree endpoint is truncated for very large repos, so large repos need a fallback) | scanner, GitHub token in CI |
| Dedupe by source location plus sha across the three files | 158 shared locations between official and community | Low | scanner |
| Refuse to index any entry with no 40-char sha (3 community entries, and `command` sources like `xcode`) | Pinning is the trust model; an unpinned entry cannot be reviewed | Low | scanner |
| Extend the trust gate to plugins: publisher allowlist, license classifier, `bundles_scripts` review-or-ban, plus new facets `has_hooks`, `has_mcp`, `has_bin`, `has_monitors` that force a verdict of `flag` or `block` rather than `allow` | Plugins execute; milestone text already says this carries far more weight | Medium | existing two-axis gate |
| Split index so the pre-filter reads only a trigger-to-id map, and detail records are read only on a hit | The v5.2 lesson (cost is the call and the parse, not the read). The current skill catalog is 25 KB for 13 entries; 2,462 plugins at similar per-entry size would be roughly 4.7 MB to parse on every call | Medium | none |
| Suggest-on-fit for plugins with the interaction in section 3, never auto-install | Milestone goal | Medium | trigger index, gate |
| Decline ledger (per project) | Prevents nagging; mirrors native throttling | Low | `.planning/` file |
| Stay inside the plugin's own skill ceiling: the plugin has 87 skills, the conformance gate fails at 90 and warns at 88 | Any new user-facing surface should be a query handler plus workflow steps, at most one thin skill | Low | none |

### Differentiators

| Feature | Value | Complexity | Notes |
|---------|-------|------------|-------|
| Plan-time trigger source: match against the phase goal and requirements text, not shell commands or files read | Native relevance reacts to what Claude already did (`cwd`, `cli`, `hosts`, `filesRead`, `manifestDeps`); a build tool knows what is about to be built | Low-Medium | reuses the existing scope string |
| Works for an individual user with no managed settings | Native suggestions are admin-gated in the terminal | Low | it is just a workflow step |
| Skills-only downgrade: when a plugin has no hooks, no MCP, no `bin/`, no scripts (about 17% in the sample), offer its skills through the craft-skill gate (scoped, ephemeral, no install, no restart) instead of recommending a plugin install | Gets the value with none of the whole-session risk | Medium | existing `craft-skill.insert`, needs the catalog entry shape to accept a plugin-hosted skill path |
| Pre-install inventory shown at suggestion time | Fills the native "Component summary not available for remote plugin" gap | Medium | scan output |
| Overlap and conflict flag against Buildomator's own agents, hooks and the five watched upstreams | Superpowers and others ship their own SessionStart and planning behavior | Medium | hand-maintained list plus component facts |
| Seed triggers from the plugin's own `relevance` block when present | Zero authors use it today (0 of 2,723), so low value now, cheap to support | Low | parser |

### Anti-features (do not build, with reasons)

| Anti-feature | Why it looks appealing | Why wrong here | Instead |
|--------------|-----------------------|----------------|---------|
| Live network calls at suggestion time | Fresher data | This project measured that the cost is the call (about 110 ms per `bm-sdk` invocation) and the catalog is pinned on purpose; a live fetch also makes a suggestion non-reproducible and exposes the scope text to a remote endpoint | Weekly scan, committed index, zero runtime network |
| Ranking or filtering by stars, installs or popularity | Looks like quality | Not present in any of the three files, so it would need a live call (anti-feature above); npm shows popularity sorts reward age and noise; popularity says nothing about hooks on every tool call | Rank by trigger-hit count, then shape (fewer executing components first), then tier |
| Auto-install, auto-enable, auto `marketplace add` | Frictionless | Hooks and MCP servers run with user privileges outside the sandbox; install is user or project scope; reload can cost an uncached request. The user's standing rule is one-time human approve | Print the command, user runs it |
| Indexing plugins that cannot be pinned (no sha, `command` source, `npm` without a version, unpinned `ref`) | Bigger catalog | The two-axis gate and "Claude Code refuses a different commit" both depend on a sha. 3 of 2,276 community entries and the `xcode` entry fail this | Exclude and count them in the scan report |
| Duplicating `/plugin > Discover` (browse, search, install UI) | Feels like a product | Native already has search, install, scope choice, details pane, "Not used recently". Buildomator adds value only at the moment a phase scope matches | Suggestion only, never a catalog browser |
| A `/bm:plugins browse` or `/bm:plugins search` command | Natural companion | Same duplication; also pushes the skill count toward the 90 ceiling | A read-only `plugin.show <id>` query used by the prompt |
| Loading the index at startup or injecting it into agent context | Convenient | Violates "never at startup" and the token budget | Pre-filter first, read detail on hit |
| Trusting the source `category` or `description` for safety verdicts | Easy | 93% blank, free-form, author-written | Verdicts come only from component facts, license and publisher |
| Vendoring plugin code into the repo | Offline use | Contradicts idea-only, never-vendored, and adds a license surface | Pin and point |
| Reusing the official marketplace as a durable feed | Single source | README says third-party entries are being removed from it | Community file primary |
| Suggesting business-function plugins (sales, legal, finance, HR) to a build tool | Complete coverage | These agents build software; false suggestions burn trust | Index them with `domain: business-function`, never surface unless the scope text names that domain explicitly |
| Browsing-style category pages or per-category counts as a user feature | Looks organized | Source categories are not stable; derived domains are internal routing keys | Keep `domain` internal |

## 5. Skill adoption half

### What the repository actually holds (checked out at `0e0fcac`, 2026-11-19)

Repository license: Apache-2.0 (root `LICENSE`; the catalog policy allows Apache-2.0 with obligation "keep the license and NOTICE text with copies; state changes you make; patent grant applies"). There is no `NOTICE` file in the tree. Per-skill `LICENSE.txt` files exist inside `bio-research` skills only.

Skill frontmatter shape: most `engineering`, `data`, `design` skills carry `argument-hint`, and several carry `user-invocable: false`. The repo's own conformance gate (`bin/maintenance/check-skill-conformance.cjs`) tolerates unknown keys and only checks the plugin's own skills, so this is not a blocker; catalog skills are never vendored.

Shape concern that applies to many: they are written as slash commands, not as injected craft. Examples: `engineering/skills/code-review/SKILL.md` and `engineering/skills/debug/SKILL.md` open with `/code-review`, a Usage block, `@$1` argument syntax, and a pointer to `CONNECTORS.md` with `~~` connector placeholders. Injected into an agent, that scaffolding is noise and the `CONNECTORS.md` reference dangles (the file is outside the skill directory). Confirmed `~~` placeholder counts: code-review 3, design-system 2, ux-copy 2, runbook 2, sql-queries 0.

### Engineering plugin (the only first-party plugin aimed at this audience)

| Skill (path under `engineering/skills/`) | Lines | Reality | Fit for a Buildomator agent |
|------------------------------------------|-------|---------|-----------------------------|
| `architecture` | 85 | ADR template (status, context, options, decision) | Weak. bm-planner has its own planning discipline; an ADR format is thin value |
| `code-review` | 118 | Four-lens checklist (security, performance, correctness, style) with connector scaffolding | Poor. Duplicates the existing `code-reviewer` (Jeffallan) entry for `bm-code-reviewer` |
| `debug` | 95 | Reproduce, isolate, diagnose, fix | Poor. Weaker than the existing `systematic-debugging` for `bm-debugger` |
| `deploy-checklist` | 78 | Pre-deploy checklist | Marginal. No Buildomator agent owns deploy |
| `documentation` | 49 | Generic technical-writing prompt | Poor, thin |
| `incident-response` | 158 | Triage, comms, postmortem | Poor. Operations workflow, not building |
| `standup` | 75 | Summarize commits and tickets | No. Not a build task |
| `system-design` | 42 | Short design prompt | Poor, thin |
| `tech-debt` | 32 | Category table and a scoring formula | Poor, thin |
| `testing-strategy` | 33 | Pyramid and a coverage list | Poor, thin; the existing `test-driven-development` entry is stronger |

Honest read: **the engineering plugin does not beat what the catalog already holds.** Its skills are short, command-shaped and overlap existing entries (code-reviewer, systematic-debugging, test-driven-development, writing-plans). Confidence: HIGH that they overlap, MEDIUM on the quality judgment (I read headers and bodies of seven, not every line of all ten).

### Other plugins: plausible fits

| Skill (path) | Lines | Why plausible | Target agent | Caveat | Confidence |
|--------------|-------|---------------|--------------|--------|------------|
| `data/skills/sql-queries` | 428 | Dialect reference for PostgreSQL, Snowflake, BigQuery, Redshift, Databricks; window functions, CTEs, cohort and funnel patterns, error handling. Directory holds only `SKILL.md`, zero `~~` placeholders, so `bundles_scripts: false`, tier A shape. Complements `postgres-pro` (which is Postgres performance only) | `bm-executor` | Triggers must avoid generic "sql" overlap with `postgres-pro` and `duckdb-query`; use dialect names and "window function", "cte" | MEDIUM-HIGH |
| `data/skills/statistical-analysis` | 245 | Descriptive stats, outliers, hypothesis tests; useful when a phase builds analytics | `bm-executor` | Only fits data-product repos | MEDIUM |
| `data/skills/validate-data` | 383 | QA of an analysis (methodology, aggregation sanity) | `bm-executor` | It audits analyses, not software; `bm-verifier` fit is poor | MEDIUM-LOW |
| `data/skills/data-visualization` | 305 | Python charting (matplotlib, seaborn, plotly) | `bm-executor` | Catalog already has `data-visualization` from `owl-listener` (id collision, different focus: that one is chart selection, this one is Python code). Would need a distinct id | MEDIUM-LOW |
| `design/skills/design-system` | 190 | Audit, document, extend a design system | `bm-ui-researcher` | 2 `~~` placeholders; modest | MEDIUM-LOW |
| `design/skills/ux-copy` | 107 | Microcopy, error messages, empty states | `bm-executor` (UI phases) | Not covered by any current entry; small but distinct | MEDIUM |
| `design/skills/accessibility-review` | 128 | WCAG 2.1 AA quick reference | `bm-ui-checker` | Redundant: catalog already has `accessibility-a11y` and `web-accessibility-audit` | LOW (skip) |
| `marketing/skills/seo-audit` | 190 | Marketing-flavored SEO | n/a | Redundant with `seo-audit` (coreyhaines31) | skip |
| `operations/skills/runbook` | 87 | Operational runbooks | `bm-executor` | Marginal | LOW |

Everything else (sales, customer-support, finance, legal, human-resources, marketing, product-management, productivity, enterprise-search, bio-research, small-business, cowork-plugin-management, partner-built Zoom/Slack/Apollo/Common Room/brand-voice) is business-function or vendor-specific. **No fit for planner, executor, reviewer, verifier, debugger or researcher agents.** `product-management/skills/write-spec` (250 lines) is the only near miss and it overlaps Buildomator's own `spec-phase` and `mvp-phase` commands. `bio-research` carries 25 script files; a hard no under review-or-ban unless a human wants it.

**Net recommendation for adoption:** adopt at most two or three kwp skills (`sql-queries` first, `ux-copy` second, `statistical-analysis` optional), and say plainly that this adds Anthropic as the first `vendor-official` publisher with little domain gain. The larger value of the kwp source is as an indexed plugin source (section 0), not as a skill mine. The only blocker to adding Anthropic as a publisher is registry work (a `publishers` entry with `kind: vendor-official`), which the schema already supports (DuckDB uses it).

### Existing catalog entries: newer upstream versions (compared 2026-11-20, pins vs default-branch HEAD)

Method: commit list filtered by path since the pin date, then per-commit file lists for the skill path (the compare endpoint truncates large diffs, so both were used). All repo licenses are unchanged (MIT to MIT).

| Entry | Pinned | Change since pin in the skill's own path | Worth updating? |
|-------|--------|------------------------------------------|-----------------|
| `seo-audit` (coreyhaines31) | `dda3841` (2026-10-03) | **Yes, heavy.** 24 commits touch `skills/seo-audit/`; `SKILL.md` edited 20 times (499 lines at pin, 497 now), plus `references/rankings-push.md`, `references/international-seo.md`, `references/title-tags.md`, local-SEO references and `evals/evals.json`. Repo released 2.14.25 on 2026-11-20 | Yes, but needs a diff review; content churn is real, whether it improved is unknown |
| `postgres-pro` (Jeffallan) | `1be15d8` | `a57ac17` (2026-10-15) "replace credential-like literals with placeholders" in `references/extensions.md` and `references/replication.md` | Yes, low risk, and a safety-hygiene fix. Entry `verified_at` (2026-10-14) predates it |
| `code-reviewer` (Jeffallan) | `1be15d8` | `433c01f` (2026-10-29): one-line frontmatter change for spec compliance (#289) | Low value alone; take it in the same re-pin as `postgres-pro` since both entries share one pin |
| `accessibility-a11y` (travisjneuman) | `49ad78f` | `ab9e808` (2026-11-10): `SKILL.md` cut from about 500 lines to 8 added lines of overview; content moved to new `references/{anti-patterns,aria-quick-reference,checklist,key-patterns}.md` (key-patterns is 453 lines). The skill now says "Read only the file whose topic matches the task" | Maybe. Needs a check that the insert path copies and resolves `references/` before re-pinning; publisher is an individual whose repo is a whole dotfiles tree changing fast. Safe default: leave pinned |
| `brainstorming` (obra) | `2ce8aa1` (v7.0.1) | v7.0.2 `22f0b46` (2026-11-03): `SKILL.md` +60/-38, and `scripts/start-server.sh` +7 | Update only after re-doing the script review. `scripts_review` is commit-bound to `2ce8aa1`, so it is stale for any new pin |
| `systematic-debugging`, `test-driven-development`, `writing-plans`, `verification-before-completion` (obra) | `2ce8aa1` | None. The v7.0.2 commit's skill-path files are `brainstorming`, `executing-plans`, `subagent-driven-development` only; HEAD is one commit ahead | No, current |
| `duckdb-query` | `7feda8e` | Repo moved 6 commits but only `skills/install-duckdb`, `plugin.json`, `marketplace.json` changed; `skills/query` untouched | No, current |
| `data-visualization` (owl-listener), `web-accessibility-audit`, `security-review` (Artais) | at HEAD | identical to HEAD | No, current |

Note the `systematic-debugging` row: a path-filtered commit listing named `22f0b46` as touching it, but the commit's file list contains nothing under that directory. I trust the file list. Confidence: HIGH for the file-level findings, MEDIUM for the update recommendations.

## 6. Already covered by shipped machinery (do not re-specify)

| Wanted behavior | Where it already exists |
|-----------------|------------------------|
| Deterministic pre-filter before any model judgment | `bm-sdk query craft-skill.match "<scope>"`, substring match on a trigger index; model judges relevance only, never safety or license |
| Trust tiers A/B/C, publisher allowlist, SPDX license classifier (`allow`, `flagCopyleft`, `flagSourceAvailable`, `block`) and obligation text | `sdk/shared/craft-skill-catalog.json` `licensePolicy` and `publishers`; reuse the same classifier for plugin license |
| `bundles_scripts` review-or-ban, commit-bound `scripts_review` | Same file; applies unchanged to plugin script files |
| One-time human approve recorded against the pinned commit | `.planning/craft-skills/pins.json`, `findApproval` |
| Accept prompt with publisher, license obligation and tier, nothing written until accept | `references/craft-skill-propose-on-fit.md` Step 3a |
| Surfaces: discuss-phase (records only), quick, autonomous, ui-phase, secure-phase, code-review, plan-phase, debug, verify-work; execute-phase deliberately excluded | Same reference, "Per-surface notes" |
| Autonomous allow-gated behavior and run-log line | Step 3b |
| Ephemeral by default, sticky opt-in, release after task | Steps 3a and 4 |
| Never at startup, never vendored | Catalog design, plus the conformance gate's skill-count ceiling |
| Five idea-only upstream watchers | `bin/check-gsd-release.sh`, `check-vibedrift-release.sh`, `check-agentskills-release.sh` and peers; a new watcher follows this shape |
| Friction capture | `/bm:note`, `/bm:add-todo` |

Not covered, genuinely new: the plugin index and scanner, the component inventory, hook and MCP facets in the verdict, the split trigger and detail index, plugin-specific interaction (copyable command, decline ledger, no insert), and the skills-only downgrade bridge.

## Feature dependencies

```
Source decision (community primary) -> Scanner (weekly CI) -> Dedupe by location+sha
Scanner -> Component inventory at pinned sha -> shape facets
shape facets + license + publisher -> Plugin trust verdict (extends two-axis gate)
Domain rules + triggers -> Split trigger index (small) + detail index (read on hit)
Trigger index + verdict -> Plugin suggest-on-fit (discuss/new-milestone/plan/quick)
Plugin suggest-on-fit -> Decline ledger
Skills-only facet -> Downgrade to craft-skill insert (needs catalog entry to accept plugin-hosted path)
Anthropic publisher entry -> kwp skill adoption (sql-queries, ux-copy)
Re-pin review -> seo-audit, postgres-pro (+code-reviewer), brainstorming (script re-review), accessibility-a11y (inject check)
```

## MVP recommendation

Prioritize:
1. Scanner and committed index for the community file plus official and kwp, dedupe, drop unpinned, component inventory and shape facets (table stakes; everything depends on it).
2. Plugin trust verdict (hooks, MCP, bin, scripts push to flag or block) and the split trigger index.
3. Suggest-on-fit at discuss-phase, new-milestone and quick, interactive only, command text only, decline ledger.
4. The catalog refresh: re-pin `postgres-pro` and `code-reviewer`, review-and-re-pin `seo-audit`, re-review and re-pin `brainstorming`. These are small, mechanical, and the staleness is measured.

Defer:
- Skills-only downgrade to the craft-skill gate: the most distinctive idea, but it changes the catalog entry schema; schedule it after the index proves out.
- Adding kwp skills: at most `sql-queries` and `ux-copy`, after the Anthropic publisher entry exists. Low payoff.
- `accessibility-a11y` re-pin: wait for an insert-path check.
- Nice-to-have signals (last-commit age, context-cost proxy).
- Plugin suggestion inside autonomous beyond a log line.

## What I could not verify

- Whether `/plugin` Discover offers category filtering. The docs describe type-to-search only; I did not find a category filter documented. Stated as "not documented", not "absent".
- The actual `claude.com/marketplace/plugins` page content (install counts, "Anthropic verified" badge). The server returned a streaming Next.js shell; those signals are not in any machine-readable file I could fetch, which is the basis for excluding them.
- Whether the three official-docs behaviors (relevance, details pane text, reload cache warning) match the installed Claude Code version on the user's machine; the docs cite versions up to v2.1.324 or later for some features.
- The sample-based rates in section 2 (n=29). One repo returned an API error. Hook detection undercounts inline hooks in `plugin.json`.
- The overlap claims between engineering skills and existing entries rest on reading seven of ten skill files plus the catalog summaries, not a line-by-line diff.
- The Obsidian newer directory site (`community.obsidian.md`) may carry tags; I only verified the `community-plugins.json` file.
- `~/.claude/plugins/cache/gsd-plugin/bm/5.1.0` is the installed copy; I read only the repo, not the installed binary, for the matcher behavior.

## Sources

HIGH confidence (official docs and live files, fetched 2026-11-20):
- https://code.claude.com/docs/en/plugins/marketplace-reference.md (plugin entry fields, `category` and `tags` "free-form", `sha`/`ref`, reserved names)
- https://code.claude.com/docs/en/plugins/relevance.md (native `relevance` signals, admin allowlist, throttle)
- https://code.claude.com/docs/en/plugins/install.md (details pane, scope, reload and cache warning, auto-update defaults)
- https://code.claude.com/docs/en/plugins/security.md (what hooks, monitors, MCP, `bin/` can do; `claude plugin details` Component inventory; community SHA pin)
- https://code.claude.com/docs/en/plugins/anthropic-marketplaces.md (official and community marketplaces)
- https://github.com/anthropics/claude-plugins-community (`.claude-plugin/marketplace.json`, pushed 2026-11-16)
- https://github.com/anthropics/claude-plugins-official (README states phase-out of third-party entries)
- https://github.com/anthropics/knowledge-work-plugins (HEAD `0e0fcac`, 2026-11-19, Apache-2.0)
- https://code.visualstudio.com/api/references/extension-manifest (17 allowed categories, 30 keywords)
- https://raw.githubusercontent.com/obsidianmd/obsidian-releases/master/community-plugins.json (10,648 entries, five keys)
- https://formulae.brew.sh/api/formula/git.json and https://formulae.brew.sh/api/cask/visual-studio-code.json (no category field)
- https://registry.npmjs.org/-/v1/search (keyword counts)
- Third-party marketplaces for category comparison: https://github.com/wshobson/agents, https://github.com/jeremylongshore/claude-code-plugins-plus-skills, https://github.com/ComposioHQ/awesome-claude-plugins, https://github.com/obra/superpowers-marketplace, https://github.com/anthropics/skills

Repo-internal (HIGH): `sdk/shared/craft-skill-catalog.json`, `references/craft-skill-propose-on-fit.md`, `sdk/src/query/craft-skill.ts` (`matchCraftSkills` substring matcher), `bin/maintenance/check-skill-conformance.cjs` (ceiling 90, warn 88, current 87 skills).

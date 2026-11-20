# Pitfalls Research: Third-Party Plugin Index and Suggestion (v5.3)

**Domain:** Adding a scanned third-party Claude Code plugin index plus propose-on-fit to a mature tool that already has a trust-gated craft-skill catalog
**Researched:** 2026-11-20
**Confidence:** HIGH on platform facts and catalog measurements (fetched or measured 2026-11-20), MEDIUM on design prescriptions, LOW on maintenance-hour estimates (no measurement exists)

This file replaces the v1.0 fork/integration pitfalls. Those are archived with the v1.0 milestone and no longer apply.

## Bottom line (read this first)

1. **The milestone as written is over-scoped by roughly two orders of magnitude.** The three machine-readable catalogs hold 317 (official), 2,283 (community) and 123 (knowledge-work-plugins) entries. Indexing, categorizing and re-scanning all of them weekly is not survivable by one maintainer. A curated index of tens of entries, built by the same hand-authored model as the existing 13-skill catalog, is. Recommended cap: 60 indexed plugins, hard-enforced by a test.
2. **"A categorized index derived from components" has no usable input to categorize from.** Only 159 of 2,283 community entries carry a `category` and none of the 2,600 entries declares a `license`. The taxonomy and the license column would be invented by us for every row.
3. **The platform already does the suggestion half**, and does it with the same idea (`relevance.signals`), but it is gated behind an administrator setting, so for an individual user it is effectively off. The only defensible reason for Buildomator to suggest plugins is context the platform does not have: GSD phase and requirement text. A suggestion that could be derived from cwd, files read or CLI names is duplicating the platform and should not be built.
4. **Plugins cannot be injected the way skills are.** There is no ephemeral, one-agent, one-task analogue. A plugin is installed at user or project scope, loads at session start, runs hooks outside the sandbox, and a reload can invalidate the prompt cache. Propose-on-fit for plugins must be suggest-only and must print a command for the human to run. Auto-insert for plugins must be impossible by construction, not by prose.
5. **The pin cannot mean what it means for skills.** For anything installed from `claude-plugins-official` the client refuses a SHA `ref` and the entries are re-pinned by bot nearly daily. The index records a reviewed SHA; the user installs whatever the marketplace points at that day. A trust tier must be a property of (plugin source, SHA), never of a name.
6. **BEHAVIOR-01 stays unsolved for prose** (skills, commands, agent prompts that change meaning under a stable name). It is tractable for the executable surface (hooks, MCP launchers, `bin/`) by diffing a capability fingerprint between SHAs. Do not claim more than that.

## Measured landscape (all checked 2026-11-20)

| Fact | Value | Source |
|------|-------|--------|
| Official marketplace entries | 317 (261 remote, 55 relative path, 1 `command`) | `raw.githubusercontent.com/anthropics/claude-plugins-official/main/.claude-plugin/marketplace.json` |
| Official: SHA-pinned remote entries | 261 of 261 | same file |
| Official: entries with no `author` | 82 of 317 (148 distinct author strings) | same file |
| Official: entries declaring `license` or `relevance` | 0 and 0 | same file |
| Official `renames` map | 11 entries | same file |
| Official pin churn | bot commits `bump(<plugin>): old -> new` several times per day (e.g. 2026-11-20 16:06Z, 2026-11-19, 2026-11-18) | GitHub commits API, same path |
| Community marketplace (`claude-community`) entries | 2,283 (1,876 `url`, 400 `git-subdir`, 7 relative) | `anthropics/claude-plugins-community/.../marketplace.json`, 1.5 MB |
| Community: SHA-pinned | 2,273 of 2,276 remote entries (3 unpinned) | same file |
| Community: `category` present | 159 of 2,283; `author` present 36; `license` 0 | same file |
| Community: description text | about 815,000 characters in total | same file |
| Community: distinct GitHub owners | 1,765 (188 entries use `owner/repo` shorthand in `git-subdir.url`) | same file |
| Community: separator-collision name pairs | at least 5, e.g. `ai-dev-kit` / `ai-devkit`, `auto-research` / `autoresearch` | same file |
| Community `renames` map | 4 entries | same file |
| Community upstream status | README: "read-only mirror ... synced nightly from Anthropic's internal review pipeline", PRs closed automatically. HEAD commit 2026-11-06 is a CI change; last plugin-entry change in the listing is 2026-10-13. Between 2026-11-06 and 2026-11-20 the file did not change | repo README, commits API |
| Anthropic's own rot handling | commits "remove 8 entries with unavailable upstream sources" and "remove 2 entries" (2026-08-12), "Remove aws-dev-toolkit community plugin" (2026-10-13) | community repo commits |
| Anthropic's own exec-surface finding | commit "deterministic static pin check for auto-exec MCP launchers" (2026-08-19) | community repo commits |
| Same plugin name in official and community | 166 names; 145 same source, 21 different source (e.g. `forge-skills`: `atlassian/forge-skills` vs `aneja5/forge-skills`; `skill-creator`: Anthropic's vs `aisa-one/skill-creator`) | cross-diff of the two files |
| `anthropics/knowledge-work-plugins` marketplace entries | 123, of which only 11 are relative-path (Anthropic's own); about 112 relist third-party repos (e.g. `noibu`, `tavily`, `zapier`); repo license Apache-2.0 | `.../knowledge-work-plugins/main/.claude-plugin/marketplace.json`, GitHub API |
| Unauthenticated GitHub API core limit | 60 requests per hour (`x-ratelimit-limit: 60`) | `api.github.com/rate_limit` |
| Existing catalog | 13 skills, 8 publishers, 25 KB, hand-written triggers, `loadCraftSkillCatalog` validates the whole file on every `craft-skill.match` | `sdk/shared/craft-skill-catalog.json`, `sdk/src/craft-skill-catalog.ts` |

Platform documentation consulted (all fetched 2026-11-20): `code.claude.com/docs/en/plugins/` pages `security.md`, `marketplace-reference.md`, `host-marketplace.md`, `loading.md`, `org.md`, `relevance.md`, `publish.md`, `anthropic-marketplaces.md`, plus the official repo README.

## Proposed phase labels used below

The roadmap does not exist yet. These labels are a suggestion so each pitfall has an owner.

| Label | Scope |
|-------|-------|
| **P-A** | Source-of-truth decision and scope cap (largely answered by this file) |
| **P-B** | Scanner, index file format, CI job, loud-failure contract |
| **P-C** | Plugin trust gate: schema and gate extension, capability fingerprint |
| **P-D** | Propose-on-fit for plugins, plus the measurement gate |
| **P-E** | Skill adoption pass (knowledge-work-plugins assessment, refresh of the 13 pinned skills) |

## Critical Pitfalls

### Pitfall 1: The index says one thing, the install does another (pin illusion)

**What goes wrong:** The index records `name@marketplace` at reviewed SHA S1. The user runs `/plugin install name@marketplace` and gets whatever the marketplace entry points at today (S2, S3, ...). The tier-A label and "reviewed" badge are then false for what actually runs. Auto-update widens the gap after install.

**Why it happens:** Facts verified in the docs on 2026-11-20:
- Before a `name@marketplace` install Claude Code refreshes that marketplace's catalog first (`loading.md`, "When Claude Code refreshes a marketplace before an install"). The installed SHA is the live catalog's, not ours.
- A user cannot pin the official marketplace to a SHA: the marketplace-source `ref` as a full SHA "is refused for a marketplace with a reserved name, such as `claude-plugins-official`" (`marketplace-reference.md`).
- Official entries are re-pinned by bot nearly daily, so an index SHA is stale within days.
- Auto-update defaults to on for the official marketplace and off for community and other marketplaces (`loading.md`, "Which marketplaces and plugins auto-update").
- The client does enforce pins for the community catalog: "Where the `claude-community` catalog pins a plugin to a commit SHA, which it does for nearly every entry, Claude Code refuses to install a different commit" (`security.md`). That is a real guarantee, but only for that marketplace and only for entries that carry a SHA (3 of 2,276 do not).
- A manifest `version` string wins over the SHA for update detection, so an author can ship new code under an unchanged version in some setups and the cached copy will not move; the reverse (moving a marketplace pin while the plugin author keeps `version`) is equally opaque to a SHA-only index.

**How to avoid:**
- Make the trust tier a property of the tuple (marketplace, source repo owner and path, commit SHA, git tree id of the plugin path). Never of the plugin name.
- Record the git tree id of the plugin subdirectory next to the commit SHA. Monorepos relist one repo under several names (`carta/plugins` x3, `pendo-io/claude-pendo-plugin` x3, `qodo-ai/qodo-skills` x2 in KWP), so a commit bump that did not touch the plugin's tree must not invalidate its review, and one that did must.
- At suggestion time, after the user says yes (hit path only, one extra call is acceptable there), compare the marketplace's live entry SHA with the indexed SHA. If they differ, show the suggestion as "not reviewed at the current version" and drop the tier. Do not silently show the old badge.
- For the official marketplace say plainly in the suggestion text that the version cannot be pinned by the user and that auto-update may be on.
- Prefer suggesting from `claude-community` for reviewed entries where the client enforces the pin, when the same plugin is listed there with the same source.
- Copy the platform's own warning posture: the suggestion shows publisher, license, component inventory (hooks, MCP, bin) and the marketplace the install id points at.

**Warning signs:** A tier-A row whose `pinned_commit` differs from the live marketplace entry; a "verified_at" older than 14 days on a row that is still being proposed; any code path that compares plugin names instead of source tuples.

**Phase to address:** P-C (schema: tuple identity, tree id), P-D (live SHA comparison on accept).

---

### Pitfall 2: Behavior change under a stable name (BEHAVIOR-01, and the new executable half)

**What goes wrong:** A reviewed plugin changes after review. For a skill the change is prose and this project has no detector (BEHAVIOR-01 is parked pending integration-test infrastructure). For a plugin the same change can add a `PreToolUse` hook, swap an MCP launcher for `npx -y pkg@latest`, add a `bin/` executable (which Claude Code puts on the Bash tool's `PATH`), or add a monitor that starts a background shell command.

**Why it happens:** `security.md` states a plugin "can execute arbitrary code on your machine with your user privileges" and that hooks, monitors, MCP servers, LSP servers and mods run outside the sandbox. Anthropic's own warning text says it "cannot verify that they will work as intended or that they won't change."

**How to avoid:**
- Do not claim to solve BEHAVIOR-01. State in the milestone docs that it remains open for prose (skills, commands, agent prompts) and that the plugin work adds a narrower, tractable control only for the executable surface.
- Compute a **capability fingerprint** per (plugin, SHA): the sorted set of hook events and their command strings, MCP server entries (command, args, URL, transport), `bin/` file hashes, monitors, mods, LSP servers, declared dependencies, and the `userConfig` and `channels` fields. A SHA bump that changes the fingerprint demotes the entry to "needs re-review" automatically. A bump that leaves it unchanged may keep its tier, with the prose caveat attached.
- Derive the inventory from the platform's resolved view, not from hand-parsing. `claude --plugin-dir <dir> plugin details <name>` prints a `Component inventory` including hooks with their events and MCP and LSP servers (`security.md`, "Review a plugin before you install"). Entry-level components also matter: with no `plugin.json` "the entry is the manifest" including `mcpServers`, and with `strict: true` entry component fields are appended to the manifest (`marketplace-reference.md`). Community has 2 entries with inline `mcpServers` and 11 with `strict` set. A scanner that reads only `plugin.json` will under-report exactly these.
- Treat `launches unpinned code` as its own flag. Anthropic's community pipeline added a static pin check for auto-exec MCP launchers on 2026-08-19, which is direct evidence the risk is real. A plugin SHA pin does not pin what an `npx`, `uvx` or `docker run` launcher fetches at start. Flag `npx`/`uvx`/`bunx`/`pipx`/`docker` launchers without an exact version or digest.
- Flag `remote_mcp` (an `http` or `sse` MCP URL) separately. Server-side behavior under a stable URL cannot be pinned by any SHA. Remote-MCP plugins are permanently tier C and never proposed proactively.

**Warning signs:** A schema with `bundles_scripts: boolean` as the only executable-surface field (it is too coarse: hooks, MCP and `bin/` need distinct flags). A scanner test suite with no fixture that has an entry-level `mcpServers`.

**Phase to address:** P-C (fingerprint and flags), P-B (scanner uses the platform's inventory command).

---

### Pitfall 3: Typosquatting and name confusion (measured, not hypothetical)

**What goes wrong:** The user sees `forge-skills` or `skill-creator` and installs a different publisher's plugin than the one the suggestion described.

**Why it happens:** Evidence in today's data:
- 21 of the 166 names present in both official and community point at different sources (`forge-skills`: `atlassian/forge-skills` in official, `aneja5/forge-skills` in community; `skill-creator`: Anthropic's relative path in official, `aisa-one/skill-creator` in community).
- Separator collisions exist inside the community file (`ai-dev-kit` / `ai-devkit`, `auto-research` / `autoresearch`, `billing-plane` / `billingplane`, `design-with-claude` / `designwithclaude`, `dj-claude` / `djclaude`). No non-ASCII names were found today, but the platform only warns, not blocks, on third-party plugin names that "read as" Anthropic's own (`marketplace-reference.md` validation table).
- `author.name` is free text and absent on 82 of 317 official entries and 2,247 of 2,283 community entries, so it cannot be the publisher identity.
- Install id is `entry-name@marketplace` and the entry name can differ from the manifest name (`loading.md`, "Entry name and manifest name"), so a suggestion that quotes the manifest name can name a plugin the install command does not resolve.
- GitHub handles are mutable. The existing allowlist keys publishers by handle (`coreyhaines31`, `obra`, ...). A renamed or abandoned and re-registered handle would inherit the allowlist entry.

**How to avoid:**
- Key every record on (marketplace, entry name, source owner/repo, subpath) and print the full `name@marketplace` plus `owner/repo` in every suggestion. Never print a bare name.
- Publisher identity comes from the source repository owner, not from `author`. Record the GitHub numeric owner id at index time (one `GET /repos/{owner}/{repo}` for curated rows) and fail the scan when an allowlisted handle resolves to a different id. (MEDIUM: id immutability is general GitHub behavior, not re-verified today.)
- Normalize names (case, `-`, `_`, `.`) and refuse to propose a plugin when a different-source sibling exists in any scanned marketplace, unless the publisher is allowlisted and the owner id matches.
- Cross-marketplace name equality never implies identity. The existing allowlist should be extended with a `kind: marketplace-host` exclusion: being listed in Anthropic's marketplace confers no publisher trust (see Pitfall 5).

**Warning signs:** A lookup keyed by `name` alone; a test fixture set containing no colliding pair; a suggestion string missing `@marketplace`.

**Phase to address:** P-B (collision detection in scan), P-C (identity tuple, owner id).

---

### Pitfall 4: Hooks on every tool call, and the cost lands on the whole session

**What goes wrong:** The user accepts a plugin that registers `PreToolUse` or `PostToolUse` hooks. Every tool call now spawns a process outside the sandbox, forever, in every project at user scope. This silently reverses the v5.2 premise (the cost is the call). It can also interact with Buildomator's own hooks: `hooks/hooks.json` already registers `PreToolUse` and `PostToolUse` handlers, and the open COMPAT-06 residual shows hook ordering and single-fire election are already delicate.

**Why it happens:** Plugin hooks are first-class and run with full user permissions. `loading.md` also documents a silent failure: when two enabled plugins share a manifest name, "the hooks of one of them are left out," visible only in the `/plugin` Errors tab. Installing or reloading can invalidate the prompt cache mid-session (`loading.md`, last section).

**How to avoid:**
- Hard rule in the gate: any plugin whose fingerprint contains a hook on `PreToolUse`, `PostToolUse`, `UserPromptSubmit`, `Stop`, `SessionStart` or any monitor is never proposed proactively. It may appear only when the user explicitly asks for plugins in that domain, with the hook events listed and a plain "this runs on every tool call" line.
- Show component counts in every suggestion (skills, commands, agents, hooks, MCP servers). Each adds permanent context or process cost, and an MCP server adds its tool list to every later turn.
- Check for same-name collisions with plugins already installed (read `~/.claude/plugins/installed_plugins.json` on the hit path) and for overlap with Buildomator's own hook events.

**Warning signs:** A tier assignment that ignores hook event names; a suggestion template without a component-count line.

**Phase to address:** P-C (hook rule), P-D (suggestion template).

---

### Pitfall 5: Transitive trust through relisting marketplaces

**What goes wrong:** A curated "Anthropic" source is treated as vendor-official end to end. It is not. `anthropics/knowledge-work-plugins` lists 123 entries and only 11 are Anthropic's own relative-path plugins; about 112 are third-party repos (`noibu`, `tavily`, `zapier`, `desktop-commander`, and others). The community mirror is 2,283 plugins from 1,765 owners. The existing catalog's first vendor-official publisher would be Anthropic, but a marketplace hosted by Anthropic does not make its relisted entries Anthropic's.

**Why it happens:** The README for the official repo says Anthropic "does not control what MCP servers, files, or other software are included in plugins," and the community README says entries passed "automated security scanning," which is a different claim from review. Plugin `dependencies` can also pull other plugins, across marketplaces only if the host lists them in `allowCrossMarketplaceDependenciesOn`.

**How to avoid:**
- Split two fields that the current schema fuses: `publisher` (the source repo owner) and `listed_via[]` (marketplaces that list it). Trust attaches to `publisher` only. A marketplace host never promotes a tier.
- A KWP-style source feeds the allowlist workflow as a discovery source. A row enters the index only if its own source owner is allowlisted by a human, exactly as the 8 current publishers were.
- Resolve and gate the full dependency closure. A plugin whose dependency is unindexed or lower tier takes the lower tier.
- "Anthropic verified" badges on the web catalog and "automated security scanning" claims are inputs, never gate outputs. Record them if wanted, but do not map them to tier A.

**Warning signs:** `publisher` set to `anthropics` for any KWP entry that is not a relative path; a gate that reads `kind: vendor-official` from the marketplace owner.

**Phase to address:** P-A (decision), P-C (schema split, closure).

---

### Pitfall 6: A partial scan quietly shrinks the index (and a gate that always passes)

**What goes wrong:** A scan hits a rate limit, a truncated download, an HTML error page served with status 200, or a schema change, and commits a smaller index. Nothing is red. Rows vanish, approvals orphan, and proposals stop without anyone noticing.

**Why it happens in this repo specifically:**
- The existing watchers are written to never fail loudly. `bin/check-agentskills-release.sh` ends connectivity and npm lookups with `|| exit 0` ("never wedge cron"). Copying that template for a scan that commits data makes "failed" and "nothing changed" indistinguishable.
- The existing match call is `bm-sdk query craft-skill.match ... 2>/dev/null || echo '{"candidates":[]}'` (`workflows/quick.md` Step 2.1). A catalog that fails to load looks exactly like a task with no match. The same silent-empty pattern would hide a corrupted index.
- Project memory already records two instances of a gate that silently passed (BSD `grep \|` alternation; the `check.config-gates` workstream misread).
- The unauthenticated GitHub API limit is 60 per hour (measured). Any per-repo API call across hundreds of entries fails mid-run unauthenticated.
- Anthropic's own pipeline removes entries for "unavailable upstream sources" in batches, so some real disappearance is normal and must be distinguishable from a scan fault.

**How to avoid:**
- **Incremental by SHA, not by crawl.** The marketplace entry already carries the SHA, which is the change signal. A weekly run needs no per-repo API call for entries whose (source, SHA) pair is already indexed. Only new or changed pairs are fetched. Steady state is likely tens of fetches. Only the bootstrap is heavy, and the bootstrap is bounded by the curated cap.
- **The scan never deletes.** It can only add, update, or mark a row `unavailable_since`. Removal is a human edit, or follows an explicit `renames` null mapping.
- **A run record with counts**: fetched, parsed, unchanged, changed, failed, skipped, per source. Exit non-zero if `failed > 0`, if any source returned fewer entries than 95 percent of its previous count, or if any allowlisted row went missing without a rename or null mapping. Commit the run record with the index.
- **Parse by schema, then assert counts**: reject a marketplace file that is not valid JSON, lacks `plugins`, or whose entry count dropped more than a set fraction. Treat a 200 response with a non-JSON body as a failure.
- **Rate limits abort, they do not skip.** On a 403/429 or `x-ratelimit-remaining: 0`, stop with a non-zero exit and a resume cursor. Run the scan in CI with the job's token (the Actions per-repository ceiling is believed to be 1,000 requests per hour; MEDIUM, not re-verified).
- **Staleness is visible at read time.** Put `last_complete_scan` and per-source `upstream_last_changed` inside the file the matcher already reads. The proposer then refuses or labels an index older than N days at zero extra cost.
- **Test the gate on known-bad input**: a fixture with a truncated JSON body, a source returning 0 entries, and a missing allowlisted row must each fail. A gate not proven to fail on bad input is not shipped.
- **Do not reuse the silent-empty fallback** for the plugin path. Distinguish `candidates: []` (no match) from `error: index_unreadable`, and surface the latter once per session.
- Do not treat "unchanged" as "healthy". The community mirror is described as synced nightly, yet its entry list was unchanged from 2026-10-13 and the file did not change between 2026-11-06 and 2026-11-20. Record the upstream's last commit date and flag a frozen source.

**Warning signs:** Any `|| true`, `|| exit 0` or `2>/dev/null` on the scan path; an index whose entry count only ever decreases; a CI job that has never been seen red.

**Phase to address:** P-B (all of the above).

---

### Pitfall 7: Renames, moved sources and dead repos

**What goes wrong:** A rename appears as a removal plus an addition, orphaning the human approval and the sticky pin. A repo transfer or owner rename moves the source under a new owner, which looks identical to a hijack. A force-pushed repo leaves the pinned SHA unreachable and install fails.

**Why it happens:** Both Anthropic marketplaces maintain a top-level `renames` map (11 entries official, 4 community), and `host-marketplace.md` says to treat it as append-only history where "Claude Code follows the chain from the oldest name." `git-subdir` accepts `owner/repo` shorthand (188 community entries), which a naive `new URL()` parser rejects or misparses, silently dropping the row.

**How to avoid:**
- Apply each source's `renames` chain before diffing, and migrate approvals and records along the chain. A `null` target means removed upstream: mark `unavailable_since`, keep the row, require a human to retire it.
- Write the entry parser against the platform's source types (`github`, `url`, `git-subdir`, `npm`, `archive`, `command`, relative) and unit-test shorthand, `ref`+`sha`, and missing `sha`. An unrecognized source type is a loud scan error, never a skip.
- For the curated rows only, verify the pinned SHA is reachable and the owner id is unchanged on each run.
- Name renames are marketplace-scoped. The same plugin renamed in one marketplace is not renamed in the other.

**Warning signs:** The entry count reported by the scanner differs from `plugins.length` of the source file; a scan that logs "skipped N entries" without failing.

**Phase to address:** P-B.

---

### Pitfall 8: Building a surface the platform owner is retiring

**What goes wrong:** The scanner is built around `claude-plugins-official`'s `marketplace.json`, and the third-party half of that file disappears. Or it is built around the community mirror and that mirror is restructured or frozen.

**Why it happens (checked 2026-11-20):** The official README says third-party submissions moved to `claude.ai/directory/manage`, that `.claude-plugin/marketplace.json` "is being phased out for third-party plugins," and that over time it reduces to Anthropic's own plugins. The community repo is a read-only mirror of an internal pipeline. The claude.ai directory is separate from both marketplaces and reaches Claude Code as `name@synced` through account sync (`anthropic-marketplaces.md`, `loading.md`), where hooks and MCP servers load "with the same trust as a marketplace plugin you installed." No documented API exists for the directory or for `claude.com/marketplace/plugins`.

**How to avoid:**
- Treat the marketplace files as pluggable source adapters in a config list, each normalized to one thin internal record. One adapter failing marks its source `unavailable` and keeps last-good rows with `stale_since`; it never empties the index.
- Make the unit of trust the source tuple (owner, repo, path, SHA), independent of any marketplace, with `listed_via[]` as a non-load-bearing list. If a plugin migrates to a different marketplace, or is only reachable as `@synced`, the record stays valid.
- Detect "already installed" from `installed_plugins.json`, `enabledPlugins` and `@synced` before suggesting, on the hit path only. Today a user can already hold the plugin through account sync and we would suggest it.
- Express triggers in the platform's `relevance.signals` vocabulary (`cwd`, `cli`, `hosts`, `filesRead`, `manifestDeps`) plus our one extra field (GSD phase text). The curated data then stays portable if Anthropic opens suggestions to individual users, and the extra field is the visible reason for our feature to exist.
- Write a sunset criterion in the requirements: if Claude Code suggests plugins to non-admin users by default, or if the claude.ai/desktop conversation suggestion (documented in `org.md` as already active "whether or not you set `pluginSuggestionMarketplaces`" in cloud and desktop Code tab) reaches the terminal, retire the plugin-suggestion half and keep only the GSD-context triggers.
- Use the platform's own `claude plugin validate` and `claude plugin details` as the parser of record where possible, so schema evolution (`pluginRoot`, `engines`, `command` sources, `archive`, `headersHelper` all appeared in recent versions) is absorbed by upgrading the CLI rather than by editing our parser.

**Warning signs:** A scan whose only configured source is the official file; no written sunset condition; hand-rolled marketplace semantics (strict mode, relative paths) in our code.

**Phase to address:** P-A (decision and sunset criterion), P-B (adapters).

---

### Pitfall 9: Redundant surface, low-precision triggers, suggestion fatigue

**What goes wrong:** Buildomator nags about plugins that the built-in Discover tab already lists, or fires on a loose keyword ("database" matches 39 official entries), and users learn to dismiss everything.

**Why it happens:** The existing catalog's trigger style (`seo`, `indexing`, `sitemap`) is tuned for 13 niche skills. Applied to a vendor-connector ecosystem it fires on any phase mentioning a product category. Most official entries are vendor MCP connectors, where the only honest relevance signal is that the project already uses the product, which is an ad when it does not.

**How to avoid:**
- Match the platform's own fatigue caps at minimum. `relevance.md`: at most once every three sessions per plugin across both surfaces, the session-start notice stops after two total shows, nothing after install. Add: persistent dismissal per (plugin, project) in the existing content-hash ledger style, a per-session cap of one suggestion, and no suggestions in autonomous mode.
- Require evidence of use, not a category word: a named tool in phase text, or a manifest dependency, or a CLI name already present. One generic keyword is never enough.
- Veto list for overlap with what Buildomator and its upstreams already do natively: code review, planning, debugging, git workflow and commit helpers, TDD, brainstorming, worktrees. The official marketplace's own plugins (`commit-commands`, `code-review`, `feature-dev`) sit squarely inside that set. Carry an `overlaps_native: [bm skill ids]` field and make the pre-filter drop on it.
- **Build the precision harness before the suggestion.** Replay the phase and quick-task descriptions of this repo's `.planning` history (and any other available corpus) through the pre-filter and hand-judge every hit. Ship only if hits per 100 tasks are very low and every hit is defensible. This is the same measurement-first move that withdrew v5.2.
- Wording: "listed in `<marketplace>` by `<owner>`", never "recommended". A suggestion that reads as an endorsement of vendor marketing is a trust cost for Buildomator.
- Keep the one thing the platform cannot do: match on GSD artifacts (phase goal, requirement text). If a trigger could equally be computed from cwd, files read or CLI names, delete it and let the platform's `relevance` handle it once an administrator or the platform enables it.

**Warning signs:** More than a handful of triggers per entry; triggers that are single common nouns; no dismissal persistence; the suggestion appears in `autonomous`.

**Phase to address:** P-D (and the veto field in P-C).

---

### Pitfall 10: Token and latency regression from a feature whose job is to be silent

**What goes wrong:** The no-suggestion path gets slower or larger. Candidate mechanisms in this codebase:
- A second `bm-sdk query` for plugins beside `craft-skill.match`. Each call is about 110 ms (PROJECT.md, measured in v5.2) and the match already runs in `quick`, `discuss-phase`, `autonomous`, `plan-phase`, `debug`, `verify-work`, `code-review`, `secure-phase`, `ui-phase` (grep of `workflows/` for `craft-skill`). The quick-flow block also spawns an extra `node -e` filter process after the query.
- Growing the catalog file. `loadCraftSkillCatalog` parses and schema-validates the entire file on every match. The current 13-entry file is 25 KB (about 1.9 KB per row). At 2,600 rows with descriptions the same row shape is roughly 5 MB, and the community descriptions alone are about 815,000 characters (on the order of 200K tokens if they ever reached context). The per-call parse cost at that size is unmeasured (LOW), which is the point: measure before building.
- Importing the index through a TypeScript `import` of JSON, which esbuild would inline into the SDK bundle and raise the constant parse cost of every `bm-sdk query`, not just matches. Today the catalog is read from disk at runtime (`resolveCatalogPath`), which is correct.
- Any hook, `SessionStart` read, `CLAUDE.md` line, or `init.*` bundle field that mentions plugins.
- Accepting a good suggestion has its own session-wide cost: the plugin's skills, commands and MCP tool definitions are added to every later turn, and a mid-session reload can invalidate the prompt cache.

**How to avoid:**
- **Extend the existing call, do not add one.** `craft-skill.match` returns plugin candidates from the same trigger pre-filter in the same invocation. Zero new queries, zero new spawns on the no-hit path.
- **Split the data by read frequency.** A tiny `plugin-triggers` section (id, triggers, tier, overlap flags) is what the matcher reads every time. Per-plugin detail (summary, fingerprint, components, license text) lives in separate files read only on a hit. Never validate the detail on the no-hit path.
- **Keep the index out of the bundle**: a test that fails if `sdk/dist` grows by more than a small allowance, and one that fails if the index file is imported rather than read.
- **Nothing at startup**: add tests asserting `hooks/hooks.json` is byte-identical, `init.*` bundle sizes are unchanged, and no plugin string reaches `CLAUDE.md` or the SessionStart message. This follows the pattern of `tests/config-gates-adoption.test.cjs`.
- **A measurement requirement written into the roadmap before the code**: wall time and bytes read on the no-hit path, before and after, on a real task description, with a stated budget. If the delta is not at the noise floor, the feature does not ship in that form. Accept honestly that the floor is not zero: the existing match is already one query per flow, so "zero added" means zero delta, not zero.
- On accept, show a one-line cost note from index data (component counts) and the platform's `claude plugin details` command for the exact inventory.

**Warning signs:** A second `bm-sdk query` line in any workflow; the catalog file growing past tens of KB without a split; `sdk/dist` changing size in the diff; a plugin id appearing in a hook or init payload.

**Phase to address:** P-B (file layout split), P-D (single-call extension, measurement gate).

---

### Pitfall 11: Treating a plugin like a skill: ephemeral injection does not exist, and install is a session-wide act

**What goes wrong:** The skill pipeline (ephemeral injection into one agent, one-time approve, auto-insert in `autonomous` when allow-gated) is reused for plugins. A plugin cannot be scoped to one agent or one task. Installing writes user or project state, and a project-scope entry in `.claude/settings.json` reaches every collaborator who clones (`loading.md`, "Plugins shared through a repository"). If an agent runs the install, a poisoned README or issue text that steers the matcher toward a curated entry becomes an agent-executed install.

**How to avoid:**
- Plugin proposals are suggest-only. Enforce it in code: the schema carries `proposal_mode: "suggest_only"` for every plugin row, the insert path rejects the type, and a test proves `autonomous` cannot reach an install for a plugin row. This follows the spirit of CAT-06 but must not inherit "allow-gated auto-insert."
- Never write `enabledPlugins`, `extraKnownMarketplaces` or run `claude plugin install` from an agent. Print the exact command (`/plugin install name@marketplace`, which "opens the plugin's details in the `/plugin` panel, where you install it" per `publish.md`/`install` docs, so the platform's trust warning is shown to the human).
- Treat the task description as untrusted input to the matcher (it is already passed as one quoted argument). Matching must be allowlist-only: an attacker can steer which curated row matches, never add one.
- Managed environments: a suggestion for a marketplace blocked by `strictKnownMarketplaces` or `blockedMarketplaces` would be a dead end. Do not read managed settings; instead phrase the command as a request the platform can refuse and say so.

**Warning signs:** Any reuse of `craft-skill-insert` for plugin rows; an `allow` flag consulted for plugins; agent tool grants that include Bash for an install path.

**Phase to address:** P-C (schema, type rejection), P-D (tests).

---

## Moderate Pitfalls

### Pitfall 12: Licensing columns do not survive the change from skill to plugin

**What goes wrong:** The SPDX policy is applied unchanged. Facts: 0 of 2,600 marketplace entries declare a `license`. The `block` list includes `NONE`, `NOASSERTION` and `UNLICENSED`, so a literal application blocks nearly every vendor connector plugin, while a lenient default passes closed-source code.

**What changes for plugins:**
- Redistribution obligations shrink. The `obligations` strings in the catalog describe what happens "with any copy of the skill text." For a plugin we never copy or inject: the user installs from the publisher. Keep the SPDX field as information, but the obligation text should describe use terms, not copy duties.
- A new axis appears: **service dependency.** Most vendor plugins are thin connectors to a paid or account-bound service. The SPDX license covers the connector code; the service has terms of service, data processing and cost. Add `requires_account` and `service_terms_url`, and show them. This is not an SPDX question and the existing gate cannot express it.
- License must be read per source path, not per repository. `carta/plugins`, `pendo-io/claude-pendo-plugin` and `qodo-ai/qodo-skills` each host several plugins; a repo-level license can differ from a subdirectory license. The knowledge-work-plugins repo is Apache-2.0 at repo level (GitHub API, 2026-11-20); each of its plugin directories should still be checked for its own LICENSE before any "included in the craft catalog" claim.
- Metadata copying: names, URLs and SHAs are facts. Descriptions are vendor-authored text with no license on the marketplace entry. Do not reproduce them. The existing catalog already authors its own `summary`; keep that rule and cap summary length. The Apache-2.0 on the community mirror repo covers Anthropic's contributions, not necessarily each third-party description. (This is engineering judgment, not legal advice.)
- Trademark and endorsement: use plain-text names, no logos, and the "listed in" wording from Pitfall 9.

**Prevention:** Extend `licensePolicy` with a `service_connector` class and a per-row `license_source` (file path read) field. Fail the scan when the license cannot be read from the plugin's own path, rather than inheriting a repo-level answer silently.

**Phase to address:** P-C.

### Pitfall 13: Reading the knowledge-work-plugins assessment as a trust shortcut

**What goes wrong:** KWP is described as code-free and so "exactly the shape the gate prefers." True for the 11 relative-path entries (verify per plugin; the milestone text asserts it and this research did not clone them). It is false for the other roughly 112 entries in the same marketplace file, which are third-party repos with arbitrary components.

**Prevention:** The skill-adoption pass (P-E) must name the 11 plugins explicitly, check each plugin's `skills/` for `scripts/`, hooks and MCP files, and add skills (not plugins) to the existing craft catalog by the existing allowlist route. Adding Anthropic as a publisher is a one-time human allowlist decision with `kind: vendor-official` on the repo owner.

**Phase to address:** P-E.

### Pitfall 14: Weekly cadence mismatched to the data

**What goes wrong:** A weekly cron scans sources that change in bursts (official bumps daily; community entries changed on 2026-08-11 to 08-24, 2026-10-01 to 10-13 and then not at all in the observed window). Weekly is both too slow for the official churn and mostly empty for community.

**Prevention:** Because the scan is SHA-incremental, run it weekly but make the output a delta report, not a full rewrite; most weeks the report says "no change in N sources" with the source freshness line. Do not add a daily job.

**Phase to address:** P-B.

### Pitfall 15: Schema creep in the closed catalog schema

**What goes wrong:** The v4.9 catalog is a closed 18-key schema with no-vendoring tests and CJS/SDK twin readers that must stay in parity. Plugin rows need at least tuple identity, tree id, fingerprint, per-component flags, owner id, service fields, proposal mode, review expiry and `listed_via`. Folding them into the skill entry shape weakens the closed-schema guarantee, and the dual twins (CJS and SDK) double every change.

**Prevention:** A separate `plugin-index` file and reader with its own closed schema, sharing only the publisher allowlist and license classifier by reference. Land the schema and parity tests before any scanner output exists.

**Phase to address:** P-B/P-C.

### Pitfall 16: Approval and pin records that cannot express "this exact tree"

**What goes wrong:** The existing record is a 40-hex pinned commit verified against the checkout HEAD plus a `pins.json` content hash. Plugins are never checked out by us, so the HEAD check does not exist, and a content hash of what? The plugin directory as installed by Claude Code is under `~/.claude/plugins/cache/<marketplace>/<plugin>/<version>/` and is not ours to read reliably.

**Prevention:** Make the recorded integrity value the git tree id of the plugin path at the reviewed SHA, comparable against the marketplace entry's live SHA by one `git ls-remote`-class call on accept. Do not invent a hash of installed files.

**Phase to address:** P-C.

## Minor Pitfalls

### Pitfall 17: Bootstrapping over-collects

Indexing everything once "to see what is there" creates a corpus that must then be maintained or pruned. Bootstrap only the allowlisted publishers' plugins plus an explicit seed list.

### Pitfall 18: Counting claims drift

The 532, 315, 31,904 and 13 figures in the milestone text match no catalog (today: 317, 2,283, 123). Any README or marketing line must quote the exact source and date or omit the number. A stale count is a trust bug.

### Pitfall 19: Banned punctuation and words slipping into generated index text

Generated summaries and scan reports are product text. The project rule (no em-dashes, no en-dashes, and the project's banned word list) needs a test on the index and on the report templates, written to fail on known-bad input (BSD `grep -E`, or a short node check).

### Pitfall 20: Network at suggestion time

A live "is this still current" check is valuable (Pitfall 1) but must run only after the user asks to proceed, with a short timeout and a graceful "could not verify" state. Never on the match path.

## Maintenance reality (blunt)

Estimates, not measurements (LOW confidence). Compare with the 8 to 16 hours per month used to reject forking Claude Code.

| Scope | Recurring human work | Estimate |
|-------|----------------------|----------|
| Curated index, cap 60 rows, SHA-incremental scan, hand-written triggers | triage weekly delta, re-review rows whose fingerprint changed, new-candidate reviews at 20 to 40 minutes each, parser upkeep as the platform adds source types and fields | 3 to 6 hours per month |
| Full-ecosystem index (2,600 rows) with generated categories and descriptions | the above plus taxonomy upkeep for 2,100 rows lacking a category, license reads per repo, collision triage, dead-source triage (Anthropic itself prunes entries in batches), false-positive complaints | not sustainable by one person; plausibly exceeds the fork estimate |

Parts of this milestone that will not survive their own maintenance:
1. **A category taxonomy over thousands of plugins.** The platform's `category` is free-form and missing on 93 percent of community entries; the project would own every classification.
2. **A weekly crawl of the whole community catalog as the product.** The data is a nightly mirror that changed on a handful of days per quarter in the observed window; most weeks are empty and the effort is all in guarding against the weeks that are not.
3. **Hand-rolled marketplace semantics** (strict mode, relative paths, entry-level components, source types). The platform ships these in monthly releases.
4. **Plugin-name-based approvals.** They rot on every rename.
5. **Any suggestion trigger that duplicates `relevance.signals`.** The platform will keep improving that and our copy will lag.

What would make it survive: a hard row cap enforced by a test, a mandatory `review_by` date on every row after which the proposer silently skips it (rot becomes self-expiring instead of needing a human to prune), an automated delta report that is silent when nothing changed, the platform's own CLI as parser, and a written sunset criterion (Pitfall 8). Given the project's two recent withdrawals on measurement, the honest default is: ship P-A through P-C with a small curated set first, build the precision harness in P-D, and let the harness decide whether proactive suggestion ships at all.

## Do not build (candidates for withdrawal)

| Do not build | Reason | Do instead |
|--------------|--------|------------|
| A full-ecosystem categorized index | Pitfalls 6, 12, maintenance table; no category or license data to derive from | Curated, capped, allowlisted index |
| Plugin auto-insert or any agent-run install | Pitfall 11; no ephemeral analogue; project-scope installs reach collaborators | Suggest-only, print the command |
| Proactive proposals for plugins with hooks, monitors, remote MCP or unpinned launchers | Pitfalls 2, 4 | List only on explicit user request |
| Triggers computable from cwd, files, CLI or hosts | Pitfall 9; duplicates `relevance` | GSD-artifact triggers only |
| A claim that BEHAVIOR-01 is solved | Pitfall 2 | Narrow fingerprint control, state the limit |
| Any startup, hook, init-bundle or CLAUDE.md surface | Pitfall 10 | Extend the existing match call |
| Trust tiers inherited from marketplace host | Pitfall 5 | Publisher-owner allowlist only |

## Phase-Specific Warnings

| Phase | Likely pitfall | Mitigation |
|-------|----------------|------------|
| P-A source decision | Treating one file as authoritative; building on the phased-out surface; no sunset criterion | Adapter list (official, community, KWP as discovery only); write the sunset criterion; cap at 60 rows |
| P-B scanner and index | Silent partial scan; rate limits; rename as delete; shorthand source parse; bundle growth; copying the `|| exit 0` watcher template | SHA-incremental, never-delete, run record with exit codes, shrink guard, known-bad fixtures, separate trigger and detail files |
| P-C trust gate | Name-keyed trust; marketplace-host trust; fused `publisher` and `listed_via`; coarse `bundles_scripts`; license columns that block everything or nothing | Source-tuple identity, owner id check, fingerprint with distinct hook/MCP/bin/launcher flags, `service_connector` class, dependency closure |
| P-D propose-on-fit | Second query per flow; low-precision triggers; fatigue; nag in autonomous; stale badge on a moved pin | Single-call extension, precision harness before shipping, platform fatigue caps plus persistent dismissal, suggest-only enforced in code, live SHA compare on accept |
| P-E skill adoption | Assuming all KWP entries are code-free; license read at repo level; re-pinning the 13 skills without a diff review | Name the 11 Anthropic plugins, per-path license and script check, review the diff between old and new pinned SHAs before updating `verified_at` |

## Sources

Platform documentation (HIGH, fetched 2026-11-20):
- https://code.claude.com/docs/en/plugins/security.md (trust warning text, what a plugin can run, community pin enforcement, `plugin details` inventory)
- https://code.claude.com/docs/en/plugins/marketplace-reference.md (source types, `sha`/`ref`, reserved names, `renames`, strict mode, SHA `ref` refused for reserved marketplace names)
- https://code.claude.com/docs/en/plugins/host-marketplace.md (renames append-only chain, versioning, auto-update, `forceRemoveDeletedPlugins`)
- https://code.claude.com/docs/en/plugins/loading.md (version computation, refresh before install, auto-update defaults, name conflicts and dropped hooks, synced plugins, prompt-cache reload)
- https://code.claude.com/docs/en/plugins/org.md (control matrix, `pluginSuggestionMarketplaces`, conversation suggestions in cloud and desktop)
- https://code.claude.com/docs/en/plugins/relevance.md (signals vocabulary, fatigue caps, admin gating)
- https://code.claude.com/docs/en/plugins/publish.md and https://code.claude.com/docs/en/plugins/anthropic-marketplaces.md (directory submission, official vs community vs third-party, claude.ai directory separate from marketplaces)
- https://github.com/anthropics/claude-plugins-official (README: submissions moved to claude.ai/directory/manage, `marketplace.json` phase-out for third parties)
- https://github.com/anthropics/claude-plugins-community (README: read-only nightly mirror; commit history for removals and pin-check CI)

Measured directly (HIGH, 2026-11-20): the three `marketplace.json` files listed in the landscape table, GitHub commits API for the official and community repos, `https://api.github.com/rate_limit`, GitHub repository metadata for `anthropics/knowledge-work-plugins` and `anthropics/claude-plugins-community`.

Project files read: `.planning/PROJECT.md`, `.planning/ROADMAP.md` (Backlog), `sdk/shared/craft-skill-catalog.json`, `sdk/src/craft-skill-catalog.ts`, `sdk/src/query/craft-skill.ts`, `workflows/quick.md` (Step 2.1), `hooks/hooks.json`, `bin/check-agentskills-release.sh`.

Unverified or estimated (flagged where used): Actions token rate ceiling, GitHub owner-id immutability, per-call parse cost of a large index, maintenance hours, and the claim that the 11 KWP relative-path plugins are code-free (asserted by the milestone text, not cloned here).

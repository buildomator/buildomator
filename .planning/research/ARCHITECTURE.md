# Architecture Patterns: Weekly-Scanned Plugin Index on the Craft-Skill Catalog

**Domain:** plugin and skill ecosystem index, integrated into the v4.9 craft-skill catalog and propose-on-fit system
**Milestone:** v5.3 Plugin and Skill Ecosystem Catalog
**Researched:** 2026-11-20
**Overall confidence:** MEDIUM-HIGH (repo facts were read or executed here; Claude Code behavior is from official docs; the items marked UNVERIFIED are called out)

## Summary of the calls

| Question | Recommendation |
|----------|----------------|
| One catalog or two | Two. A sibling plugin index, split into a small trigger file and a full entries file. Reuse the craft catalog's `licensePolicy` and `publishers` as the single policy owner. |
| Scan output | The scan never writes to a tracked file on its own. It writes a candidate index plus a diff report to a staging path, and a human-reviewed commit (or pull request on this repo) promotes it. Runtime never touches the network. |
| New vs reused | Reuse: the substring pre-filter, the license axis, the publisher allowlist, the full-sha pin field, tiering, the propose-on-fit step structure. New: the schema, the executable-component safety axis, a display-only proposal (no insert, no release, no pin record). |
| Call budget | **0 added `bm-sdk query` calls** on a normal run with no suggestion. Plugin candidates ride inside the existing single `craft-skill.match` call. |
| Phases | 4. Phase 1 settles the source of truth. |
| Twin impact | Mirror the loader, validator, derive step and match extension in both twins, rebuild and commit `sdk/dist`, commit new files before running `build-bm --check`. The scanner is CJS-only on purpose. |

## Findings that change the milestone's premises (measured today)

These were read from the repo or fetched live on 2026-11-20. They matter more than any design choice below.

1. **The craft catalog is loaded eagerly in the startup path of every command, in both twins.** `bin/lib/craft-skill-catalog.cjs:281` runs `loadCraftSkillCatalog()` at module top level and `sdk/src/craft-skill-catalog.ts:344` does the same (`export const catalog = loadCraftSkillCatalog()`). Proof by execution: with `GSD_CRAFT_SKILL_CATALOG` pointing at a corrupt JSON file, `node sdk/dist/cli.js query check.config-gates` and `node bin/gsd-tools.cjs generate-slug "a b"` both crash with a JSON SyntaxError, although neither has anything to do with craft skills. (An override pointing at a missing file does NOT crash, because the resolver falls through to the next existing candidate. Use a corrupt file to test this, not a missing one.) At 13 entries and 25 KB this is invisible. Anything big placed in that file or module is parsed and validated on all 111+ call sites and any corruption is a global outage. This is the single strongest argument for a separate, lazily loaded plugin index.
2. **"Pinned commit verification" does not carry to plugins.** For skills it checks a local checkout at the pinned commit (`verifyLocalPin`) and records `skill_md_sha256` in `.planning/craft-skills/pins.json`. A plugin proposal has no local checkout: Claude Code fetches the plugin itself at install time. Per the marketplace reference, the pin lives in the marketplace operator's entry (`source.sha`, a full 40-char sha on `github`, `url`, `git-subdir` sources), not in anything Buildomator controls. A marketplace-level `ref` sha pin is refused for reserved names such as `claude-plugins-official`. So `pinned_commit` for a plugin means "the commit a human reviewed", shown honestly in the proposal, and cannot be enforced at install.
3. **The 11-plugin framing of `anthropics/knowledge-work-plugins` is stale.** Its `marketplace.json` today lists 123 plugins from 91 distinct owners (22 live in-repo as relative paths, which are the 11 named in PROJECT.md plus others; 59 `url` and 42 `git-subdir` sources point at third-party repos). 88 plugin names overlap with `anthropics/claude-plugins-official`, which lists 317 plugins from 202 distinct owners (163 `url`, 98 `git-subdir`, 55 relative, 1 `command`). The scan must dedupe on resolved (repo, path, sha), never on plugin name. Neither file carries a `license` field and neither carries a `relevance` block. License therefore comes from the source repository, not the marketplace entry, and is a scan step with a real `NOASSERTION` failure mode. (Fetched from raw.githubusercontent.com on 2026-11-20; HIGH for these counts on this date, volatile by nature.)
4. **Claude Code already has a native plugin-suggestion feature.** Marketplace entries may carry a `relevance` block (`signals`: `cwd`, `cli`, `hosts`, `filesRead`, `manifestDeps`) and Claude Code shows a spinner tip, a session-start line, or a Discover-tab pin, but only for marketplaces an administrator allowlists in `pluginSuggestionMarketplaces`. It never auto-installs. This overlaps in intent, differs in mechanism (file and command signals against allowlisted marketplaces, versus task-text triggers against a Buildomator-reviewed index), and is a free trigger source: where a scanned entry carries `relevance.signals`, harvest them as categorization input. Source: https://code.claude.com/docs/en/plugins/relevance.md (HIGH).
5. **Cost figure caveat.** The 110 ms per call figure is the project's recorded measurement. Timed here today, wall clock for `node sdk/dist/cli.js query craft-skill.match seo` was 0.31 s and for `check.config-gates` 0.75 to 0.89 s (single runs on a loaded machine, not a benchmark). The design below depends only on cost being per call and not per byte, which both numbers support. Phase 1 should re-measure on a quiet machine before anyone quotes a saved-milliseconds figure.
6. **Synthetic scale measurement** (node 22, identical entry shape duplicated): parse plus key walk of 100 entries 0.26 ms (0.09 MB), 1000 entries 2.5 ms (0.88 MB), 3000 entries 13 ms (2.65 MB). That is cheap per read but is paid on every call if loaded at startup, and a thousands-entry file also fails the "reviewed by a human" test (see Q4).

## Recommended Architecture

```
 (maintainer machine, network, weekly, never at runtime)
 sdk/shared/plugin-sources.json  (declared sources, each with a pinned snapshot sha)
        |
        v
 bin/scan-plugin-ecosystem.cjs   fetch marketplace.json at the snapshot sha
        |                        resolve each entry to (repo, path, sha), dedupe
        |                        fetch plugin.json + component inventory + LICENSE (SPDX)
        |                        deterministic categorize (category/tags/keywords + components)
        v
 staging dir (not tracked)  candidate plugin-index + plugin-index-diff.md
        |
        |  human reviews diff; promotes by reviewed commit / PR on this repo
        v
 sdk/shared/plugin-index/            (tracked, committed)
    plugin-triggers.json   small; proposable entries only; carries entries_sha256
    plugin-index.json      full entries; thousands allowed; read only on a trigger hit
        |
 (runtime, offline, deterministic)
        v
 craft-skill.match  (the ONE existing call)  ->  { candidates:[...], plugin_candidates:[...] }
        |                                         plugin_candidates key present only when non-empty
        v
 references/plugin-propose-on-fit.md  (read only on a hit)  ->  display-only proposal
```

### Component boundaries

| Component | Status | Responsibility | Talks to |
|-----------|--------|----------------|----------|
| `sdk/shared/plugin-sources.json` | NEW | The declared source list: marketplace repos, each with `snapshot_sha`. This IS the source of truth (see Q5). | scanner |
| `bin/scan-plugin-ecosystem.cjs` | NEW, CJS only | Network scan, resolve, dedupe, inventory, categorize, diff, stage. Maintainer tool. | git/GitHub API, staging dir |
| `sdk/shared/plugin-index/plugin-triggers.json` | NEW | Trigger to entry-id map for proposable entries only, plus `entries_sha256`. | match |
| `sdk/shared/plugin-index/plugin-index.json` | NEW | Full categorized entries, all scanned plugins incl. non-proposable. | match (on hit), scanner, tests |
| `bin/lib/plugin-index.cjs` and `sdk/src/plugin-index.ts` | NEW twins | Lazy loader, validator (closed key set, forbidden keys, 400 char cap), derive-triggers. No top-level load. | match, tests |
| `bin/lib/craft-skill-insert.cjs` (`case 'match'`, `matchCraftSkills`) and `sdk/src/query/craft-skill.ts` (`matchCraftSkills`, `craftSkillMatch`) | MODIFIED | Add the plugin lookup inside the existing match; add `plugin_candidates`. | plugin-index, trust gate |
| `bin/lib/skill-trust-gate.cjs` and `sdk/src/skill-trust-gate.ts` | MODIFIED | Add a plugin safety axis (executable components, runtime-fetched code). License axis and publisher check reused unchanged. | craft catalog policy |
| `references/craft-skill-propose-on-fit.md` | MODIFIED (1 to 2 lines) | Step 1 stop rule becomes "both lists empty"; pointer to the plugin reference. | surfaces |
| `references/plugin-propose-on-fit.md` | NEW | The plugin proposal procedure. Read only when `plugin_candidates` is non-empty. | surfaces |
| `workflows/discuss-phase.md`, `quick.md`, `autonomous.md` | MODIFIED (a sentence each) | Handle `plugin_candidates` after the existing Step 1 parse. No new bash block. | reference |
| `.planning/craft-skills/pins.json` and insert/release handlers | UNCHANGED | Skill-only. Plugins never write here. | none |
| `bin/check-*-release.sh` pattern | NEW sibling, optional | Cron notifier that the ecosystem moved (a source snapshot_sha behind its HEAD). Mail only, like the five existing watchers. | maintainer |

## Q1. One catalog or two

**Two files, shared policy.** Verified against `bin/lib/craft-skill-catalog.cjs` (the TypeScript loader mirrors it).

What the existing guard enforces, and why a shared file with a `type` discriminator breaks it:

- `ENTRY_KEYS` (18 keys) is a closed set: the validator requires every key present and rejects any key not in `ENTRY_KEYS` or `FORBIDDEN_KEYS`. It also caps every string at `MAX_STRING_LENGTH` 400. The point of the closed set is that "metadata and pins only, never a skill body" is a checkable property. A discriminated union (skill keys or plugin keys by `kind`) turns "exactly these 18" into "one of two sets", and a plugin entry that smuggled a body under a skill-shaped key would pass if the validator only checks membership in the union. You would have to fork the validator per kind anyway, so the union saves nothing.
- Three required fields have no plugin meaning: `skill_path`, `skill_name` (the insert path checks that SKILL.md frontmatter `name` equals it), and a non-empty `target_agents`. Filling them with placeholder values would be false data that the insert path then trusts.
- The file and the `version: 1` / `skills` / `publishers` / `licensePolicy` top-level shape are validated as a whole at startup (finding 1). A shared file puts thousands of unreviewed scan results in the same blast radius as the hand-reviewed 13.
- The weekly scan would rewrite the file that holds human-curated fields (`scripts_review` verdicts, tiers, pins). Even with a careful merge the diff review gets noisy and a clobber risk exists.
- `deriveCatalogViews` builds one `CRAFT_SKILLS_BY_ID` map and one trigger index. Mixed ids collide (a skill `seo-audit` and a plugin of the same name) and a plugin trigger would surface through the skill-only `list` and `assess` handlers.

What breaks with two files, and the mitigations:

- Policy duplication. Do not copy `licensePolicy` or `publishers`. The plugin loader reads them from the craft catalog and hands that catalog to the existing license classifier as `cat`, so there is one allowlist and one license table. A plugin publisher is added to the craft `publishers` map by a human, same as today.
- A second validator, second derive step, second parity set. This is the cost and it is bounded: the validator is small and mirrors the existing one.
- Entry ids must be namespaced to stop collisions: use `<plugin>@<source-id>` as the id and key.
- `tests/craft-skill-catalog.test.cjs` asserts all entry keys are in `ENTRY_KEYS` and that no forbidden key appears as a JSON key in the raw text. Leave it untouched and write a sibling test for the plugin set, so the craft guard keeps its exact meaning.

Plugin entry key set (proposed, closed, with its own `PLUGIN_ENTRY_KEYS` and forbidden list): `id`, `name`, `source_id`, `repo`, `path`, `reviewed_sha` (null until reviewed), `observed_sha`, `license` (SPDX or `NOASSERTION`), `publisher` (id in the craft publishers map, or null), `category`, `tags`, `triggers` (empty unless proposable), `summary`, `components` (counts and kinds only: `skills`, `commands`, `agents`, `hooks_events`, `mcp_servers`, `lsp_servers`, `bin`), `executable` (boolean derived from components), `runtime_fetch` (boolean: the plugin's MCP or hook command resolves code at run time, such as `npx`), `status` (`candidate`, `reviewed`, `stale`, `removed`), `trust_tier`, `scripts_review` (same shape as the craft entry), `marketplace_pin` (the operator's own `sha` if present, informational). Forbidden: the craft list plus `command`, `hook_command`, `mcp_command`, `args`, `env`. Hook and MCP command strings are executable content and must never be stored.

## Q2. Where the scan runs and what it commits

**Recommendation: the scan never writes to a tracked file. A human-reviewed commit (or a pull request on this repo) promotes its output.** Reasons grounded in this project:

- The index drives proposals to end users, so it is a trust-bearing artifact. The craft catalog's gate depends on `scripts_review` and tier being human verdicts. Auto-write would let a weekly job mint `reviewed` state, which must be impossible. Design rule: the scanner can only emit `candidate` (new), `stale` (observed sha moved off `reviewed_sha`) and `removed`. Only the review step can set `reviewed`, `trust_tier` and `scripts_review`.
- The project's third-party contribution policy (checks first, minimal patch, never auto-submit) is about repos it does not own, so it does not strictly bind a commit to this repo. The same principle, a human reads the diff before a change lands, is the right shape here. I am applying the principle, not claiming the rule covers it.
- Offline determinism: runtime reads only committed files. The scanner is the only networked step and it is pinned: each source is fetched at a recorded `snapshot_sha`, so a rerun against the same snapshot is byte-identical. Output is sorted by id with stable key order. An unchanged entry must serialize byte-identically, which means no per-entry `scanned_at` field. Timestamps live in the diff report only. A weekly timestamp rewrite would create a diff every week and train the reviewer to skim.

Data flow, step by step:

1. Read `plugin-sources.json`. For each source resolve current HEAD sha (the watcher signal) and fetch `.claude-plugin/marketplace.json` at it.
2. Resolve each entry to (repo, path, sha). Use the entry's own `source.sha` where present (261 of 317 official entries have one), otherwise the repo HEAD at scan time recorded as `observed_sha`. Dedupe on that triple across sources.
3. Per plugin, at the sha: read `.claude-plugin/plugin.json` if present, list component directories and files (`skills/`, `commands/`, `agents/`, `hooks/hooks.json`, `.mcp.json`, `lspServers`, `bin/`), record counts and kinds. Never store a command string. Note that for non-relative sources the marketplace entry alone does not expose components before install (official docs), so this is a per-plugin fetch and is the scan's main cost. A `command` source type (1 official entry) is executable at install time by definition: mark `executable`, default ban.
4. Resolve license through the source repo's SPDX detection and `LICENSE` file; `NOASSERTION` maps to the existing `block` bucket through the unchanged license policy.
5. Categorize deterministically: marketplace `category`, `tags`, `keywords`, `relevance.topic` when present, plus component-derived tags (has hooks, has MCP). No model call in the scanner. If model-assisted summaries are wanted later, they run as a separate reviewed step that writes into the staged candidate, never as part of the scan.
6. Diff against the committed `plugin-index.json`: added, changed observed sha, `stale`, removed, license changed, executable-component set changed. The last two are the review-priority items.
7. Write `plugin-index-diff.md` and the candidate files to a staging path outside git tracking, run the validators on the candidate, and stop. The maintainer reviews, edits `status`/`trust_tier`/`scripts_review` for entries they want proposable, runs the derive step to regenerate `plugin-triggers.json` (with `entries_sha256`), and commits.
8. A changed upstream sha never silently re-pins. A `reviewed` entry whose `observed_sha` moved keeps its `reviewed_sha` and becomes `stale`, which removes it from the trigger file until re-reviewed. This mirrors the craft catalog's pin discipline and covers the BEHAVIOR-01 concern (a plugin changing under a stable name).

Where it runs: a maintainer-side script, the same operational shape as `bin/check-agentskills-release.sh` and `bin/check-vibedrift-release.sh` (cron on the maintainer's machine, mail on change). CI currently has no `schedule:` trigger (checked `.github/workflows/check-drift.yml`), and a scheduled Action that opens a pull request on this repo is a valid alternative, but it adds a second operational shape and a GitHub token surface. UNVERIFIED which the maintainer prefers; I recommend cron plus the staged diff because it matches the five existing watchers and needs no new secret.

## Q3. Reuse versus new surface

| Component | Verdict | Detail |
|-----------|---------|--------|
| `craft-skill.match` (pre-filter) | EXTEND, same call | Same lowercase substring compare against a trigger index. Add a second lookup against `plugin-triggers.json`. Reuse the algorithm, not the data structure (separate file, lazy). |
| License axis (`classifyLicense`, `licensePolicy`) | REUSE unchanged | Applies to a plugin's repo license. Plugin entries pass the craft catalog as `cat`. |
| Publisher allowlist and `kind` | REUSE, with a scale caveat | The craft allowlist is 8 hand-picked publishers. The official and kwp files list about 200 owners each. Do not allowlist hundreds. Only entries whose publisher is on the allowlist, or whose source is vendor-official and reviewed, become proposable. Everything else stays in the index as `candidate` for discovery and reports, outside the trigger file. |
| Safety axis (`checkSafety`: allowlist, full-sha pin, https, `bundles_scripts` review-or-ban) | EXTEND | Plugin variant: `bundles_scripts` generalizes to `executable` (hooks, stdio MCP servers, `bin/`, `command` source, LSP launchers). Review must cover the whole plugin tree at `reviewed_sha`, not one skill directory. New class `runtime_fetch`: a hook or MCP server that pulls code at run time (for example through `npx`) is not bounded by a reviewed sha. Recommend default `block` for it. This is my reasoning from the threat shape, MEDIUM; confirm with a read of `checkSafety` in phase 1 before fixing the rule. |
| Trust tiers A/B/C | REUSE | Same meaning. |
| Human approve step and `--approved` | DOES NOT CARRY | For skills the approve gate guards a write Buildomator performs (`craft-skill.insert` writes `agent_skills.<agent>` and a pin record). For plugins Buildomator performs no write. The user installs through Claude Code (`/plugin install <name>@<marketplace>`), whose own prompt is the approval. Do not build a fake `plugin.insert`. The proposal is display-only. |
| `target_agents` scoping | DOES NOT CARRY | A plugin is installed at user or project scope and is visible to every agent. There is no per-agent insertion point. Replace agent filtering with surface scoping: which workflow surfaces may show it (start with discuss-phase and quick, notice-only in autonomous). The nine-surface agent-filter table in the existing reference stays skill-only. |
| Pinned-commit verification (`verifyLocalPin`, `skill_md_sha256`) | DOES NOT CARRY | No local checkout exists (finding 2). Keep `reviewed_sha` as audit evidence shown in the proposal, and say plainly "Claude Code installs what the marketplace serves today". Where the marketplace entry itself carries `source.sha`, show it. |
| `pins.json` and the `release` handler | DOES NOT CARRY | They record an insertion and its release. There is nothing to release. Do not write plugin data into `pins.json`. |
| Content hash | REPURPOSE | Replace the per-skill `skill_md_sha256` idea with one `entries_sha256` in `plugin-triggers.json`: the hash of `plugin-index.json`. A test always recomputes it (CI). At runtime it is checked only on a hit, when the entries file is read anyway, so the miss path pays nothing. |
| Dismissal memory | NEW, tiny | Declined plugins must not be re-proposed every task. Store ids in a project file written by the agent with a plain file write (no `bm-sdk` call), read inside match on a hit only. Path suggestion `.planning/plugin-suggestions.json`. UNVERIFIED that the handler signature gives match the project dir cheaply; `QueryHandler` receives `(args, projectDir, workstream)` so it should. |
| Installed-plugin dedupe | NEW, UNVERIFIED | Do not propose something already installed. Needs a read of Claude Code's installed-plugin record on a hit. I have not verified a stable on-disk path or format. LOW confidence, flag for phase 3 research. |
| Relevance model step (Step 2) | REUSE | The model judges relevance only, never safety or license. |
| Display `prompt` lines | EXTEND | Add components (counts), executable flag, reviewed sha, license plus obligation, install command. `prompt` is a forbidden key in committed entries and stays derived at match time, never stored. |

## Q4. Token shape

**Call budget: 0 added `bm-sdk query` invocations on a normal run that produces no suggestion.**

Reasoning:

- Existing propose-on-fit already issues exactly one `craft-skill.match` per surface per task. Plugin lookup is folded into that call (`plugin_candidates` in the same JSON), so it adds no process start and no 110 ms. A separate `plugin.match` would add one call on every surface run (discuss, quick, autonomous, and the six lane surfaces), which is the shape v5.2 ruled out.
- Block locality means a second read in another fenced block costs a second call. There is no second block: the existing Step 1 block already holds the call.
- Nothing at startup: no SessionStart hook reads, no CLAUDE.md addition, no skill description addition. Any hook that reads the index pays a node start on every session.
- Output bytes on a miss: emit `plugin_candidates` only when non-empty so the miss payload is byte-identical to today's. The existing reference's stop rule ("when `candidates` is `[]` stop silently") becomes "when `candidates` is `[]` and `plugin_candidates` is absent". Parity tests that compare match output keep passing on the miss case.
- Tokens on a miss: the new reference file `references/plugin-propose-on-fit.md` is read only when `plugin_candidates` is non-empty. The existing reference grows by one or two lines, not the plugin procedure.
- The honest cost on a hit is one extra file read inside the same process plus a model relevance judgment and one `AskUserQuestion`, as for skills. That is the intended cost and it only occurs on a match.

Where the index may be read: inside `craft-skill.match` (trigger file always, because that is the pre-filter; entries file only on a trigger hit); inside the scanner and maintainer commands; inside tests. Where it must not be read: module top level in either twin (finding 1), any hook, any workflow bash block other than the existing Step 1 call, any agent prompt.

Scaling from tens to thousands of entries:

- The trigger file contains proposable entries only. Proposable means human-reviewed, trusted publisher, license passes, no unreviewed executable components. That set grows with maintainer review capacity, not with the ecosystem, so expect tens to low hundreds even if the full index reaches thousands. This is what keeps the always-read file small.
- The full `plugin-index.json` can reach thousands of entries (about 0.9 MB per thousand, synthetic) because the runtime never reads it on a miss. If it grows past a few MB, shard by `source_id` and have the trigger file point at the shard. Not needed now; note as a trigger threshold, not a task.
- Match cost is O(number of triggers) substring checks against a scope of a few hundred characters, microseconds even at 5,000 triggers. The real scaling risk is precision, not speed. Short or generic triggers ("test", "data", "design") would fire constantly and each hit costs a model relevance step and a prompt. Enforce in the validator: minimum trigger length (suggest 4), a ceiling on how many entries one trigger may map to (suggest 3), a stoplist, and cap `plugin_candidates` at 3 per call. Suggested values, MEDIUM, tune against real scopes in phase 3.
- The existing matcher is plain `includes`, so short triggers also match inside unrelated words. Consider word-boundary matching for plugin triggers only, leaving the skill matcher untouched so existing parity holds.

## Q5. Build order

Each phase leaves the system working. No runtime consumer exists until phase 3, so phases 1 and 2 cannot regress behavior.

**Phase 1: Source of truth, schema, loader (settles the open question).**
The source of truth is decided here, and I recommend deciding it as a committed list, not a registry. There is no universe count to chase (13 to 31,904 depending on who counts). Define the index as the closure of the sources named in `sdk/shared/plugin-sources.json`, each at a recorded `snapshot_sha`. A count then means something: "entries resolvable from these N sources at these shas". First act: a measured census of candidate sources (names, counts, source-type mix, sha-pin coverage, license coverage, overlap), recorded in the phase artifact. Seed list recommendation: `anthropics/claude-plugins-official` (317 today, being narrowed to first-party over time per PROJECT.md, so the snapshot sha matters), `anthropics/knowledge-work-plugins` (123), plus nothing else until reviewed. Do not scan third-party aggregators (31,904 figure is unauditable). Also in phase 1: plugin-index schema, validators, lazy loaders in both twins, 3 to 5 hand-reviewed seed entries, trigger-derive step, parity and no-vendoring tests, `dist/bm` regeneration. Nothing is wired to match. Depends on: nothing.
Also here: read `checkSafety` in full and fix the plugin safety rule, and re-measure per-call cost on a quiet machine.

**Phase 2: Scanner and review loop.**
`bin/scan-plugin-ecosystem.cjs`, diff report, staging, the promote step, the optional release-style watcher script. Run against the real sources, review the first full diff, commit the first full index. Still no runtime consumer. Depends on: phase 1 (schema, sources).

**Phase 3: Propose-on-fit for plugins.**
Extend match in both twins, `references/plugin-propose-on-fit.md`, the one-line edit to the existing reference, wiring in discuss-phase and quick (record or show), notice-only in autonomous (a plugin is never auto-installed and autonomous has no human). Tests: parity of match output for hit and miss, wiring guard extended, a call-budget test asserting no workflow gains a new `bm-sdk query` line, miss payload byte-identity. Depends on: phase 2 (a real index) and phase 1 (safety rule).

**Phase 4: Craft-catalog refresh and knowledge-work-plugins skill assessment.**
Re-check the 13 pinned commits against upstream with the scanner's diff machinery, update pins by the existing reviewed path, and assess knowledge-work-plugins skills for promotion into the craft catalog (a plugin's skill becomes a craft entry through the existing hand-reviewed schema, never by scan). Depends on: phase 2 only. Can run before or in parallel with phase 3. If the milestone needs trimming, this is the phase to defer, not phase 3.

Research flags: phase 1 needs the census and the `checkSafety` read (do not plan the safety axis from this document alone). Phase 2 needs license-resolution and rate-limit research (GitHub API for about 400 deduped plugins at weekly cadence, UNVERIFIED limits). Phase 3 needs the installed-plugin dedupe and trigger precision work. Phase 4 is standard.

## Q6. Twin and drift impact

Mirror in the CJS twin (paths read from the repo):

| Concern | SDK (TypeScript) | CJS |
|---------|------------------|-----|
| Plugin index loader, validator, derive-triggers (lazy, no top-level load) | `sdk/src/plugin-index.ts` NEW | `bin/lib/plugin-index.cjs` NEW |
| Match extension, `plugin_candidates` | `sdk/src/query/craft-skill.ts` (`matchCraftSkills`, `craftSkillMatch`); registration already exists in `sdk/src/query/command-static-catalog-domain.ts:108` | `bin/lib/craft-skill-insert.cjs` (`matchCraftSkills`, `case 'match'`) |
| Plugin safety axis | `sdk/src/skill-trust-gate.ts` | `bin/lib/skill-trust-gate.cjs` |
| Scanner | none, deliberately | `bin/scan-plugin-ecosystem.cjs` CJS only. It is a maintainer tool, never invoked by a workflow, so no twin and no parity obligation. Say so in the file header to stop a future "add the twin" reflex. |

Both twins must apply identical rules for: the closed key set and forbidden keys, the 400 char cap, trigger length and ambiguity limits, candidate ordering (sorted by id), the `entries_sha256` check, and fail-soft behavior (see below).

Parity and guard tests needed (follow the existing patterns, which spawn both real entry points):

- `tests/plugin-index-sdk-parity.test.cjs`: drives `bin/gsd-tools.cjs` and the committed `sdk/dist/cli.js`, compares match output for a hit, a miss, a stale entry, a blocked license, an executable-component entry. Like `tests/craft-skill-sdk-parity.test.cjs` it requires a built SDK.
- A catalog-shape test beside `tests/craft-skill-catalog.test.cjs`: every plugin entry key in the closed set, no forbidden key as a JSON key in raw text, trigger file equals derive-from-entries (byte compare), `entries_sha256` matches.
- Extend `tests/craft-skill-no-vendoring.test.cjs`: no plugin body or hook or MCP command string anywhere in the index.
- Extend `tests/craft-skill-propose-on-fit-wiring.test.cjs` and `-guard.test.cjs` for the new reference and the three surfaces; add the call-budget assertion (no new `bm-sdk query` line in any workflow, and the match line count unchanged at the current 10 occurrences of `craft-skill.match` in `workflows/`).
- A lazy-load regression test: with `GSD_CRAFT_SKILL_CATALOG` and the plugin-index path both pointed at corrupt files, an unrelated command must still run. Today this fails for the craft catalog (finding 1). Decide in phase 1 whether to also make the craft catalog lazy; that is a behavior change to existing code and I did not confirm every consumer of the eager `catalog` export (`skill-trust-gate.ts` imports it as a default). Do not mix it silently into this milestone.
- Fail-soft rule (design choice, flag for the maintainer): a corrupt or missing plugin index must not break craft-skill match. Plugin lookup fails closed (no plugin candidates, one notice line) while skill candidates still return. The craft catalog's own fail-closed behavior stays as is.

Build and drift obligations:

- `sdk/dist/` is tracked (confirmed with `git ls-files`), and the parity test drives `sdk/dist/cli.js`. After any `sdk/src` change run `npm --prefix sdk run build` and commit the dist output. Forgetting this makes the parity test pass against stale code or fail confusingly.
- `dist/bm` is generated by `bin/build-bm.cjs`, which enumerates `git ls-files -z` (verified in `includedFiles`). New files must be `git add -f`ed and committed before `node bin/build-bm.cjs --check` reports truthfully, and uncommitted edits to tracked files also leak into the fresh build (project memory: the gate false-fails on a dirty tree). Sequence: commit sources and `sdk/dist`, then `npm run build:bm`, commit `dist/bm`, then `npm run check:bm-drift` on a clean tree. New files under `sdk/shared/plugin-index/` are text and get the `/gsd:` to `/bm:` rewrite pass like everything else, so keep command-like strings out of the JSON or the bm copy will differ from source.
- The staging directory must be outside tracked paths and must not be created under `.planning/`: that path is gitignored while its files are tracked, so a plain `git add` there stages the file and exits 1 (project memory), silently skipping `&& git commit`.
- CI: `.github/workflows/check-drift.yml` runs a hand-picked list of test files by `run:` line. New tests do nothing in CI until added there (the craft tests are listed individually at lines 118 to 159). Add them in the same phase that creates them.
- If the new trigger or reference text contains the string `craft-skill.match`, the existing wiring guard counts it as a surface. Keep the plugin reference free of that string or update the guard deliberately.

## Patterns to follow

**Derive, never hand-edit, the trigger file.** `plugin-triggers.json` is a pure function of the proposable subset of `plugin-index.json`, regenerated by a script and verified byte-for-byte in CI, the same discipline as the generated `dist/bm`.

**Scanner emits candidates only.** The only transitions the scan may perform are into `candidate`, `stale` and `removed`. Anything that makes an entry proposable is a human edit.

**Hits are free, misses are free.** All work is gated behind a trigger hit inside an existing call.

## Anti-patterns to avoid

- **A top-level `const index = load()` in either twin.** It reproduces finding 1 at larger scale and makes a scan artifact a global outage.
- **A `plugin.match` or `plugin.list` query called from a workflow.** One extra call per surface. Rejected on the v5.2 measurement.
- **Faking `plugin.insert` to match the skill vocabulary.** It would write nothing real and imply an approval record that guards nothing.
- **Storing hook or MCP command strings "for review convenience".** That is executable content in a metadata file and defeats the forbidden-keys guard. Store counts and kinds, review the live source at the sha.
- **Deduping by plugin name.** 88 names overlap between the two Anthropic marketplaces. Dedupe by resolved (repo, path, sha).
- **Treating a marketplace `category` as the categorization.** Both files have missing categories (14 of 317 official, 36 of 123 kwp) and the field is free-form. It is one input.
- **Presenting `reviewed_sha` as an install pin.** It cannot be enforced (finding 2).

## Scalability considerations

| Concern | Tens of entries | Thousands of entries |
|---------|-----------------|----------------------|
| Startup cost | Zero (lazy) | Zero (lazy) |
| Miss-path read | Trigger file, kilobytes | Trigger file, proposable subset only, still small |
| Hit-path read | Entries file, under 1 ms | Entries file about 0.9 MB per thousand, about 13 ms at 3000 (synthetic), inside the existing call. Shard by source if it passes a few MB. |
| Review burden | Read every entry | Review the diff and the stale and executable-change lists only |
| Trigger precision | Hand-tuned | Validator limits (length, ambiguity ceiling), 3-candidate cap, dismissal memory |
| Scan cost | Seconds | Per-plugin fetches (about 400 deduped from two sources today); rate limits UNVERIFIED |

## Gaps and confidence

| Area | Confidence | Note |
|------|------------|------|
| Existing catalog, loader, guard, eager-load behavior | HIGH | Read and executed in this repo |
| Reuse and non-reuse verdicts | HIGH for skill-only abstractions, MEDIUM for the plugin safety axis | I did not read `checkSafety` end to end |
| Marketplace and relevance behavior | HIGH | Official docs fetched 2026-11-20 |
| Source counts | HIGH on 2026-11-20, volatile | Fetched raw marketplace files; official file is shrinking per PROJECT.md |
| Call budget of 0 | HIGH as a design property, to be proven by the phase 3 call-budget test | |
| Installed-plugin dedupe, GitHub API limits, cron vs Action | LOW / UNVERIFIED | Flagged above |
| Per-call milliseconds | MEDIUM | Project figure 110 ms vs 0.3 to 0.9 s timed here once; re-measure in phase 1 |

## Sources

- Repo (read): `sdk/shared/craft-skill-catalog.json`, `bin/lib/craft-skill-catalog.cjs`, `sdk/src/craft-skill-catalog.ts`, `sdk/src/query/craft-skill.ts`, `bin/lib/craft-skill-insert.cjs`, `sdk/src/skill-trust-gate.ts`, `references/craft-skill-propose-on-fit.md`, `bin/build-bm.cjs`, `bin/check-agentskills-release.sh`, `.github/workflows/check-drift.yml`, `tests/craft-skill-*.test.cjs`, `.planning/PROJECT.md`
- https://code.claude.com/docs/en/plugins/marketplace-reference.md (plugin entry fields, `sha` and `ref` pinning, source types, reserved names) HIGH
- https://code.claude.com/docs/en/plugins/relevance.md (native plugin suggestions) HIGH
- https://code.claude.com/docs/en/plugins/create-marketplace.md (install flow, `plugin validate`, component inventory after install) HIGH
- https://raw.githubusercontent.com/anthropics/claude-plugins-official/HEAD/.claude-plugin/marketplace.json and https://raw.githubusercontent.com/anthropics/knowledge-work-plugins/HEAD/.claude-plugin/marketplace.json, fetched 2026-11-20 (HEAD shas 4f23030 and 0e0fcac) MEDIUM-HIGH

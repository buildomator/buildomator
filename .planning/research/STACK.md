# Technology Stack: Plugin Ecosystem Index + Anthropic Skill Assessment

**Project:** Buildomator (GSD) plugin, milestone v5.3
**Researched:** 2026-11-20 (all network checks run 2026-11-20, 19:14 UTC onward, from an unauthenticated IP)
**Scope:** only what is new. The craft-skill catalog, propose-on-fit, the five release watchers and the CJS/SDK twin discipline are taken as given.

## Bottom line

1. **No new dependency is needed.** Everything below was done with `curl`, `git`, and `python3`/`node` JSON parsing. `git` and `curl` are already assumed by the existing watchers.
2. **The milestone's premise needs a number it can name.** There is no single "plugin count". There are four defensible, different ones (section 1.5). Requirements must pick a source. My recommendation: the **claude.com sitemap (539 slugs)** for "what exists", and the **two GitHub marketplace.json files (317 + 123 entries)** for "what is machine-readable and pinnable".
3. **Only the GitHub marketplace files are a real machine interface.** The wider directory has no JSON API I could find; it is HTML plus an undocumented Next.js payload. Treat that as best-effort enrichment, not as the source of truth.
4. **Per-plugin structure can be read without cloning**, using a blobless depth-1 `git fetch` (about 0.85 s and 100-160 KB per repo, measured). It does not touch the REST API quota.

## 1. Source of truth (requirement zero)

### 1.1 `anthropics/claude-plugins-official` marketplace file

- URL fetched: `https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/.claude-plugin/marketplace.json`, 2026-11-20 19:14 UTC, HTTP 200, 191,682 bytes. Repo HEAD at the time (via `git ls-remote`): `4f2303046518925cde9907d25e23bf85645849eb`.
- **317 entries** (`plugins` array), 317 unique names. Confidence HIGH (measured).
- Top-level keys, verbatim: `$schema` (`https://anthropic.com/claude-code/marketplace.schema.json`), `name` (`claude-plugins-official`), `description`, `owner` (`{"name":"Anthropic","email":"support@anthropic.com"}`), `renames`, `plugins`.
- `renames` holds 11 old-slug to new-slug pairs (for example `"convex-backend": "convex"`). A scanner must apply it or it will report renamed plugins as removed plus added.
- Entry fields seen across all 317 entries: `name`, `description`, `source` always present. `category` on 303 (14 have none). `author` (object, `{"name": ...}`) on about 235. `homepage` on most. Rare: `displayName` (15), `tags` (2, for example `context7`, `serena`), `version`, `lspServers` (12), `strict` (13).
- `source` is one of four shapes (counts are exact):
  - string relative path, 55 entries (41 under `./plugins/`, 14 under `./external_plugins/`): hosted inside the official repo.
  - `{"source":"url","url":...,"sha":...}`, 163 entries. Optionally carries `path`.
  - `{"source":"git-subdir","url":...,"path":...,"ref":...,"sha":...}`, 98 entries.
  - `{"source":"command","command":"xcrun agent plugin path --plugin-format claude","mode":"link"}`, 1 entry (`xcode`, Apple). **No git source and no sha: a scanner cannot inspect it.** Treat as "listed, not inspectable".
- **261 of the 262 external entries carry a 40-hex `sha`.** The marketplace itself already pins third-party plugins by commit, the same discipline as `pinned_commit` in the craft-skill catalog. 227 distinct external git URLs back the 262 dict entries (monorepos host several plugins).
- Category histogram (exact): development 123, productivity 70, database 39, monitoring 22, security 18, none 14, design 9, deployment 9, automation 3, learning 3, location 2, testing 2, math 2, migration 1.
- **Phase-out, confirmed from the README** (`https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/README.md`, same day): "All plugins are now submitted at claude.ai/directory/manage", "`.claude-plugin/marketplace.json` is being phased out for third-party plugins. It will be reduced over time to Anthropic's own plugins." Pull requests are not monitored. **Consequence: this file's count will shrink toward the 41 `./plugins/` entries (plus the channel plugins). A weekly scan keyed to it will show mass "removals" that are only a source change. The scanner must record that as a `source_moved` event, not a deletion.**

### 1.2 `anthropics/knowledge-work-plugins` marketplace file

- URL: `https://raw.githubusercontent.com/anthropics/knowledge-work-plugins/main/.claude-plugin/marketplace.json`, 2026-11-20, HTTP 200.
- The brief's "11 plugins" is **stale**. The file now has **123 entries**. Top-level keys: `name` (`knowledge-work-plugins`), `owner` (`{"name":"Anthropic"}`), `plugins`. No `renames`, no `$schema`.
- Entry fields (union over 123): `name`, `displayName`, `description`, `source`, `category`, `author`, `homepage`, `strict`, `skills`. In-repo entries use `"source": "./productivity"` style relative paths; partner entries use the same `git-subdir` object with `url`, `path`, `ref`, `sha` (example: `noibu`, sha `9fa2eddc3a86937b7956dedfaab32fac6cabf868`).
- `strict` plus an explicit `skills` array marks a **skill-bundle** with no `plugin.json` (the README of the official repo documents this form). A scanner must not require `plugin.json`.
- Git tree of that repo (API, `?recursive=1`, `truncated:false`, 1,861 paths): 1,173 `.md`, 47 `.json`, 26 `.py`, 7 `.txt`, 5 `.yml`, 4 `.yaml`, 2 `.html`. So "markdown and JSON with no code" is **not true**: 26 `.py` files exist. This matters for the existing `bundles_scripts` rule. SKILL.md files by top-level directory: `partner-built` 71, `small-business` 44, `sales` 36, then single digits for the rest (this tree contains skills outside the 11 original plugin directories, which explains the larger plugin count). I did not enumerate the exact number of in-repo plugin directories.

### 1.3 The wider directory (claude.com/plugins, claude.ai/directory)

Checked 2026-11-20:

| Probe | Result |
|-------|--------|
| `https://claude.com/plugins` | HTTP 200, 699 KB HTML. Header text reads "539 plugins". Next.js flight payload (`self.__next_f.push`) embeds the full list as `{"items":[...]}`. |
| `https://claude.com/sitemap.xml` (listed in `https://claude.com/robots.txt`, which allows `/`) | HTTP 200. 4,619 `<loc>` entries, **539 of them `https://claude.com/marketplace/plugins/<slug>`**. |
| `https://claude.ai/directory`, `/directory/plugins`, `/sitemap.xml` | **HTTP 403, Cloudflare "Just a moment..." challenge.** Not scannable by a plain HTTP client. Not tested with a browser. |
| `https://claude.com/api/plugins` | HTTP 404. |
| Detail page, for example `https://claude.com/marketplace/plugins/superpowers` | HTTP 200, 324 KB. Contains a "Plugin source" link to the GitHub repo (`https://github.com/obra/superpowers`). JSON-LD present but only generic WebSite/Organization data. |

- The embedded list has **539 items**, and its slugs equal the 539 sitemap slugs exactly (0 only on one side). Item keys (all 539 identical): `_id`, `title`, `slug`, `subheading`, `worksWith`, `anthropicVerified`, `installs`, `madeBy`.
- `worksWith`: `["claude-code"]` 298, empty 203, `["claude"]` 24, both 14. So **312 target Claude Code**, 24 target Claude only, and 203 declare nothing (likely not Claude Code plugins; I did not inspect them).
- `anthropicVerified: true` on 466. `installs` is non-zero on 295, max 1,134,112 (`frontend-design`). `madeBy` is null on 455.
- Overlap: 293 of the 317 official-marketplace names appear as directory slugs.
- **Verdict: I found no JSON endpoint for the wider directory.** The only machine-readable forms are (a) the standard sitemap (stable, a published protocol) and (b) the undocumented Next.js payload (fragile; it breaks on any front-end change). "Did not find" is not "does not exist": I probed five URLs, not an exhaustive crawl, and I did not look for an authenticated API behind `claude.ai/directory/manage` (that is the submitter console, not a read API). The detail page does not expose the pinned sha, so the wider directory cannot be pinned; only its GitHub source link can.
- Cost of per-plugin enrichment from the directory: one HTML request per plugin (539). No rate limit is documented for claude.com and I did not test sustained load, so keep it to sitemap plus the single list page and fetch detail pages only for plugins that are absent from both GitHub marketplace files (to obtain a repo URL).

### 1.4 Third-party aggregators

`claudepluginhub.com` claims 31,904 active plugins (14,357 authors, 297,317 components, 175,376 skills). This comes from a web search snippet only; I could not verify the methodology. Other aggregators in the same results disagree widely (432 plugins in one marketplace repo, 21,719+ skills on claudemarketplaces.com, 144 for the official marketplace on a page last updated 2026-04-21). **Do not use any aggregator as a source of truth.** Confidence LOW.

### 1.5 What each number counts (for requirements)

| Number | What it counts | Verified |
|--------|----------------|----------|
| **317** | Entries in `claude-plugins-official` `marketplace.json`, 2026-11-20 (55 hosted in-repo, 262 pointing to external repos). Shrinking by policy. | Measured |
| **315** | Not reproducible today. It is two below 317, so it is probably the same file on an earlier date. Unverified; do not cite. | No |
| **123** | Entries in `knowledge-work-plugins` `marketplace.json`, today. | Measured |
| **539** | Plugins on `claude.com/plugins` and in `claude.com/sitemap.xml`. Of those, 312 declare Claude Code compatibility. This is the broadest first-party figure. | Measured |
| **532** | The "free plugins" figure that prompted the milestone. **I could not reproduce it.** The listing payload has no price or free field, and the page text shows no free-plugin count. 539 is the closest verified figure (7 higher). Do not use 532 in a requirement. | Not reproduced |
| **13** | Not a plugin count I can attribute. It matches the number of skills in this repo's own `craft-skill-catalog.json` (13 skills, 8 publishers). Likely a conflation. | Partly |
| **31,904** | `claudepluginhub.com`'s own claim, a third-party aggregator. | Unverified |

**Recommended requirement wording:** "Index every plugin listed in the claude.com sitemap (539 on 2026-11-20) and every entry of the two Anthropic GitHub marketplace files; report the three counts separately and never sum them (293 names overlap)."

## 2. Scheduling

**Recommendation: a GitHub Actions `schedule:` workflow in this repo that runs a standalone script, with `workflow_dispatch` for manual runs. Keep the script runnable locally so the maintainer can also run it from cron.**

Why not the local-cron pattern alone: the existing watchers (`bin/check-agentskills-release.sh`, `bin/check-vibedrift-release.sh`, `bin/check-plugin-update.sh`) are one-way notifiers. They keep state in `$HOME/.agentskills-last-known-version`, and mail through `ssh m1.linuxbe.com`. They write nothing back to the repo. This milestone produces a **committed data file** with a reviewable diff. A laptop cron job cannot reliably commit and review that, and it depends on one machine being awake. Actions can produce a branch and a PR the maintainer reviews.

Facts from `https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows` (fetched 2026-11-20):

- Shortest cron interval is 5 minutes; weekly is trivial.
- Scheduled runs can be delayed at high load, especially at the start of an hour, and queued jobs may be dropped. **Use an off-minute such as `17 6 * * 1`, not `0 6 * * 1`.**
- Scheduled workflows run only on the default branch (`master` here).
- **In a public repository, scheduled workflows are disabled automatically after 60 days with no repository activity.** This repo is active, but the workflow must survive a quiet spell. I did not check whether the repo `origin` (`https://github.com/buildomator/buildomator.git`) is public. If it is private, the 60-day rule does not apply.
- Existing CI: `.github/workflows/check-drift.yml` (`on: push, pull_request`) and `install-smoke.yml` (`push` to master, tags `v*`). Add a **separate** workflow file. Do not add `schedule:` to `check-drift.yml`, because a scan failure (network) must never turn a drift gate red.

Design constraints for the workflow:

- Network failure must exit 0 with a notice (the watchers' `|| exit 0` convention), never fail CI for an upstream outage.
- Permissions: `contents: write` and `pull-requests: write` only. Whether the default `GITHUB_TOKEN` is allowed to open PRs depends on a repository setting I could not check ("Allow GitHub Actions to create and approve pull requests"). **Open question, verify before committing to PR output.** Fallback: push a branch and print the compare URL.
- The scan must be deterministic and contain **no model call**. Categorization is rules over structure (section 4). Relevance judgment stays where it already is, in propose-on-fit, at task time.

## 3. Fetching and pinning

Four tiers, each dependency-free:

| Tier | Method | Auth / limit | Measured |
|------|--------|--------------|----------|
| Snapshot pin | `git ls-remote https://github.com/anthropics/claude-plugins-official HEAD` gives the commit sha. Then fetch `marketplace.json` from `raw.githubusercontent.com/<owner>/<repo>/<sha>/.claude-plugin/marketplace.json`, so the snapshot is reproducible and not "whatever main was". | None. Git protocol, does not consume REST quota (rate limit counter did not move). | 0.6 s |
| Marketplace lists | `curl` of the two raw files. | None. `raw.githubusercontent.com` is not covered by the GitHub REST rate-limit doc (the page does not mention it), so I cannot give a documented number. Responses carry `cache-control: max-age=300`. | HTTP 200 |
| Directory membership | `curl` `claude.com/sitemap.xml`, regex `<loc>https://claude.com/marketplace/plugins/([^<]+)</loc>`. Optional: list page payload for `installs` and `anthropicVerified`. | None. No documented limit. | 539 slugs |
| Per-repo structure | Blobless depth-1 fetch (below). | None. | 0.84 s, 160 KB for the 793-file official repo; 0.86 s, 100 KB for a third-party repo |

Per-repo structure without cloning, exactly as tested:

```bash
git init -q . && git remote add origin "$URL"
git fetch -q --depth=1 --filter=blob:none origin "$SHA"   # sha from the marketplace entry
git ls-tree -r --name-only FETCH_HEAD                      # full path list, no blobs
git cat-file -p "FETCH_HEAD:$PATH/.claude-plugin/plugin.json"  # one blob, fetched on demand
```

This worked against a 40-hex pinned sha (GitHub allows fetch-by-sha), which is exactly what the marketplace gives. Each repo is fetched **once** and shared by all plugins in it, so the cost is about 227 fetches for the official file, not 317, and under 4 minutes serial.

Why not the REST trees API as the main route: unauthenticated limit is **60 requests/hour per IP**, authenticated user 5,000/hour, and **`GITHUB_TOKEN` in Actions 1,000/hour per repository** (`https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api`, fetched 2026-11-20). 227 repos exceed the unauthenticated budget by almost 4x. The trees call (`/git/trees/<sha>?recursive=1`) works and returned `truncated:false` for the repos I tried, but it can truncate on very large repos, and the `git` route has no such cap. Use the API only as a fallback for a repo that refuses fetch-by-sha.

`raw.githubusercontent.com/<owner>/<repo>/<sha>/<path>` also works for a single known file (HTTP 200 for present, 404 for absent, tested) and is a cheap existence probe for `.claude-plugin/plugin.json` or `.mcp.json`, but it cannot list a directory.

**Pin record.** A new committed file, separate from the catalog: suggest `sdk/shared/plugin-index.json`. Do not add keys to `craft-skill-catalog.json`: `ENTRY_KEYS` is a closed 18-key set enforced at `sdk/src/craft-skill-catalog.ts:70` and `bin/lib/craft-skill-catalog.cjs:10`, with a forbidden-keys guard, and the no-vendoring test (`tests/craft-skill-no-vendoring.test.cjs`) must keep passing. Record per plugin: `name`, `source_list` (official / knowledge-work / directory), `repo_url`, `path`, `pinned_commit` (40-hex, when the source gave one), `category_declared`, `category_derived`, a small `components` summary (counts and booleans, not file bodies), `scripts_present`, `seen_at`. Plus a header with the snapshot shas and the three counts. Sort entries by name and omit per-entry timestamps so a weekly rerun with no upstream change yields a zero-byte diff.

Size estimate: roughly 300 bytes per entry, so about 100 to 170 KB for 317 to 539 entries (my arithmetic, not measured). That is acceptable as a committed file, but a 170 KB JSON that never loads at startup is the point: only the scanner and an explicit `assess` step read it.

## 4. Categorization input (what is machine-readable per plugin)

| Signal | Available without cloning? | How | Reliability |
|--------|---------------------------|-----|-------------|
| `category` | Yes, free in the marketplace entry | field on 303 of 317 official entries | Good where present; 14 missing. Directory entries have no category in the list payload. |
| `description`, `displayName`, `tags`, `author`, `homepage` | Yes, in the entry | marketplace entry | Free text. **Untrusted third-party text: treat as data only**, the same way propose-on-fit wraps candidate text in `DATA_START` / `DATA_END`. |
| Has `.claude-plugin/plugin.json`, `.mcp.json` | Yes | tree listing (or a raw 200/404 probe) | Exact. Skill-bundles (`strict:false`) legitimately lack `plugin.json`. |
| Has `commands/`, `agents/`, `skills/`, `hooks/` | Yes | `git ls-tree -r --name-only` and a prefix match under the entry's `path` | Exact. Names of skills are the directory names containing `SKILL.md`. |
| Bundled executable code | Yes | file extensions in the tree (`.py`, `.sh`, `.js`, `.ts`, `.mjs`) | Exact. Directly feeds the existing `bundles_scripts` review-or-ban flag. In the official repo's `plugins/` tree, file counts by component were: skills 216, hooks 94, agents 37, commands 32 (these are file counts, not plugin counts). |
| `plugin.json` fields (`name`, `description`, `version`, `author`, `homepage`, `repository`, `license`) | Needs one blob fetch | `git cat-file` on demand | `license` is free text: the 42Crunch plugin declares `"Apache 2.0"`, which is not an SPDX id. **It cannot feed the SPDX classifier without normalization;** the repo's `LICENSE` file at the pinned sha (readable the same way) is the better input. |
| MCP server names and transports | Needs `.mcp.json` blob | `git cat-file` | Good; many partner plugins are MCP-only wrappers. |
| `lspServers` | Yes, in the entry | 12 official entries | Marks LSP plugins. |
| Installs, verified badge | Directory payload only | list page | Undocumented payload; optional. |

Suggested derived category (deterministic rules, in this order): declared `category` if present, else LSP if `lspServers`, else "skills-only" if only `skills/`, "mcp-wrapper" if only `.mcp.json`, "workflow" if `commands/` or `agents/`, else "uncategorized". Report the uncategorized share instead of guessing a category with a model.

Do not read SKILL.md bodies for the index. The catalog assess path already does that, per candidate, on demand.

## 5. Assessing curated Anthropic skills for the catalog

Source: `https://github.com/anthropics/skills`, tree via API and raw files, 2026-11-20. HEAD `e4bb5d960d87126ff3b3a8af1a104b7db67560ba` (committed 2026-11-16T14:22:47Z). **This repo's `marketplace.json` sources are `./` (unpinned), so the pin is the repo HEAD sha at assessment time and moves.**

- 19 skills plus a `template/`: `academy-guide`, `algorithmic-art`, `brand-guidelines`, `canvas-design`, `claude-api`, `discernment-nudge`, `doc-coauthoring`, `docx`, `frontend-design`, `internal-comms`, `mcp-builder`, `pdf`, `pptx`, `skill-creator`, `slack-gif-creator`, `theme-factory`, `web-artifacts-builder`, `webapp-testing`, `xlsx`. Marketplace file defines `document-skills` (xlsx, docx, pptx, pdf) and `example-skills` bundles.
- **License surprise, verified.** `skills/docx/LICENSE.txt` and `skills/pdf/LICENSE.txt` are the full Apache-2.0 text (201 lines each, zero matches for "proprietary" or "all rights reserved"). `pptx`, `xlsx`, `skill-creator` and `frontend-design` LICENSE.txt files also open with the Apache License 2.0 header. The older belief that the document skills are source-available is **not supported by the current files**. However, the SKILL.md frontmatter only says `license: Complete terms in LICENSE.txt` (not an SPDX id, and `skill-creator` has no license line at all), so the existing classifier needs the SPDX id taken from the pinned LICENSE file, as it already does through `license_url`. I did **not** open the LICENSE of the other 13 skills; do that per candidate during assess.
- **Bundled scripts (script-extension file counts from the tree):** docx 15, pptx 17, xlsx 12, skill-creator 10, pdf 8, claude-api 4, slack-gif-creator 4, webapp-testing 4, mcp-builder 2, web-artifacts-builder 2, algorithmic-art 1. **Zero:** frontend-design (2 files total), brand-guidelines, doc-coauthoring, internal-comms, theme-factory, academy-guide, discernment-nudge, canvas-design (83 files, none scripts). Every skill with scripts trips the existing `bundles_scripts` review-or-ban gate and needs a recorded `scripts_review`.
- **Fit judgment (opinion, from this research):** `docx`, `pdf`, `pptx`, `xlsx` are already routed to Claude Code's built-in doc skills by CAT-06, so cataloging them duplicates that route. `claude-api` is already a built-in skill in Claude Code. The genuinely additive, low-risk candidates are `frontend-design`, `theme-factory`, `brand-guidelines`, `internal-comms`, `doc-coauthoring` (no scripts). `webapp-testing` and `mcp-builder` are useful but carry scripts.
- Integration: a new publisher key (suggest `anthropic`, `kind: "vendor-official"`, as `duckdb` already is) in the `publishers` map, then entries through the existing assess and insert flow. No schema change.

## Recommended Stack

### Core (all already present, nothing to install)

| Technology | Version | Purpose | Why |
|------------|---------|---------|-----|
| `git` | any with partial-clone support (tested on the local build) | pin the snapshot (`ls-remote`) and read per-repo trees (`fetch --filter=blob:none`) | No REST quota, works by pinned sha, zero dependency. |
| `curl` | system | fetch raw marketplace files and the sitemap | Already used by every watcher. |
| Node 22 (existing CJS) | existing | scanner logic and JSON writing, in `bin/` | Matches `bin/maintenance/*.cjs` and the CI `setup-node` version. No new package. |
| GitHub Actions `schedule:` | n/a | weekly trigger, produces a diff for review | Only mechanism that can commit a data file without a server. |

### Supporting

| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| `gh` CLI | optional | `gh api` fallback and PR creation | Only as fallback; already referenced by `check-agentskills-release.sh` (`GH` env override). |

## Integration points (real paths)

- `bin/check-agentskills-release.sh`: copy its conventions, not its mailer. Env overrides for tool paths (`CURL`, `GH`), `|| exit 0` on network failure, and "first run seeds state and exits" all carry over. The mail step does not (output is a file diff).
- New script, suggested `bin/scan-plugin-ecosystem.cjs` (or `.sh`), lives outside the SDK twins. **No twin is needed unless a `bm-sdk query` reader is added.** If a reader is added later (for example to feed `craft-skill.match`), it must land in both `sdk/src/` and `bin/lib/` with a parity test next to `tests/craft-skill-sdk-parity.test.cjs`.
- `bin/build-bm.cjs` generates `dist/bm` and has a byte-level `--check`. I did not verify whether a new `bin/` script or a new `sdk/shared/*.json` file is copied into `dist/bm` (the script copies a defined set; I only saw its header). **Check before the roadmap: if it is copied, the weekly data file would change `dist/bm` weekly and trip the drift gate.** Prefer excluding the index from the bm build, or keep it outside the shipped set.
- `.github/workflows/`: add one new file; leave `check-drift.yml` and `install-smoke.yml` untouched.
- `sdk/shared/craft-skill-catalog.json`: untouched except new `anthropic` publisher and entries added through the normal assess flow.
- `references/craft-skill-propose-on-fit.md`: unchanged. The index is an offline discovery aid for the maintainer; it must not feed propose-on-fit candidates directly (that would bypass the allowlist and human approve).

## Alternatives considered

| Category | Recommended | Alternative | Why not |
|----------|-------------|-------------|---------|
| Plugin list source | Two GitHub marketplace files plus claude.com sitemap | Scrape `claude.ai/directory` | Returns a Cloudflare 403 challenge to a plain client. |
| Plugin list source | Sitemap for membership | Parse Next.js flight payload as primary | Undocumented, breaks silently. Use only as enrichment with an items-equals-sitemap cross-check. |
| Per-repo structure | Blobless `git fetch` | REST trees API | 60/hour unauthenticated vs 227 repos. Fine in CI with `GITHUB_TOKEN` (1,000/hour) but git has no cap and is the same code path locally. |
| Per-repo structure | Blobless `git fetch` | Full clone | Hundreds of repos weekly; not viable. |
| Scheduling | Actions `schedule:` | Local cron only | No way to commit and review a data file; single-machine dependency. |
| Scheduling | Actions `schedule:` | A hosted server or `/loop`/`schedule` cloud routine | Violates "no always-on service" and adds an account dependency. |
| Aggregators | none | claudepluginhub.com et al. | Numbers disagree by two orders of magnitude and are unverifiable. |
| Categorization | Rules over structure | LLM classification of every plugin | Non-deterministic, costs tokens weekly, and feeds untrusted text to a model. |

## What NOT to add

- Any npm/pip dependency (no `octokit`, no `cheerio`, no YAML or Markdown parser). Regex over `<loc>` and `JSON.parse` suffice.
- A vendored copy of any plugin or skill body, or a cached tree dump of third-party repos. Store only counts, booleans and shas.
- Any hook, MCP server, or skill that reads the index at Claude Code startup.
- New keys in `ENTRY_KEYS` for the catalog.
- A `claude.ai/directory` scraper, a headless browser, or Cloudflare-evasion headers.
- Auto-insertion from the index into any agent. Promotion is always the existing human-approved assess flow.
- Summing 317 + 123 + 539 into one "ecosystem size".

## Confidence

| Area | Level | Reason |
|------|-------|--------|
| Official marketplace schema and counts | HIGH | Fetched and parsed the live file today. |
| knowledge-work-plugins schema and count | HIGH for 123 and fields; MEDIUM for the in-repo plugin count (not enumerated) | Live file and live tree. |
| Wider directory (539, sitemap, payload) | HIGH for the numbers, MEDIUM for durability | Measured today; the payload is undocumented. |
| "No JSON API exists" | MEDIUM | Five probes, not exhaustive. |
| 532 and 315 provenance | LOW | Could not reproduce either. |
| Blobless git route | HIGH | Run twice against real repos, including a pinned-sha fetch. Not tested on very large monorepos or on repos that disallow fetch-by-sha. |
| Actions scheduling facts | HIGH (docs fetched) | The PR-creation setting and repo visibility are unverified. |
| Rate limits | HIGH for REST (docs fetched); none documented for raw.githubusercontent.com or claude.com | State plainly, do not guess. |
| Anthropic skill licenses | MEDIUM | LICENSE verified for docx, pdf (fully) and pptx, xlsx, skill-creator, frontend-design (header only); 13 others not opened. |
| dist/bm interaction | LOW | Not investigated beyond the build script header. |

## Sources

- https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/.claude-plugin/marketplace.json (2026-11-20)
- https://raw.githubusercontent.com/anthropics/claude-plugins-official/main/README.md (2026-11-20)
- https://raw.githubusercontent.com/anthropics/knowledge-work-plugins/main/.claude-plugin/marketplace.json (2026-11-20)
- https://api.github.com/repos/anthropics/knowledge-work-plugins/git/trees/main?recursive=1 (2026-11-20)
- https://claude.com/plugins, https://claude.com/sitemap.xml, https://claude.com/robots.txt, https://claude.com/marketplace/plugins/superpowers (2026-11-20)
- https://claude.ai/directory (HTTP 403 Cloudflare challenge, 2026-11-20)
- https://github.com/anthropics/skills (tree, LICENSE.txt files, marketplace.json, HEAD e4bb5d9, 2026-11-20)
- https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api (2026-11-20)
- https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows (2026-11-20)
- https://www.claudepluginhub.com/blog/where-to-find-claude-code-plugin-marketplace (third-party, LOW confidence, via search snippet)
- In-repo: `sdk/shared/craft-skill-catalog.json`, `bin/check-agentskills-release.sh`, `references/craft-skill-propose-on-fit.md`, `.github/workflows/check-drift.yml`, `.github/workflows/install-smoke.yml`, `bin/build-bm.cjs`

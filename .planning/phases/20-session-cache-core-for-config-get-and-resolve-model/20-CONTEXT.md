# Phase 20: Session Cache Core for config-get and resolve-model - Context

**Gathered:** 2026-11-12
**Status:** Ready for planning

<domain>
## Phase Boundary

A repeated `config-get` or `resolve-model` within one session is answered from a session-scoped
cache that can never serve a stale or divergent answer, and a user can switch it off with one key.
Covers CACHE-01, CACHE-03, CACHE-04, CACHE-05, CACHE-06, INVAL-01, INVAL-03.

`agent-skills` caching (CACHE-02, INVAL-02) is Phase 21. Measurement, the regression guard, the
cross-twin parity test and the `dist/bm` regen gate are Phase 22. Caching the write queries,
`init.*` or `roadmap.get-phase` is out of scope for the whole milestone.

</domain>

<decisions>
## Implementation Decisions

### Cache seam and payload

- **D-01:** Cache the exact serialized stdout bytes at each twin's single output seam, not typed
  values inside the handlers. CJS: `bin/lib/core.cjs` `output()` records the bytes for an active
  cache key set by the allow-listed `case` in `bin/gsd-tools.cjs`. SDK: `runQueryDispatch()` in
  `sdk/src/query/query-dispatch.ts` serves and records `QueryDispatchResult.stdout`. Byte identity
  with the live read (CACHE-05) then holds by construction, not by review.
- **D-02:** One new module per twin with the same exported surface (`serve`, `record`,
  `invalidate`, `cacheKey`): `bin/lib/query-cache.cjs` and `sdk/src/query/query-cache.ts`. Both
  twins land in this phase. A cache in only one twin would make the two resolvers observably
  diverge. The formal parity test is Phase 22 (TWIN-01), not here.
- **D-03:** Cacheable commands are an explicit allow-list. Nothing outside it is touched. Phase 20
  ships `config-get` and `resolve-model`; Phase 21 adds `agent-skills` by adding one entry.
- **D-04:** Never cache a response whose bytes are the `@file:` indirection (the >50KB path in
  `core.output()`), because the temp file is reapable and the cached bytes could dangle. Both
  target keys are far under the threshold, so this is a guard, not a code path we expect to hit.
- **D-05:** Cache key is a hash of: cache schema version, command name, normalized args array,
  resolved project dir, workstream, plugin version. One file per entry, so concurrent writers
  cannot corrupt each other and no lock is needed.

### Session scope and lifetime

- **D-06:** The scope key is `CLAUDE_CODE_SESSION_ID` from the process env. Verified live present
  in the Bash tool environment (Claude Code 2.1.319). It is validated against the same
  conservative token pattern `bin/lib/coexist.cjs` already uses (`SESSION_ID_RE`) before it is
  ever embedded in a path.
- **D-07:** A missing or invalid session id bypasses the cache entirely: every query reads live.
  No ppid, boot-id or TTL fallback scope. This keeps CACHE-04 strict and makes tests, CI and any
  non-Claude runtime behave exactly as they did before the cache existed.
- **D-08:** Location is `${GSD_TEMP_DIR}/query-cache/<session_id>/`, where `GSD_TEMP_DIR` is the
  existing `os.tmpdir()/gsd` from `bin/lib/core.cjs:219`. Entry files are written atomically
  (temp file plus rename), so a partial write is never visible as a hit.
- **D-09:** Garbage collection follows the existing `reapStaleTempFiles()` precedent in
  `core.cjs`: on a cache write, opportunistically remove `query-cache/*` session directories
  older than 24 hours. No daemon, no hook work, bounded cost on the write path only.

### Freshness and invalidation

- **D-10:** Two independent guards, and a hit requires both to pass.
  1. Source signature re-check. Every entry records `{path, mtimeNs, size, ino}` for each file the
     answer derives from (`.planning/config.json`, plus the model catalog source for
     `resolve-model`). On a candidate hit, re-stat and compare. Any difference, missing file or
     stat error is a miss. `mtimeNs` comes from a bigint stat, so two edits inside the same second
     cannot alias (INVAL-03).
  2. Explicit invalidation. Any config mutation (`config-set`, `config-set-model-profile`, and the
     SDK twin's config-mutation handlers) drops the whole session cache directory. Coarse on
     purpose: no reasoning about which keys a write touched, and it covers INVAL-01 even in the
     pathological same-timestamp case.
- **D-11:** An entry that could not record a non-empty source signature set is never served. If we
  cannot name what an answer derives from, we cannot prove it is fresh.

### Disable switch and failure posture

- **D-12:** The user-facing off switch is one config key, `workflow.query_cache` in
  `.planning/config.json`, default enabled. There is no chicken-and-egg read: entries are only
  written while the key is true, and flipping it goes through `config-set`, which drops the
  session directory per D-10.2, so a disabled session has no entries left to hit. CACHE-06 is
  then "set one key, get the pre-cache behavior back" with no extra disk read in the hot path.
- **D-13:** `BM_QUERY_CACHE=0` is a secondary env escape hatch for tests, CI and debugging.
  Documented, but not the primary switch.
- **D-14:** Every failure is silent and fails open: unreadable or unwritable cache directory,
  corrupt or truncated entry, JSON parse failure, stat error, permission error, full disk. The
  caller gets the live read, the same bytes and the same exit code. The cache path never writes to
  stderr and never changes an exit code.
- **D-15:** Observability for Phase 22's MEAS-01 is an append-only `events.log` in the session
  directory: one short line per decision (hit or miss plus the command name). No payloads, no key
  material, no paths. `BM_QUERY_CACHE_DEBUG=1` additionally mirrors those lines to stderr. Phase
  20 only writes the log; reading and aggregating it belongs to Phase 22.

### Claude's Discretion

- Module internals: function layout and names inside the two cache modules.
- Hash choice and key serialization format (sha256 assumed, not load-bearing).
- Entry file naming and the on-disk JSON shape of an entry.
- Test file placement and naming, following `.planning/codebase/TESTING.md`.
- Whether the SDK twin reuses the CJS module through the existing runtime bridge or keeps an
  independent TypeScript implementation. Parity of observable behavior is what matters.

</decisions>

<specifics>
## Specific Ideas

- The seam choice (D-01) follows from a verified fact, not a preference: `bin/bm-sdk` execs
  `sdk/dist/cli.js` as a fresh process per call, so an in-process memo would save nothing. The
  cache has to be cross-process and on disk.
- What this phase actually buys is disk reads, JSON parse and model resolution work, so latency
  per repeat call. It does not reduce agent context tokens: the second `config-get` still runs as
  a Bash call and still returns the same bytes into context. MEAS-01's byte saving only
  materializes if callers stop issuing the repeat call. That is Phase 22's measurement to report
  honestly, and it is a reason to keep this phase's machinery small rather than elaborate.
- Prefer reusing the existing temp-dir conventions (`GSD_TEMP_DIR`, `reapStaleTempFiles`,
  `coexist.cjs` session-id validation) over inventing new ones. Three of this phase's decisions
  are already-proven patterns in this repo.

</specifics>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Scope and requirements

- `.planning/REQUIREMENTS.md` - v5.2 section: CACHE-01 to CACHE-06, INVAL-01 to INVAL-03, and the
  "Out of Scope" table that forbids caching the write queries, `init.*` and `roadmap.get-phase`.
- `.planning/ROADMAP.md` - Phase 20 goal and its five success criteria; Phase 21 and 22 scope so
  work is not pulled forward.
- `.planning/seeds/token-lean-sdk-query.md` - the seed this milestone comes from. Call-count data
  per query key, the twin-parity requirement, and the no-RTK stance.

### Repo conventions the implementation must follow

- `.planning/codebase/CONVENTIONS.md` - code and naming conventions for both twins.
- `.planning/codebase/TESTING.md` - test layout and how suites are run in this repo.
- `.planning/codebase/ARCHITECTURE.md` - the two-resolver (CJS plus SDK) structure.

### Code that is the contract

- `bin/lib/core.cjs` - `output()` at line 251 is the CJS serialize seam; `GSD_TEMP_DIR` at line
  219; `reapStaleTempFiles()` is the GC precedent.
- `bin/gsd-tools.cjs` - `case 'resolve-model'` at line 525, `case 'config-get'` at line 667,
  `case 'config-set'` at line 657.
- `sdk/src/query/query-dispatch.ts` - `runQueryDispatch()` at line 169 and
  `dispatchSuccess(stdout)` at line 55 are the SDK serve-and-record points.
- `sdk/src/query/config-query.ts` - `configGet` and `resolveModel`, the sources whose reads are
  being cached.
- `bin/lib/coexist.cjs` - `SESSION_ID_RE`, `isValidSessionId()` and the session-keyed marker file
  pattern in `GSD_TEMP_DIR`. Reuse the validation, do not write a second one.
- `sdk/src/query/config-mutation.ts` and `bin/lib/config.cjs` - the mutation sites that must
  trigger the explicit invalidation in D-10.2.

### External

- GitHub issue #27 (open-gsd/get-shit-done-redux) - ogaude's `rtk discover` data, 1,681 queries
  over 30 days with the per-key split in the 2026-07-26 comment. The source of the call counts.
  Needed for Phase 22's measurement, read-only context here.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets

- `GSD_TEMP_DIR` (`bin/lib/core.cjs:219`): the project already owns `os.tmpdir()/gsd`. The cache
  lives under it, not in a new location.
- `reapStaleTempFiles()` (`bin/lib/core.cjs`): an opportunistic, write-path GC already in use for
  the `@file:` temp payloads. D-09 copies the shape.
- `isValidSessionId()` and `SESSION_ID_RE` (`bin/lib/coexist.cjs`): session-id validation before
  path composition already exists and is tested. Reuse it for the scope key.
- `core.output()`: the one place every CJS command serializes its answer. Recording there gives
  byte identity for free.
- `runQueryDispatch()` / `dispatchSuccess()` (`sdk/src/query/query-dispatch.ts`): the SDK twin's
  equivalent single point, already returning a `stdout` string.
- `platformWriteSync` (`bin/lib/shell-command-projection.cjs`): the project's write helper. Note
  that it normalizes Markdown on `.md` writes; cache entries are JSON, so that is not a factor.

### Established Patterns

- Two parallel resolvers: `bm-sdk query` runs the SDK (`sdk/dist`), while `gsd-tools.cjs` and the
  hooks run CJS (`bin/lib`). Any behavior change must land in both and the SDK must be rebuilt.
- Each `bm-sdk query` invocation is a separate node process (`bin/bm-sdk` shim execs
  `sdk/dist/cli.js`), which is why the cache must be on disk.
- `output()` diverts payloads over 50KB to a temp file and prints `@file:<path>`, which is the
  edge case D-04 guards against.

### Integration Points

- CJS: `bin/gsd-tools.cjs` allow-listed cases serve from cache before dispatch and set the active
  key; `bin/lib/core.cjs` `output()` records.
- SDK: `sdk/src/query/query-dispatch.ts` `runQueryDispatch()` serves before planning and records
  on success.
- Invalidation hooks into the config mutation paths in `bin/lib/config.cjs` and
  `sdk/src/query/config-mutation.ts`.
- Phase 21 extends only the allow-list and adds the craft-skill invalidation trigger.
- Phase 22 reads `events.log`, adds the parity and regression tests, rebuilds `sdk/dist` and
  regenerates `dist/bm`.

</code_context>

<deferred>
## Deferred Ideas

- `agent-skills` caching and craft-skill invalidation: Phase 21 (CACHE-02, INVAL-02).
- Cross-twin parity test, regression guard, measured hit rate, `sdk/dist` rebuild and `dist/bm`
  regen with `build-bm --check` PASS: Phase 22 (MEAS-01, MEAS-02, TWIN-01, TWIN-02).
- A `cache.stats` query surface for reading `events.log`: only if Phase 22's measurement actually
  needs a command rather than reading the file.
- Caching `init.*` or `roadmap.get-phase`, caching the write and mutation queries, and any cache
  that persists across sessions: excluded by the milestone's Out of Scope table.
- Caller-driven `--fields` projection on `init.*` (PROJ-01) and the RTK companion recipe (RTK-01):
  parked in Future Requirements.

### Reviewed Todos (not folded)

`todo.match-phase 20` returned 8 candidates, all matched on generic keyword overlap (`phase`,
`config`, `query`, `user`) and none touching the query read path or the resolvers. Nothing folded.
Highest scorers for the record: the Next-Up recommendation bug, the Phase 11 drift-detector
follow-ups, and the plan-phase upstream-gate collapse. All stay as todos.

</deferred>

---

*Phase: 20-session-cache-core-for-config-get-and-resolve-model*
*Context gathered: 2026-11-12*

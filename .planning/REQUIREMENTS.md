# Requirements: GSD Performance Optimization (Buildomator)

**Defined:** 2026-11-12
**Core Value:** Reduce GSD's per-turn token overhead and agent spawn latency without breaking multi-CLI compatibility or creating fork maintenance burden.

## v5.2 Requirements

Milestone v5.2: Token-lean `bm-sdk query`. Seed: `.planning/seeds/token-lean-sdk-query.md`.
Evidence: ogaude's `rtk discover` data on GitHub issue #27 (1,681 queries over 30 days;
per-key split in the 2026-07-26 comment).

### Cache

- [ ] **CACHE-01**: A repeated `config-get` for the same key within one session is served from cache instead of re-reading config from disk.
- [ ] **CACHE-02**: A repeated `agent-skills` query for the same agent within one session is served from cache.
- [ ] **CACHE-03**: A repeated `resolve-model` query for the same agent and profile within one session is served from cache.
- [ ] **CACHE-04**: The cache is scoped to one session and bounded in lifetime: a later session never receives a value cached by an earlier one.
- [ ] **CACHE-05**: The cache is fail-open. A miss, a corrupt entry, an unwritable cache location, or a concurrent writer falls back to the live read, and a cached answer is always byte-identical to what the live read would have returned.
- [ ] **CACHE-06**: A user can turn the cache off with one config key and get the pre-cache behavior back.

### Invalidation

- [ ] **INVAL-01**: A `config-set` invalidates the cached `config-get` entry, so a read later in the same session observes the written value.
- [ ] **INVAL-02**: A craft-skill insert or release invalidates the cached `agent-skills` entry for the affected agent, so the propose-on-fit re-read still observes the inserted skill.
- [ ] **INVAL-03**: A config or agent-skills source file changed on disk by something other than the CLI (a hand edit, another agent, a plugin update) is not served from a stale cache entry.

### Measurement

- [ ] **MEAS-01**: The cache hit rate and the call and byte saving are measured on a real multi-phase run and recorded as numbers, not estimates.
- [ ] **MEAS-02**: A regression check keeps the cached read path from drifting back to re-querying, so the saving does not silently erode.

### Twin Parity

- [ ] **TWIN-01**: The cache lands in both the CJS (`bin/lib`) and SDK (`sdk/src`) resolvers with identical observable behavior, proven by a cross-twin parity test.
- [ ] **TWIN-02**: `sdk/dist` is rebuilt and `dist/bm` regenerated, with `build-bm --check` reporting PASS on a clean tree.

## Future Requirements

Deferred, tracked but not in this roadmap.

### Query output

- **PROJ-01**: Caller-driven `--fields` field projection on `init.execute-phase` as a measured pilot, then the other `init.*` bundles. Parked by measurement, not preference: through the installed plugin the bundles are mostly load-bearing and the remaining win is 15 to 20% at the cost of a full cross-consumer audit of workflows, the executor and verifier agents, and the init handler's own logic.
- **RTK-01**: Document an opt-in RTK companion scoping that optimizes the query surface and excludes the `grep` and `find` shapes that broke the code reviewer. Blocked until ogaude ships the upstream `bm-sdk query` handler.

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Bundling or enabling RTK from Buildomator | RTK is a global PreToolUse hook that rewrites bash session-wide, so there is no safe partial. Two spikes (260418-s52, 260418-s8i) found it broke the code reviewer and the `find` pipelines. The no-bundle call stands. |
| Caching the write and mutation queries | `commit` (218 calls), `worktree.cleanup-wave` (87), `state.*` and `roadmap.update-plan-progress` produce no output to shrink and must not be served from cache. Roughly half of all query traffic is in this bucket. |
| Minifying query output | Already shipped in v4.5.0 (quick 260729-09s), 15 to 20% byte cut on the large bundles with no field loss. |
| A cache that persists across sessions | A stale planning read across sessions is a correctness bug, and the measured win comes from within-session repeats. |
| Caching `init.*` or `roadmap.get-phase` | These read mutable planning state that changes during a run. Their lever is projection, which is parked, not caching. |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CACHE-01 | Phase 20 | Pending |
| CACHE-02 | Phase 21 | Pending |
| CACHE-03 | Phase 20 | Pending |
| CACHE-04 | Phase 20 | Pending |
| CACHE-05 | Phase 20 | Pending |
| CACHE-06 | Phase 20 | Pending |
| INVAL-01 | Phase 20 | Pending |
| INVAL-02 | Phase 21 | Pending |
| INVAL-03 | Phase 20 | Pending |
| MEAS-01 | Phase 22 | Pending |
| MEAS-02 | Phase 22 | Pending |
| TWIN-01 | Phase 22 | Pending |
| TWIN-02 | Phase 22 | Pending |

**Coverage:**
- v5.2 requirements: 13 total
- Mapped to phases: 13 (Phase 20: 7, Phase 21: 2, Phase 22: 4)
- Unmapped: 0

---
*Requirements defined: 2026-11-12*
*Last updated: 2026-11-12 after v5.2 roadmap creation*

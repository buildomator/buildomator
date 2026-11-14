# Requirements: GSD Performance Optimization (Buildomator)

**Defined:** 2026-11-12
**Core Value:** Reduce GSD's per-turn token overhead and agent spawn latency without breaking multi-CLI compatibility or creating fork maintenance burden.

## v5.2 Requirements

Milestone v5.2: Token-lean `bm-sdk query`. Seed: `.planning/seeds/token-lean-sdk-query.md`.
Evidence: ogaude's `rtk discover` data on GitHub issue #27 (1,681 queries over 30 days;
per-key split in the 2026-07-26 comment), plus the 2026-11-13 measurement recorded in the seed
that re-aimed this milestone from caching onto call elimination.

The lever is the number of `bm-sdk query` invocations, not the work inside one. A query call costs
~110ms (about half node startup, about half parsing the 1.73 MB `sdk/dist/cli.js` bundle) and one
Bash round trip of agent context. The read it performs costs 0.032ms. So collapsing N single-key
reads into one composite call is worth roughly N-1 times 110ms and N-1 round trips of context;
making the read itself faster is worth nothing.

`check.config-gates` already exists, is registered, works, returns 26 config keys in one call, and
is used by zero workflows. 37 of the 111 `config-get` call sites in `workflows/`, `skills/` and
`agents/` are replaceable with it today, with no new query surface.

### Composite adoption

- [x] **CALL-01**: Every workflow, skill or agent file that reads two or more config keys which `check.config-gates` already exposes reads them with one composite call instead of one call per key.
- [x] **CALL-02**: Each replaced call site keeps its previous effective value, including the value it falls back to when the key is absent, verified key by key against the inline `--default` or `|| echo` fallback it replaces.
- [x] **CALL-03**: A file that needs only one key the composite exposes is left alone. Swapping one call for one call saves no spawn and adds 25 unused keys to context.

### Composite surface

- [ ] **SURF-01**: The hot config keys no composite exposes yet are added to `check.config-gates`, frequency first: `commit_docs` (8 sites), `workflow.tdd_mode` (4), `workflow.test_command` (4), `workflow.ultracode` (3), `workflow.ai_integration_phase` (2), `workflow.worktree_skip_hooks` (2), `workflow.auto_approve_non_critical` (2).
- [ ] **SURF-02**: The review backend host and model keys get their own composite, collapsing the 13 single-key `review.*` reads in `workflows/review.md`, the densest cluster in the tree.
- [ ] **SURF-03**: Adding a key to a composite is additive: no existing caller receives a different value or loses a field.

### Measurement

- [ ] **MEAS-01**: The call-count reduction is recorded as measured before and after numbers on a real multi-phase run, in the units that matter (query invocations, wall clock, Bash round trips), not as a cache hit rate.
- [ ] **MEAS-02**: A regression check fails when a file introduces a single-key `config-get` for a key an adopted composite already exposes, so the collapse does not silently unwind.

### Twin Parity

- [ ] **TWIN-01**: Twin work is scoped to callers that exist. The `check` family lives only in the SDK twin and only `bm-sdk query` callers use it; the CJS twin gets the family only when a CJS or hook caller actually needs it. Verified: `gsd-tools.cjs check` is an unknown command today and nothing calls it.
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
| A session cache for the deterministic reads | Measured dead 2026-11-13 and cut from this milestone. A `config-get` call costs ~110ms, of which the read and parse a cache would remove is 0.032ms, and a cache hit still pays 0.012ms to read its entry and stat the source. Net saving 0.02ms per call, 0.018% of the call, and zero tokens: the repeat call still runs as Bash and still returns the same bytes into context. In exchange it adds a stale-read surface needing two freshness guards, invalidation on every config mutation and a kill switch. Full numbers in the seed. |
| Caching the write and mutation queries | `commit` (218 calls), `worktree.cleanup-wave` (87), `state.*` and `roadmap.update-plan-progress` produce no output to shrink. Moot now that caching is out entirely, kept as a record of the original scoping. |
| Minifying query output | Already shipped in v4.5.0 (quick 260729-09s), 15 to 20% byte cut on the large bundles with no field loss. |
| Caching `init.*` or `roadmap.get-phase` | These read mutable planning state that changes during a run. They are already composites, which is the pattern this milestone extends. |
| Making the read itself faster | Measured at 0.032ms on a 170-byte `config.json` already in the page cache. There is nothing there to win. |
| A thin CLI entry that skips the 1.73 MB bundle | Real and worth ~50ms per call, but it is a latency fix, not a token fix, and it touches the CLI entry path for every command. Its own milestone if per-call latency ever becomes the complaint. |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| CALL-01 | Phase 20 | Complete |
| CALL-02 | Phase 20 | Complete |
| CALL-03 | Phase 20 | Complete |
| SURF-01 | Phase 21 | Pending |
| SURF-02 | Phase 21 | Pending |
| SURF-03 | Phase 21 | Pending |
| MEAS-01 | Phase 22 | Pending |
| MEAS-02 | Phase 22 | Pending |
| TWIN-01 | Phase 22 | Pending |
| TWIN-02 | Phase 22 | Pending |

**Coverage:**
- v5.2 requirements: 10 total
- Mapped to phases: 10 (Phase 20: 3, Phase 21: 3, Phase 22: 4)
- Unmapped: 0

**Withdrawn 2026-11-13:** CACHE-01 to CACHE-06 and INVAL-01 to INVAL-03. The session cache they
specified was measured at 0.018% of a call's cost and zero token saving. See the Out of Scope table
and the seed. No part of them carried forward: a faster read is not the lever, a smaller call count is.

---
*Requirements defined: 2026-11-12*
*Last updated: 2026-11-13 after the cache measurement re-aimed the milestone onto call elimination*

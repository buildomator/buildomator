# Phase 20: Session Cache Core for config-get and resolve-model - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md. This log preserves the alternatives considered.

**Date:** 2026-11-12
**Phase:** 20-session-cache-core-for-config-get-and-resolve-model
**Areas discussed:** none (user declined discussion; decisions made by Claude from codebase scout)

---

## Offered gray areas

Four phase-specific gray areas were identified after scouting the two resolvers and presented for
selection. The user answered "nothing to discuss", so no area was explored interactively and all
four were resolved from codebase evidence instead.

| Area offered | Alternatives presented | Resolved as |
|--------------|------------------------|-------------|
| Cache seam and payload | Dispatch/output seam storing serialized bytes, vs in-handler typed values | Output seam, serialized bytes (D-01, D-02) |
| Session scope and fallback | `CLAUDE_CODE_SESSION_ID`, vs TTL, vs coexist-style hook marker; fallback when absent | Env session id, bypass when absent (D-06, D-07) |
| Freshness guarantee | Re-stat source on every hit, vs explicit invalidation only, vs content hash | Both guards: bigint-stat signature plus coarse invalidation on config mutation (D-10) |
| Disable switch and observability | Config key vs env var (chicken-and-egg on caching the config read); silent fail-open vs counters | `workflow.query_cache` config key, env var as secondary, append-only events log (D-12, D-13, D-15) |

---

## Evidence that drove the decisions

Facts established during the scout, each of which removed an option rather than being a preference
call:

- `bin/bm-sdk` execs `sdk/dist/cli.js` as a fresh process per invocation, so an in-process memo
  saves nothing. The cache must be cross-process and on disk.
- `CLAUDE_CODE_SESSION_ID` is present in the Bash tool environment (verified live, Claude Code
  2.1.319), so a real session scope key exists without any hook plumbing.
- `GSD_TEMP_DIR` (`bin/lib/core.cjs:219`), `reapStaleTempFiles()` and the session-keyed marker
  pattern in `bin/lib/coexist.cjs` already exist, so the location, the GC shape and the session-id
  validation are all reuse rather than new invention.
- `core.output()` (CJS) and `runQueryDispatch()` (SDK) are each the single point where a query's
  answer is serialized, which makes byte identity with the live read structural rather than a
  review obligation.
- `core.output()` diverts payloads over 50KB to a temp file and prints `@file:<path>`, which is
  why `@file:` responses are never cached.

## Concern raised, not blocking

A session cache saves disk reads, parse and resolution work, so latency per repeat call. It does
not reduce agent context tokens: the repeat `config-get` still runs as a Bash call and still
returns the same bytes into context. MEAS-01's byte saving only materializes if callers stop
issuing the repeat call. Recorded in CONTEXT.md `<specifics>` as a reason to keep this phase's
machinery small, and left for Phase 22 to measure honestly. The phase scope was not changed.

## Claude's Discretion

- Module internals and function naming inside the two cache modules.
- Hash choice and key serialization format.
- Entry file naming and on-disk JSON shape.
- Test placement and naming, per `.planning/codebase/TESTING.md`.
- Whether the SDK twin reuses the CJS module through the runtime bridge or keeps an independent
  TypeScript implementation.

## Deferred Ideas

- `agent-skills` caching and craft-skill invalidation: Phase 21.
- Parity test, regression guard, measured hit rate, `dist` and `dist/bm` regen: Phase 22.
- A `cache.stats` query surface for reading the events log: only if Phase 22 needs it.
- `init.*` and `roadmap.get-phase` caching, write-query caching, cross-session persistence:
  excluded by the milestone Out of Scope table.

## Todos reviewed

`todo.match-phase 20` returned 8 candidates, all keyword-noise matches with no bearing on the
query read path. None folded into scope.

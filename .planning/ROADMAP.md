# Roadmap: GSD Performance Optimization

## Milestones

- [x] **v1.0 MVP** — Phases 1-3 (shipped 2026-04-06)
- [x] **v1.1 Session Continuity** — Phases 4-5 (shipped 2026-04-20; Phase 6 dropped, rehomed to v1.2 backlog)
- [x] **v1.2 Upstream Resilience** — Phases 7-9 (shipped 2026-04-24 — 3 phases, 3 plans, 14 tasks, ~26min executor time)
- [x] **v1.3 Consistency & Code-Integrity Safeguards** — Phases 10-11 (shipped 2026-06-27, released as plugin v4.0.0)
- [x] **v4.1 Buildomator Rebrand** — Phases 12-15 (shipped 2026-07-14, released as plugin v4.1.0)
- [x] **v4.9 Craft Skill Catalog** (Phases 16-18, shipped 2026-10-13; released as plugin v4.9.2 on 2026-10-14)
- [x] **v5.1 Decision Reconciliation Guard**: Phase 19 (shipped 2026-11-04)
- [ ] **v5.2 Token-lean bm-sdk query**: Phases 20-22 (active)

## Phases

<details>
<summary>v1.0 MVP (Phases 1-3) — SHIPPED 2026-04-06</summary>

- [x] Phase 1: Skill and Agent Optimization (3/3 plans) — completed 2026-04-01
- [x] Phase 2: MCP Server (2/2 plans) — completed 2026-04-04
- [x] Phase 3: Plugin Packaging and Memory (5/5 plans) — completed 2026-04-06

Full details: [milestones/v1.0-ROADMAP.md](milestones/v1.0-ROADMAP.md)

</details>

<details>
<summary>v1.1 Session Continuity (Phases 4-5) — SHIPPED 2026-04-20</summary>

- [x] Phase 4: Checkpoint and Resume (3/3 plans) — completed 2026-04-11 (live `/compact` UAT passed 2026-04-20)
- [x] Phase 5: Backup Trigger and Cleanup (2/2 plans) — completed 2026-04-20
- [~] Phase 6: Upstream Compatibility and Documentation — dropped 2026-04-20; rehomed to v1.2

Full details: [milestones/v1.1-ROADMAP.md](milestones/v1.1-ROADMAP.md)

</details>

<details>
<summary>v1.2 Upstream Resilience (Phases 7-9) — SHIPPED 2026-04-24</summary>

- [x] Phase 7: File-Layout Drift Detector (1/1 plans) — completed 2026-04-21 (baseline 109/38/71; first CI workflow on this repo)
- [x] Phase 8: HANDOFF Schema Baseline + Detector (1/1 plans) — completed 2026-04-21 (schema + 2 detectors; handoff-schema CI job live)
- [x] Phase 9: Unified Check + Docs (1/1 plans) — completed 2026-04-21 (umbrella + README tour + CHANGELOG + 9-step post-sync checklist)

Full details: [milestones/v1.2-ROADMAP.md](milestones/v1.2-ROADMAP.md)

</details>

<details>
<summary>✅ v1.3 Consistency & Code-Integrity Safeguards (Phases 10-11): SHIPPED 2026-06-27 (plugin v4.0.0)</summary>

**v1.3 Consistency & Code-Integrity Safeguards (Phases 10-11): SHIPPED 2026-06-27**

Addresses **cross-session drift**: independent agent sessions, no shared memory, produce
locally-reasonable but globally-inconsistent code (duplicate logic under different names,
oscillating naming conventions, split architectural patterns, half-finished stubs). Two
complementary tracks: prevention stops new drift, detection reconciles existing drift.
Origin: `/gsd:explore` session 2026-06-26. VibeDrift v0.14.0 empirically evaluated on 4 repos
(see [milestones/v1.3-ROADMAP.md](milestones/v1.3-ROADMAP.md) for findings: adopt as optional
external gate + cherry-pick its heuristics; do not vendor).

- [x] Phase 10: Convention and Architectural Conformance (completed 2026-06-26)
- [x] Phase 11: Drift Detection and Consistency Gate (completed 2026-06-27)

### Phase 10: Convention and Architectural Conformance

**Goal:** Stop a new file from introducing cross-session convention/architectural drift, using
the conventions the codebase already exhibits (derived by majority vote, not hardcoded).

**Requirements:** CONV-01, CONV-02, CONV-03, CONV-04

**Success criteria:**

1. `gsd-pattern-mapper` writes a Conventions section (identifier casing, file-name casing, export style) to PATTERNS.md, derived by majority vote with an entropy signal.
2. `gsd-code-reviewer` flags a deliberately convention-violating changed file and passes a conforming one.
3. Verb-vs-body intent and architectural-split (DI vs env, error-handling) checks run with no new runtime dependency, in the existing review path.

**Plans:** 3/3 plans complete

Plans:
**Wave 1**

- [x] 10-01-PLAN.md — TDD: bin/lib/conventions.cjs (deriveConventions + checkConformance) + tests/conventions.test.cjs (Wave 0 first)

**Wave 2** *(blocked on Wave 1 completion)*

- [x] 10-02-PLAN.md — Wire `verify conventions` JSON subcommand (manifest/alias/router/handler) + CI test job

**Wave 3** *(blocked on Wave 2 completion)*

- [x] 10-03-PLAN.md — pattern-mapper Conventions section + code-reviewer CONVENTION tier + code-review.md wiring

### Phase 11: Drift Detection and Consistency Gate

**Goal:** Surface existing cross-session drift repo-wide and gate the pre-1.0 release ceremony.
Detection is 100% native (D-01/D-04 retired the "fallback" framing): three native layers (Phase 10
conventions reuse + phantom/placeholder + MinHash+LCS structural-dup) are the primary sweep, and
VibeDrift is treated as a second upstream whose heuristics are ported and watched, never invoked.

**Depends on:** Phase 10 (reuses the convention-extraction logic as native detection layer 1)

**Requirements:** DRIFT-01, DRIFT-02, DRIFT-03, DRIFT-04, DRIFT-05

**Success criteria:**

1. `audit-milestone` runs an optional, config-gated integrity gate that the intentional CJS<->SDK dual resolver does not trip (allowlist verified, suppressions auditable in the report).
2. `/gsd:scan --drift` produces a ranked drift report on gsd-plugin.
3. Native-primary proven: the sweep runs entirely via native checks (zero runtime dep, VibeDrift never invoked).

**Plans:** 5/5 plans complete

Plans:
**Wave 1**

- [x] 11-01-PLAN.md — TDD: bin/lib/semantic-dup.cjs (MinHash+LCS structural near-clone) + tests + calibration on gsd-plugin
- [x] 11-02-PLAN.md — TDD: bin/lib/phantom-scaffolding.cjs + bin/lib/drift-allowlist.cjs + committed .gsd/drift-allowlist.json + .vibedriftignore + tests
- [x] 11-03-PLAN.md — VibeDrift second-upstream watch (bin/check-vibedrift-release.sh) + README + cron-install checkpoint (autonomous:false)

**Wave 2** *(blocked on 11-01 + 11-02)*

- [x] 11-04-PLAN.md — Wire `verify drift` subcommand (cmdVerifyDrift + router) + CJS<->SDK parity (manifest/aliases/2 config keys/dist rebuild) + CI drift-detectors job

**Wave 3** *(blocked on 11-04)*

- [x] 11-05-PLAN.md — `/gsd:scan --drift` ranked report branch + audit-milestone §5.6 opt-in warn-first Drift Integrity Gate

</details>

<details>
<summary>✅ v4.1 Buildomator Rebrand (Phases 12-15): SHIPPED 2026-07-14 (plugin v4.1.0)</summary>

**v4.1 Buildomator Rebrand (Phases 12-15): SHIPPED 2026-07-14 (released as plugin v4.1.0)**

Renames the project to Buildomator and adds a `/bm:` command surface generated as a
second plugin from the same source, while `/gsd:*` keeps working untouched through the
whole 4.x line. One `bin/build-bm.cjs` step produces the committed `dist/bm` package
under a byte-level drift gate; coexistence is guarded against hook double-fire and
concurrent state writes; buildomator.com and the v5.0 (2026-10-01) `/gsd:` retirement
date are wired across the manifests, README, CHANGELOG, and the on-use nudge.

- [x] Phase 12: Two-Plugin Build Foundation (2/2 plans) — completed 2026-07-04
- [x] Phase 13: Buildomator Plugin (4/4 plans) — completed 2026-07-06
- [x] Phase 14: Backward Compatibility and Coexistence (5/5 plans) — completed 2026-07-11
- [x] Phase 15: Buildomator Identity and Communications (5/5 plans) — completed 2026-07-14

Full details: [milestones/v4.1-ROADMAP.md](milestones/v4.1-ROADMAP.md)

</details>

<details>
<summary>v4.9 Craft Skill Catalog (Phases 16-18): SHIPPED 2026-10-13 (released as plugin v4.9.2 on 2026-10-14)</summary>

Let Buildomator reach external domain-craft skills just in time: proposed and assessed only
when a task enters their domain, injected into the one agent context that needs them, with no
startup token tax, no redistribution, and a trust gate on both safety and license. Requirements
CAT-01 through CAT-08 all delivered.

- [x] Phase 16: Catalog and Trust Gate Foundation (5/5 plans, completed 2026-10-05)
- [x] Phase 17: v1 Capability Wiring and Propose-on-Fit (5/5 plans, completed 2026-10-06)
- [x] Phase 18: Agent Skills Spec Upstream and SKILL.md Conformance Gate (5/5 plans, completed 2026-10-12)

Full details: [milestones/v4.9-ROADMAP.md](milestones/v4.9-ROADMAP.md)

</details>

<details>
<summary>v5.1 Decision Reconciliation Guard (Phase 19) — SHIPPED 2026-11-04</summary>

- [x] Phase 19: Decision Reconciliation Guard (4/4 plans) — completed 2026-11-03, released as plugin v5.1.0 on 2026-11-04

Reconciles a newly recorded decision against the always-loaded authority docs: a clear
contradiction rewrites the stale rule and commits it on its own, an ambiguous one and every
session-start case ask first. RECON-01 through RECON-07 complete; human UAT 3/3 pass.

Full details: [milestones/v5.1-ROADMAP.md](milestones/v5.1-ROADMAP.md)

</details>

### v5.2 Token-lean bm-sdk query (Phases 20-22, active)

Cut repeated read-only `bm-sdk query` traffic with a session-scoped, fail-open cache on the
three read keys with measured repeats: `config-get` (284 calls over 30 days, 16.9% of all
queries), `agent-skills` (161, 9.6%) and `resolve-model` (24, 1.4%). Writes, `init.*` and
`roadmap.get-phase` stay uncached. Every behavior change lands in both twins (`bin/lib` CJS
and `sdk/src` with committed `sdk/dist`), and `dist/bm` is regenerated. Seed:
`.planning/seeds/token-lean-sdk-query.md`.

- [ ] **Phase 20: Session Cache Core for config-get and resolve-model**
- [ ] **Phase 21: agent-skills Cache with Craft-Skill Invalidation**
- [ ] **Phase 22: Measurement, Regression Guard and Twin Parity Close**

### Phase 20: Session Cache Core for config-get and resolve-model
**Goal**: A repeated `config-get` or `resolve-model` within one session is answered from a session-scoped cache that can never serve a stale or divergent answer, and a user can switch it off with one key.
**Depends on**: Nothing (first phase of this milestone)
**Requirements**: CACHE-01, CACHE-03, CACHE-04, CACHE-05, CACHE-06, INVAL-01, INVAL-03
**Success Criteria** (what must be TRUE):
  1. Running the same `config-get` key twice in one session reads config from disk once, and the second answer is byte-identical to the live read.
  2. After a `config-set`, a `config-get` for that key in the same session returns the newly written value, not the cached one.
  3. Editing the config file by hand (or from another process) between two reads makes the next read return the edited value.
  4. A new session never receives a value cached by an earlier session, and a corrupt entry, an unwritable cache location or a concurrent writer silently falls back to the live read with the same answer.
  5. Setting the single config key that disables the cache restores the pre-cache behavior: every query reads live.
**Plans**: TBD

### Phase 21: agent-skills Cache with Craft-Skill Invalidation
**Goal**: A repeated `agent-skills` query for the same agent is served from cache, and the craft-skill propose-on-fit flow still observes a skill it just inserted or released.
**Depends on**: Phase 20 (reuses the cache core, scoping, fail-open and disable switch)
**Requirements**: CACHE-02, INVAL-02
**Success Criteria** (what must be TRUE):
  1. Running `agent-skills` twice for the same agent in one session reads the source once, with a byte-identical second answer.
  2. After a craft-skill insert for an agent, re-querying `agent-skills` for that agent returns the inserted skill (the `workflows/quick.md` step 2.1 propose-on-fit re-read still sees the change).
  3. After a craft-skill release, re-querying `agent-skills` for that agent no longer returns the skill.
  4. An insert or release for one agent does not return stale data for that agent and does not break cached answers for unrelated agents.
  5. An `agent-skills` source file changed on disk outside the CLI (hand edit, another agent, plugin update) is reflected on the next query.
**Plans**: TBD

### Phase 22: Measurement, Regression Guard and Twin Parity Close
**Goal**: The saving is proven with real numbers, protected from silent erosion, and shown to be identical in both twins and in the generated `bm` package.
**Depends on**: Phase 21
**Requirements**: MEAS-01, MEAS-02, TWIN-01, TWIN-02
**Success Criteria** (what must be TRUE):
  1. A real multi-phase run records the cache hit rate and the call and byte saving per key as measured numbers in a committed record.
  2. A regression check fails when a cached read path goes back to re-querying, and passes on the current tree.
  3. A cross-twin parity test shows the CJS and SDK resolvers return identical answers and identical invalidation behavior for `config-get`, `agent-skills` and `resolve-model`, including the insert-then-re-read case.
  4. `sdk/dist` is rebuilt and `dist/bm` regenerated, and `build-bm --check` reports PASS on a clean tree.
**Plans**: TBD

## Backlog

Still-deferred, carried forward (surfaces at next `/gsd:new-milestone`):

- **LIFE-02** — staleness threshold detection for HANDOFF.json (resume refuses / warns on stale)
- **LIFE-03** — dedicated `/gsd:checkpoint` skill for manual save (optional; current manual path works via `/gsd:pause-work`)
- **BEHAVIOR-01** — integration tests detect semantic regressions in upstream skills that keep the same name but change behavior (needs integration-test infra)
- **UPST-03** — upstream-PR packaging (blocked on reassessment: is upstream still the right destination given their 1.34→1.38.x trajectory?)
- **UPST-04** — PR-ready diff preparation for upstream submission (blocked on UPST-03)
- **COMPAT-05** RESOLVED 2026-07-14 (quick 260714-coq): `pluginIdentity` in `bin/lib/coexist.cjs` is now segment-based, so `/bm/hooks/` and off-cache or any-marketplace bm installs identify as `bm` correctly. It previously matched only `/bm/bin/`. Permanent tests in `tests/coexist.test.cjs`.
- **COMPAT-06** — SessionStart single-fire has a first-event TOCTOU window (accepted trade-off D-03): both plugin copies can each run SessionStart once before bm's marker lands, so non-idempotent session-start work (context injection, autoMigrate) may double-run on the very first event of a both-active session. Bounded and tested; close the residual window if a marker-free election becomes feasible. Parked from Phase 14 verification (minor, non-blocking).

## Progress

| Milestone | Phases | Shipped |
|-----------|--------|---------|
| v1.0 MVP | 3 | 2026-04-06 |
| v1.1 Session Continuity | 2 (+ 1 dropped) | 2026-04-20 |
| v1.2 Upstream Resilience | 3 | 2026-04-24 |
| v1.3 Consistency & Code-Integrity Safeguards | 2 | 2026-06-27 |
| v4.1 Buildomator Rebrand | 4 | 2026-07-14 |
| v4.9 Craft Skill Catalog | 3 | 2026-10-13 (released v4.9.2 2026-10-14) |
| v5.1 Decision Reconciliation Guard | 1 | 2026-11-04 |
| v5.2 Token-lean bm-sdk query | 3 (active) | - |

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 20. Session Cache Core for config-get and resolve-model | 0/0 | Not started | - |
| 21. agent-skills Cache with Craft-Skill Invalidation | 0/0 | Not started | - |
| 22. Measurement, Regression Guard and Twin Parity Close | 0/0 | Not started | - |

# Tier B plan: the 34 candidate upstream ports

Companion to `upstream-triage-v1.21-v1.23.md`. Tier A (3 items) is shipping as quick task
261129-sc6. This plans the remaining 34.

## The governing fact

Tier A went 3 for 3 because each item was reproduced against this tree before it was planned.
**None of the 34 Tier B items was reproduced.** For each one I located the code path and stopped.
So planning 34 ports would be planning on an unverified base, and some of that work would be
fixing bugs we do not have.

Two are already known to be shaky:

- **097** (`~/.gsd/defaults.json` per-key merge). Our global layer lives in the init/choices
  assembly at `bin/lib/config.cjs:147`, and `loadConfig` has no global layer at all. Upstream's
  fix targets a layering we do not have.
- **024** (ghost REQ-ID warning). Our `requirements.mark-complete` is already a no-op, because
  REQUIREMENTS.md here is prose with inline `(Delivered: ...)` rather than checkboxes.

Expect real attrition. That is the point of P1.

## Phase order

### P1. Confirm or drop

Reproduce each of the remaining 33 against this tree the way A1 was reproduced: run it, or read
the specific line and state why it cannot fire. Each item comes out **confirmed**, **not
present**, or **already fixed here**.

This is cheap next to porting, and it is the only phase that must come first. Output is a
revised Tier B list, which is what every later phase plans against. If attrition is heavy, some
phases below collapse or disappear.

Deliverable: one table, item number to verdict to evidence. No code changes.

### P2. STATE.md writer correctness (5 items)

032, 055, 068, 092, 093.

One subsystem, shared fixtures, and a lineage this project already knows: issues #9 and #32, and
the null-sentinel invariant that says a writer writes only what it parsed. Highest confidence of
the porting phases because we have been in this code before.

Watch: `state-document.generated.cjs` has a real generator (`gen:state-document`), so edits go to
the source, not the generated file.

### P3. Roadmap and phase identity parsing (6 items)

016, 019, 029, 030, 078, 113.

All six are "two spellings of one phase" or "the wrong heading claimed as the milestone". They
share a parsing surface and a single set of fixtures. 113 is the one with teeth: a heading that
merely mentions a version overwrites the curated `milestone_name` on every STATE.md write.

### P4. Hostile input and path robustness (8 items)

008, 009, 026, 036, 038, 106, 107, 121.

Named pipes that hang a read, symlinked `$HOME` and out-of-repo `.planning`, macOS
case-insensitive realpath, signed-commit log parsing, commits outside the checkout, and the
`pr-branch` remote-ref name. Grouped because they share one test harness: a fixture tree of
hostile filesystem inputs.

107 deserves priority inside this phase. We are macOS-primary, and two letter-case spellings of
one folder comparing unequal is the kind of bug that produces a duplicated PATH export and a
self-heal that rejects a correct bundle.

### P5. Verify and audit reporting honesty (6 items)

004, 005, 060, 091, 105, 123.

The common thread is a report that claims more than it checked: an all-clear from a scan that
read nothing, a scope text that does not name what it walks, a plan baseline nobody measured, a
`gaps_found` report that never goes stale, a closed deferred item read as many open ones.

This phase is worth more than its item count suggests, because every one of these makes a gate
lie, and a gate that lies is worse than no gate.

### P6. Model routing and runtime identity (4 items)

042, 062, 100, 112.

Both twins, and the model catalog. 100 (a budget tier routing to an expensive model) is the one
with a direct cost consequence; confirm our equivalent cell before porting, since our catalog is
shaped as profiles / phaseTypes / adaptiveTierMap / runtimeTierDefaults / agents and has no `low`
cell by that name.

### P7. Config provenance (2 items)

087, 097 (097 pending P1).

Per-key provenance and section barriers. **Scope this with v5.3, not beside it.** It sits on the
config-gates workstream and the open WS-01 backlog item about the remaining `loadConfig` sites,
and doing it twice would be worse than doing it late.

### P8. Startup cost (2 items), last

043, 086.

Lazy module loading, and reading the git layout from `.git` / `gitdir` / `commondir` instead of
spawning `git rev-parse`.

Two reasons this goes last. It touches module loading across all 75 files in `bin/lib`, so it
conflicts with every other phase if run concurrently. And it is the only phase whose success
criterion is a measurement rather than a test: our v5.2 finding was ~110ms per `bm-sdk query`,
almost all of it node start plus a 1.73MB bundle parse. Upstream reports loading ~220 modules
per call before the change; `bin/gsd-tools.cjs` has 30 top-level requires over 75 lib modules,
so our headroom is real but smaller. Measure before, measure after, and be willing to drop it if
the number does not move.

Note 086 may be partly moot here: our `findProjectRoot` (`bin/lib/core.cjs:108`) already walks the
filesystem rather than shelling out. P1 settles it.

## Leftover

**024** carries no phase. P1 almost certainly resolves it as not present.

## Fixed cost per phase

Every porting phase (P2 through P8) pays the same overhead: land both twins, rebuild `sdk/dist`,
regenerate `dist/bm`, get `build-bm --check` to PASS on a clean tree, register new tests in
`check-drift.yml`, and prove each new gate can go red.

That overhead is per phase, not per item, which is the argument for seven phases rather than
thirty-four. It is also the argument against splitting any of these further.

## Where this belongs

P7 belongs inside v5.3. P8 is adjacent to v5.3's cost theme and could go either way. P1 through
P6 are a maintenance sync that does not depend on v5.3 at all and could run before it.

The cleanest shape: run **P1 now** (it is cheap, it has no dependencies, and it makes everything
after it honest), fold **P7** into v5.3 when the requirements are signed, and decide P2 through
P6 ordering from P1's attrition table.

---
task: Finish the v5.3.0 GSD to BM message rebrand and widen the brand gate
status: in-progress
created: 2026-12-26
---

# Finish the GSD to BM message rebrand

## Problem

v5.3.0 rebranded 44 message strings to `BM: ` and named two deliberate
survivors (the `/gsd:` migration notice and the upstream release watcher).
Five more survived unintentionally, all in the workspace.json intelligence
path. The proof they are misses: `bin/bm-tools.cjs:1445` already says
`BM: workspace.json intelligence injected.` six lines below a sibling that
still says `GSD: workspace.json config read failed`.

`tests/banner-brand.test.cjs` is the guard for this class and missed them
for two reasons: its roots are prose trees only (never `bin/` or `hooks/`),
and it detects only the banner form `GSD` + U+25BA, never the `GSD: `
message-prefix form.

## Scope

1. Five strings, brand token only:
   - `bin/lib/workspace-json.cjs` lines 32, 49, 59, 99
   - `bin/bm-tools.cjs` line 1439
2. A second detector in `tests/banner-brand.test.cjs` for the `GSD: ` prefix
   form over `bin/`, `hooks/` and `sdk/src`, with an explicit allow-list for
   the two deliberate survivors.
3. CHANGELOG `[5.4.0]`, version bump across the sites the alignment gate
   checks, dist/bm regenerated.

## Out of scope

- `bin/bm-tools.cjs:1310` and `:1341`: deliberate, both inside
  `if (hookIdentity === 'gsd')`, addressing a `/gsd:` user on purpose.
- `hooks/gsd-staleness-reminder.js`: already says `BM: ` in source. The
  `GSD: Your cached plugin is 16 days old.` the user saw came from the
  cached bm/5.1.1, which predates the rebrand.
- Upstream: `get-shit-done-redux` has no workspace.json code and no `GSD: `
  prefix strings. Nothing to patch there.
- `tests/bm-transform.test.cjs:173` asserts a literal `GSD: ` survives the
  transform. That is transform fidelity, not brand policy. Leave it.
- `package.json` (2.45.0) and `sdk/package.json`: separate version lines.

## Verification

- New detector red before the fix, naming all five, green after.
- Each allow-list entry matches exactly once.
- banner-brand, bm-transform, bm-parity, version-alignment pass.
- `build-bm --check` PASS on a clean tree.
- `dist/bm/bin/lib/workspace-json.cjs` carries `BM: `.

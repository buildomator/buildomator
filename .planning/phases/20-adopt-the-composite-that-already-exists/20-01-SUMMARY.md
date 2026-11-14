---
phase: 20-adopt-the-composite-that-already-exists
plan: 01
subsystem: sdk-query, verification
tags: [check.config-gates, workstream, equivalence-test, negative-controls]
requires: []
provides:
  - workstream-aware check.config-gates handler
  - tests/config-gates-adoption.test.cjs (the single command answering CALL-01, CALL-02, CALL-03)
affects: [20-02, 20-03, 20-04, 20-05, 20-06]
tech-stack:
  added: []
  patterns: [zero-dep ok/fail test script, fixture matrix with register of known differences]
key-files:
  created: [tests/config-gates-adoption.test.cjs]
  modified: [sdk/src/query/config-gates.ts, sdk/src/query/config-gates.test.ts, sdk/dist/cli.js, sdk/dist/query/config-gates.js, sdk/dist/query/config-gates.js.map]
key-decisions:
  - "check.config-gates passes the active workstream to loadConfig (fixes the root-config blindness that would change values for GSD_WORKSTREAM users after adoption)"
  - "dist/bm deliberately not rebuilt here; the final plan owns the single regeneration"
requirements-completed: [CALL-01, CALL-02, CALL-03]
duration: ~45min
completed: 2026-11-14
---

# Phase 20 Plan 01: Verification floor and workstream-aware composite Summary

`check.config-gates` now honors the active workstream, and one test file (`tests/config-gates-adoption.test.cjs`, 406 lines, about 45 s) proves adoption counts, value equivalence across 10 fixtures, extraction-shape equivalence, shell-read locality, carve-outs and workstream parity.

## Commits

- f5b5aa5 fix(20-01): check.config-gates honors the active workstream
- 534edf1 test(20-01): add config-gates adoption test
- Task 3 (negative controls) changes no tracked file, so it has no commit; the tree was verified clean afterwards.

## Final state of the test (observed)

`timeout 120 node tests/config-gates-adoption.test.cjs` exits 1 with 21 failures, all expected: adoption counts and covered-key reads red for 7 of 7 files (plus per-key read listings), fallback sentence missing for 7 of 7. Carve-outs, fixture matrix (zero unregistered divergences), extraction shapes, locality (fence counts 208/120/190/76/74/100/54, all even) and workstream parity are green. Locality passes vacuously today and says so.

## Revert-and-observe proofs

Task 1, workstream fixture (root `use_worktrees` false, `ws1` true), `GSD_WORKSTREAM=ws1`:

- BEFORE the fix: `config-get workflow.use_worktrees` -> `true`; `check.config-gates` -> `"use_worktrees":false` (RED)
- AFTER the fix and rebuild: `config-get` -> `true`; composite -> `"use_worktrees":true`
- New vitest case with the fix reverted: `AssertionError: expected false to be true // Object.is equality`, `1 failed | 3 passed`. With the fix: `4 passed`.

Task 2, workstream parity with the handler reverted and SDK rebuilt:
`FAIL - GSD_WORKSTREAM=ws1: config-get reports true, composite reports false`, then restored and rebuilt (clean tree).

## Negative controls (nine)

Baseline before any plant: pending adoption 7 of 7, pending fallback sentences 7 of 7, 21 failures, covered reads in verify-work.md at lines 116 (ui_phase) and 461 (security_enforcement), fence counts 208/120/190/76/74/100/54.

| # | Planted input | Gate | Observed failure | Baseline delta | Reverted |
|---|---|---|---|---|---|
| 1 | extra `config-get workflow.ui_phase` appended to verify-work.md | adoption counts | per-key reads 2 -> 3, new one at line 784 named beside 116 and 461 | ui_phase occurrences 1 -> 2 | yes |
| 2 | node_repair output inverted in the handler, SDK rebuilt | fixture matrix | `unregistered divergence in no-config: workflow.node_repair old="true" new="false"` (and 3 more fixtures) | zero unregistered at baseline | yes, rebuilt |
| 3 | bm-code-fixer.md line 218 replaced with a composite fetch | carve-out | `expected 2 occurrences of config-get workflow.use_worktrees, found 1` and `composite fetch present` | clean at baseline | yes |
| 4 | em-dash line appended to quick.md | dash gate (unpinned) | `bad added lines: 1`, exit 1 | n/a | yes |
| 5 | column-0 block reading `$GATES` in verify-work.md | locality | `block starting at line 785 reads the composite without fetching it, line 786` | passing at baseline | yes |
| 6a | indented fetch block, 24 prose lines, indented read block in plan-phase.md | locality | `block starting at line 1117 reads the composite ...`; the first (fetch) block not reported | passing at baseline | yes |
| 6b | one unmatched fence line in plan-phase.md | locality | `odd fence count (209), not evaluated` (fails loudly, file skipped) | 208 at baseline | yes |
| 7 | key typo `context_coverage_gat` in the jq shape | extraction shapes | `SHAPE-JQ context_coverage_gate on all-false: old="false" shape="null"` and on 8 other fixtures | green at baseline | yes |
| 8 | fallback sentence added to verify-work.md, then one word removed from its prefix | fallback sentence | pending 7 -> 6 -> 7, verify-work.md named on the break | 7 of 7 | yes |
| 9 | `Wave 2`, then `M8`, in a test comment | hygiene command | exit 1 on `Wave 2` and exit 1 on `M8` | `clean` at baseline | yes |

After the controls: `test -z "$(git status --porcelain -- workflows agents sdk/src tests)"` exits 0 and config-gates vitest passes (4 tests).

Rejected clean-tree check: `... | wc -l | grep -qx '0'`. BSD `wc -l` pads its output with spaces, so the pattern never matches and the gate always fails. Use `test -z "$(git status --porcelain -- <paths>)"`.

## Reusable gates (verbatim)

DASH GATE, unpinned working-tree form (used by control 4 because its plant is uncommitted):

```bash
python3 -I -c "
import subprocess,sys
f=sys.argv[1]
d=subprocess.run(['git','diff','-U0','--',f],capture_output=True,text=True).stdout
bad=[l for l in d.splitlines() if l.startswith('+') and not l.startswith('+++') and (chr(8212) in l or chr(8211) in l)]
print('bad added lines:', len(bad)); sys.exit(1 if bad else 0)" <file>
```

DASH GATE, pinned form (every plan-end gate). A bare working-tree diff compares against the index, so it returns nothing once a task commits and the gate passes without examining anything.

```bash
python3 -I -c "
import subprocess,sys
f=sys.argv[1]
d=subprocess.run(['git','diff','cd387ef','-U0','--',f],capture_output=True,text=True).stdout
bad=[l for l in d.splitlines() if l.startswith('+') and not l.startswith('+++') and (chr(8212) in l or chr(8211) in l)]
print('bad added lines:', len(bad)); [print(l) for l in bad[:10]]
sys.exit(1 if bad else 0)" <file>
```

PRODUCT HYGIENE GATE (added lines only):

```bash
python3 -I -c "
import re,subprocess,sys
f=sys.argv[1]
d=subprocess.run(['git','diff','cd387ef','--',f],capture_output=True,text=True).stdout
add=[l[1:] for l in d.splitlines() if l.startswith('+') and not l.startswith('+++')]
pats=[r'[Pp]hase\s*\d', r'[Ww]ave\s*\d', r'\b20-0\d\b', r'\bD-?[0-9]+\b', r'\bM[1-8]\b', r'\d{4}-\d{2}-\d{2}']
bad=[(p,l.strip()[:70]) for p in pats for l in add if re.search(p,l)]
print('planning identifiers on added lines:', len(bad)); [print(b) for b in bad[:10]]
sys.exit(1 if bad else 0)" <file>
```

CUE COVERAGE GATE:

```bash
python3 -I -c "
import sys
B=chr(96); CUE='from '+B+'GATES'+B
f=sys.argv[1]
L=open(f,encoding='utf-8').read().splitlines()
fence=0; prose=[]
for n,l in enumerate(L,1):
    if l.lstrip().startswith(B*3):
        fence ^= 1
        continue
    if not fence:
        prose.append((n,l))
fetch=[n for n,l in enumerate(L,1) if 'check.config-gates' in l]
if not fetch:
    print('no fetch found in', f); sys.exit(1)
f0=min(fetch)
keys=sys.argv[2].split(',')
bad=[(n,l.strip()[:60]) for n,l in prose
     if n > f0+50 and any(k in l for k in keys)
     and not any(CUE in x for m,x in prose if n-20 <= m <= n)]
print('uncued far consumers:', len(bad))
[print(b) for b in bad[:10]]
sys.exit(1 if bad else 0)" <file> <comma,separated,fields>
```

## Deviations from Plan

**1. [Rule 1 - Bug in plan] Control 2 example mutation was inert**
- **Found during:** Task 3, control 2
- **Issue:** Changing the fallback `workflowBool(wf.node_repair, true)` to `false` changes nothing observable, because `loadConfig` merges `CONFIG_DEFAULTS`, so `wf.node_repair` is already `true` when the key is absent. The matrix correctly saw no divergence.
- **Fix:** Used a mutation that changes the emitted value (`node_repair: !workflowBool(wf.node_repair, true)`), which the matrix flagged on four fixtures. Reverted and rebuilt.
- **Cost if wrong:** none for shipped code; only the proof method changed.
- **Files modified:** none retained.

**2. [Rule 1 - Plan expectation] Missing-key jq output is the string `null`, not empty**
- **Found during:** Task 3, control 7
- **Issue:** `jq -r .typo` on valid JSON prints `null`, so `${VAR:-true}` does not fall back. The control still fails the gate (on all-false and eight other fixtures), but the plan's "returns nothing" description is not accurate.
- **Fix:** none needed in this plan. Adoption plans should keep their key names exact, since a typo yields `null` rather than the default.
- **Cost if wrong:** a typo'd key in an adopted workflow would read `null`; the matrix catches that only for keys it covers.

## Assumption Drift (advisory)

Assumption drift: "jq returns nothing for a mistyped key" -> it returns `null` (found during control 7). Cost if wrong: an adoption plan that relies on the `${VAR:-default}` guard to absorb a wrong key name would not be protected; group-level extraction tests still catch it for covered keys.

## Known Stubs

None.

## Threat Flags

None. No new endpoints, auth paths or file-access surface.

## Notes for later plans

- `sdk/src/query/check-auto-mode.ts` has the same workstream blindness; left untouched by design.
- `dist/bm` not rebuilt; the final plan owns that.
- The test is not wired into CI yet, by design, because its adoption groups are red until the adoption plans land.

## Self-Check: PASSED

Files present: tests/config-gates-adoption.test.cjs, sdk/src/query/config-gates.ts, sdk/src/query/config-gates.test.ts. Commits f5b5aa5 and 534edf1 present in git log. Pinned dash gate reports 0 bad added lines for all three touched source files. The six pinned tests (code-fixer-worktree-gate, housekeeping-prompt-reduction, coverage-gate-autoheal, auto-advance-context-aware, gap-auto-routing, execute-phase-resume-gaps) exit 0.

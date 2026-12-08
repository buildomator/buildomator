# Quick 261208-ra6: Complete the SDK bundled fallback (vendor agents)

Vendored the three init-runner agent definitions into `sdk/prompts/agents/` as byte copies, extended the completeness gate to cover them, and fixed the inverted `readGSDFile` doc comment.

## Commits
- 2a46947 fix(sdk): vendor the three init-runner agent definitions into sdk/prompts/agents
- fd1fc16 fix(sdk): gate the bundled agent fallback and correct the readGSDFile comment (test, init-runner.ts, sdk/dist, CHANGELOG)
- dist/bm regeneration commit: "chore: regenerate dist/bm for the SDK bundled agent fallback"

## Verified (all actually run)
- `cmp` agents/X vs sdk/prompts/agents/X: identical for bm-project-researcher, bm-research-synthesizer, bm-roadmapper.
- Gate: 27/27 PASS.
- Bite tests, each restored afterwards:
  - (a) vendored file moved aside: FAIL "MISSING sdk/prompts/agents/bm-roadmapper.md ... (Agent definition not found: ...)", 24/25.
  - (b) one byte appended: FAIL "PARITY ... differs ... both are plugin-owned and must stay identical. Copy from agents/...", 26/27.
  - (c) readAgentFile renamed in the runner source: FAIL "non-vacuous (>= 3 call sites, found 0)", 17/18.
  - Restored: 27/27 PASS.
- `npm --prefix sdk run test -- src/init-runner.test.ts`: 30/30 passed.
- `node bin/build-bm.cjs --check` on a clean tree: PASS.
- Final `git status --short`: clean.
- Commit messages: no dashes, no "canonical", no Co-Authored-By.

## Deviations / spec notes
- readAgentFile's comment was already correct (installed first, bundled second), so only readGSDFile's comment was changed. No spec error otherwise.
- Dash scan of the full diff: the only em-dashes present are inside the three byte-copied agent files (and their dist/bm copies), which already contain them in `agents/`. The spec requires byte parity, so they were left as is. Everything authored in this task (test, comment, CHANGELOG, commit messages) is dash-free. The dashes in `agents/*.md` are a pre-existing condition worth a separate cleanup, which would need to be applied to both trees together to keep parity.
- Task 4 test run used the repo's absolute node path and `timeout`, as instructed.

## Self-Check: PASSED

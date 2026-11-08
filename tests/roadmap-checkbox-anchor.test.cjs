#!/usr/bin/env node
'use strict';

// Regression guard for ROADMAP checkbox-to-phase projection anchoring:
//   #5063 roadmap analyze must bind roadmap_complete for phase N only to a
//         checkbox line that itself names Phase N at line start, not an earlier
//         [x] line that merely mentions Phase N mid-line.
//   #5064 init progress and init manager project checkbox states from line-start
//         rows, keep the first match per phase, and (progress only) tolerate an
//         optional leading [tag] before the word Phase.
//
// Zero-dep harness spawning bin/gsd-tools.cjs.

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const GSD_TOOLS = path.join(__dirname, '..', 'bin', 'gsd-tools.cjs');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

// Current-milestone checklist where phase 1's [x] row mentions Phase 2 mid-line,
// phase 3 is a [legacy] bracket-tagged row, a duplicate [ ] Phase 2 row appears
// later, and a Note: line mentions "- [x] Phase 2" mid-line (must not bind).
const ROADMAP = `# Roadmap

## Current Milestone: v1.0 Anchor

- [x] **Phase 1: Auth** (see Phase 2 for follow-ups)
- [ ] **Phase 2: Billing**
- [x] [legacy] Phase 3: Imports
- [ ] Phase 2: duplicate later row
Note: the old row read - [x] Phase 2: Billing before the rename

### Phase 1: Auth
**Goal:** a
### Phase 2: Billing
**Goal:** b
### Phase 3: Imports
**Goal:** c
`;

const STATE = `---
gsd_state_version: 1.0
milestone: v1.0 Anchor
status: executing
---

# Project State

## Current Position

Phase: 1
`;

function buildProject() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ofz-cbanchor-'));
  const planning = path.join(dir, '.planning');
  fs.mkdirSync(path.join(planning, 'phases'), { recursive: true });
  fs.writeFileSync(path.join(planning, 'ROADMAP.md'), ROADMAP, 'utf-8');
  fs.writeFileSync(path.join(planning, 'STATE.md'), STATE, 'utf-8');
  return dir;
}

function tool(dir, args) {
  const out = execFileSync(process.execPath, [GSD_TOOLS, ...args], { cwd: dir, encoding: 'utf-8' });
  return JSON.parse(out);
}

function withProject(fn) {
  const dir = buildProject();
  try { fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

function phase(data, n) {
  const arr = data.phases || [];
  return arr.find((p) => String(p.number).replace(/^0+(?=\d)/, '') === String(n));
}

// ─── #5063: roadmap analyze ─────────────────────────────────────────────────

check('#5063 phase 1 roadmap_complete is true (its own [x] row)', () => {
  withProject((dir) => {
    assert.strictEqual(phase(tool(dir, ['roadmap', 'analyze']), 1).roadmap_complete, true);
  });
});

check('#5063 phase 2 roadmap_complete is false (the phase 1 [x] row mentioning Phase 2 does not bind)', () => {
  withProject((dir) => {
    assert.strictEqual(phase(tool(dir, ['roadmap', 'analyze']), 2).roadmap_complete, false);
  });
});

// ─── #5064: init progress + init manager ───────────────────────────────────

function progressStatus(dir, n) {
  const d = tool(dir, ['init', 'progress']);
  return (phase(d, n) || {}).status;
}
function managerComplete(dir, n) {
  const d = tool(dir, ['init', 'manager']);
  return (phase(d, n) || {}).roadmap_complete;
}

check('#5064 init progress keeps phase 2 not complete (first-match [ ] wins over a mid-line mention)', () => {
  withProject((dir) => {
    assert.strictEqual(progressStatus(dir, 2), 'not_started');
  });
});

check('#5064 init progress reports phase 3 complete via the [legacy] bracket-tagged row', () => {
  withProject((dir) => {
    assert.strictEqual(progressStatus(dir, 3), 'complete');
  });
});

check('#5064 init manager keeps phase 2 roadmap_complete false', () => {
  withProject((dir) => {
    assert.strictEqual(managerComplete(dir, 2), false);
  });
});

check('#5064 init manager does NOT treat the bracket-tagged row as a checkbox for phase 3', () => {
  withProject((dir) => {
    assert.strictEqual(managerComplete(dir, 3), false);
  });
});

// A checkbox indented two spaces still binds (leading whitespace allowed).
const ROADMAP_INDENTED = `# Roadmap

## Current Milestone: v1.0 Indented

  - [x] **Phase 5: Indented complete**

### Phase 5: Indented complete
**Goal:** g
`;

check('#5064 init progress matches a checkbox indented two spaces', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ofz-cbindent-'));
  try {
    fs.mkdirSync(path.join(dir, '.planning', 'phases'), { recursive: true });
    fs.writeFileSync(path.join(dir, '.planning', 'ROADMAP.md'), ROADMAP_INDENTED, 'utf-8');
    fs.writeFileSync(path.join(dir, '.planning', 'STATE.md'), STATE, 'utf-8');
    assert.strictEqual(progressStatus(dir, 5), 'complete');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

// ─── Writer anchoring: #5542 plan-id boundary, #5545 checklist stamp, #5543 shipped blocks ───

const core = require('../bin/lib/core.cjs');
const planScan = require('../bin/lib/plan-scan.cjs');

const tickRow = (planId, line, opts) => line.replace(core.planRowPattern(planId, opts), '$1x$2');

for (const [line, ticked] of [
  ['- [ ] 47-1-PLAN.md', true],
  ['- [ ] 47-1.md', true],
  ['- [ ] 47-1', true],
  ['- [ ] 47-1 - desc', true],
  ['- [ ] 47-1: desc', true],
  ['- [ ] 47-1. Setup', true],
  ['- [ ] **47-1**', true],
  ['- [ ] 47-10-PLAN.md', false],
  ['- [ ] 47-1a-PLAN.md', false],
  ['- [ ] 47-1.1-PLAN.md', false],
  ['- [ ] 47-1-2-PLAN.md', false],
]) {
  check(`#5542 planRowPattern ${ticked ? 'ticks' : 'skips'} ${JSON.stringify(line)} for 47-1`, () => {
    assert.strictEqual(tickRow('47-1', line) !== line, ticked);
  });
}

check('#5542 a dotted sub-id row does not satisfy the parent id presence check', () => {
  assert.strictEqual(core.planRowPattern('01-01', { anyState: true }).test('- [ ] 01-01.1-PLAN.md'), false);
  assert.strictEqual(core.planRowPattern('01-01', { anyState: true }).test('- [x] 01-01-PLAN.md'), true);
});

check('#5542 summaryPairsWithAnyPlan pairs by the counting rule, not by prefix', () => {
  assert.strictEqual(planScan.summaryPairsWithAnyPlan(['47-1-PLAN.md'], '47-1-SUMMARY.md'), true);
  assert.strictEqual(planScan.summaryPairsWithAnyPlan(['47-10-PLAN.md'], '47-1-SUMMARY.md'), false);
  assert.strictEqual(planScan.summaryPairsWithAnyPlan([], '47-1-SUMMARY.md'), false);
});

function writeProject(dir, roadmap, stateMilestone) {
  const planning = path.join(dir, '.planning');
  fs.writeFileSync(path.join(planning, 'ROADMAP.md'), roadmap, 'utf-8');
  fs.writeFileSync(path.join(planning, 'STATE.md'),
    stateMilestone ? `---\nmilestone: ${stateMilestone}\n---\n\n# State\n` : '# State\n', 'utf-8');
}

function addPlan(dir, phaseDirName, id) {
  const pd = path.join(dir, '.planning', 'phases', phaseDirName);
  fs.mkdirSync(pd, { recursive: true });
  fs.writeFileSync(path.join(pd, `${id}-PLAN.md`), `---\nphase: x\nplan: ${id}\nwave: 1\n---\n# Plan\n`);
  fs.writeFileSync(path.join(pd, `${id}-SUMMARY.md`), `---\nphase: x\nplan: ${id}\n---\n# Summary\n`);
}

function roadmapOf(dir) {
  return fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
}

function runUpdate(dir, phase) {
  return execFileSync(process.execPath, [GSD_TOOLS, 'roadmap', 'update-plan-progress', String(phase)], { cwd: dir, encoding: 'utf-8' });
}

check('#5542 update-plan-progress: a 47-1 summary leaves the 47-10 row unticked in the writer', () => {
  withProject((dir) => {
    addPlan(dir, '47-foo', '47-1');
    const pd = path.join(dir, '.planning', 'phases', '47-foo');
    fs.writeFileSync(path.join(pd, '47-10-PLAN.md'), '---\nphase: x\nplan: 47-10\nwave: 1\n---\n# Plan\n');
    writeProject(dir, '# Roadmap\n\n## v1.0\n\n- [ ] **Phase 47: Foo**\n\n### Phase 47: Foo\n**Plans:** 0/2\nPlans:\n- [ ] 47-10-PLAN.md\n- [ ] 47-1-PLAN.md\n', 'v1.0');
    runUpdate(dir, 47);
    const out = roadmapOf(dir);
    assert.match(out, /- \[ \] 47-10-PLAN\.md/);
    assert.match(out, /- \[x\] 47-1-PLAN\.md/);
  });
});

function checklistOutcome(lines, phase) {
  let result;
  withProject((dir) => {
    addPlan(dir, '02-new', '02-01');
    writeProject(dir, `# Roadmap\n\n## v2.0\n\n${lines.join('\n')}\n`, 'v2.0');
    runUpdate(dir, phase || 2);
    result = roadmapOf(dir).split('\n').filter((l) => /^\s*- \[/.test(l));
  });
  return result;
}

check('#5545 a bullet that only mentions the phase is left untouched', () => {
  const [mention, own] = checklistOutcome(['- [ ] v1.0 - Phase 1 through Phase 2', '- [ ] **Phase 2: New**']);
  assert.strictEqual(mention, '- [ ] v1.0 - Phase 1 through Phase 2');
  assert.match(own, /^- \[x\] \*\*Phase 2: New\*\* \(completed \d{4}-\d{2}-\d{2}\)$/);
});

check('#5545 a label that ends the line keeps its annotation on that line', () => {
  const [own, other] = checklistOutcome(['- [ ] Phase 2', '- [ ] Other work']);
  assert.match(own, /^- \[x\] Phase 2 \(completed \d{4}-\d{2}-\d{2}\)$/);
  assert.strictEqual(other, '- [ ] Other work');
});

check('#5545 a decimal sub-phase bullet is not matched for the parent phase', () => {
  const [sub] = checklistOutcome(['- [ ] Phase 2.1: Sub']);
  assert.strictEqual(sub, '- [ ] Phase 2.1: Sub');
});

for (const bullet of ['- [ ] **Phase 2: New**', '- [ ] Phase 2: New', '- [ ] Phase 02: New', '  - [ ] **Phase 2: New**']) {
  check(`#5545 existing bullet form still ticks: ${JSON.stringify(bullet)}`, () => {
    const [own] = checklistOutcome([bullet]);
    assert.match(own, /^\s*- \[x\] .*\(completed \d{4}-\d{2}-\d{2}\)$/);
  });
}

check('#5543 phase complete with no resolvable milestone leaves a shipped details block untouched', () => {
  withProject((dir) => {
    addPlan(dir, '02-new', '02-01');
    const shipped = '<details>\n<summary>v1.0 (shipped)</summary>\n\n- [ ] **Phase 2: Old**\n\n</details>\n';
    writeProject(dir, `# Roadmap\n\n${shipped}\n## Active\n\n- [ ] **Phase 2: New**\n`, null);
    execFileSync(process.execPath, [GSD_TOOLS, 'phase', 'complete', '2'], { cwd: dir, encoding: 'utf-8' });
    const out = roadmapOf(dir);
    assert.ok(out.includes(shipped), 'shipped block must be byte-identical');
    assert.match(out, /- \[x\] \*\*Phase 2: New\*\* \(completed/);
  });
});

check('#5543 editOutsideShippedBlocks returns the original when a placeholder is lost', () => {
  const doc = 'a<details>b</details>c';
  assert.strictEqual(core.editOutsideShippedBlocks(doc, () => 'gone'), doc);
  assert.strictEqual(core.editOutsideShippedBlocks(doc, (x) => `[${x}]`), `[${doc}]`);
});

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}
console.log('\nAll roadmap-checkbox-anchor tests passed');

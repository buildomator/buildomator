#!/usr/bin/env node
'use strict';

// Regression guard for the ROADMAP progress-table row writer.
//
// roadmap.update-plan-progress ticks the phase's plan checkboxes and rewrites
// its progress-table row in one call. The checkbox half has had a shared
// grammar helper and tests since #5542/#5545; the row half was an inline
// positional regex that addressed columns by index and reported updated:true
// whether or not it matched. Four realistic row shapes left the row untouched
// while the box ticked and the command reported success.
//
// Zero-dep harness spawning bin/bm-tools.cjs against a scratch project.

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const BM_TOOLS = path.join(__dirname, '..', 'bin', 'bm-tools.cjs');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

// Eleven plans for phase 5, one of them with a complete summary, so a correct
// writer must produce "1/11" and "In Progress" (not "Complete", not "Planned").
function seedProject(roadmap) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bm-progress-row-'));
  const phaseDir = path.join(dir, '.planning', 'phases', '05-ground-terraces');
  fs.mkdirSync(phaseDir, { recursive: true });
  for (let i = 1; i <= 11; i++) {
    const id = String(i).padStart(2, '0');
    fs.writeFileSync(path.join(phaseDir, `05-${id}-PLAN.md`), `---\nstatus: planned\n---\n# Plan 05-${id}\n`);
  }
  fs.writeFileSync(path.join(phaseDir, '05-01-SUMMARY.md'), '---\nstatus: complete\n---\n# Summary 05-01\n');
  fs.writeFileSync(path.join(dir, '.planning', 'ROADMAP.md'), roadmap);
  return dir;
}

function runWriter(dir, phase = '5') {
  const out = execFileSync(process.execPath, [BM_TOOLS, 'roadmap', 'update-plan-progress', phase], {
    cwd: dir, encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'],
  });
  return JSON.parse(out);
}

function roadmapWith(headerRow, separator, phaseRow) {
  return `# Roadmap

## Milestone v1.0

### Phase 5: Ground, Terraces and Extended Proofs

**Goal:** terraces
**Plans:** TBD

Plans:
- [ ] 05-01: first
- [ ] 05-02: second

## Progress

${headerRow}
${separator}
${phaseRow}
`;
}

const STD_HEADER = '| Phase | Plans Complete | Status | Completed |';
const STD_SEP = '|-------|----------------|--------|-----------|';

// Each entry is a row shape that appears in real roadmaps. Every one of them
// must end up carrying 1/11 and In Progress.
const SHAPES = [
  ['template shape', STD_HEADER, STD_SEP, '| 5. Ground, Terraces and Extended Proofs | 0/TBD | Not started | - |'],
  ['Phase prefix in the first cell', STD_HEADER, STD_SEP, '| Phase 5 | 0/TBD | Not started | - |'],
  ['bold-wrapped first cell', STD_HEADER, STD_SEP, '| **5. Ground** | 0/TBD | Not started | - |'],
  ['bare number, no trailing dot', STD_HEADER, STD_SEP, '| 5 | 0/TBD | Not started | - |'],
  ['three columns, no Completed', '| Phase | Plans Complete | Status |', '|---|---|---|', '| 5. Ground | 0/TBD | Not started |'],
  ['six columns with Milestone and Requirements',
    '| Phase | Milestone | Requirements | Plans Complete | Status | Completed |',
    '|---|---|---|---|---|---|',
    '| 5. Ground | v1.0 | REQ-1 | 0/TBD | Not started | - |'],
  ['columns in an unusual order', '| Status | Phase | Completed | Plans Complete |', '|---|---|---|---|',
    '| Not started | 5. Ground | - | 0/TBD |'],
];

for (const [label, header, sep, row] of SHAPES) {
  check(`row shape updates: ${label}`, () => {
    const dir = seedProject(roadmapWith(header, sep, row));
    const res = runWriter(dir);
    const after = fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
    const rowLine = after.split('\n').find((l) => l.startsWith('|') && (l.includes('0/TBD') || l.includes('1/11')));
    assert.strictEqual(res.updated, true, 'reports updated');
    assert.strictEqual(res.row_updated, true, `row_updated for ${label}, got ${JSON.stringify(res)}`);
    assert.ok(rowLine.includes('1/11'), `row carries 1/11, got: ${rowLine}`);
    assert.ok(/In Progress/i.test(rowLine), `row carries In Progress, got: ${rowLine}`);
    assert.ok(/- \[x\] 05-01/.test(after), 'plan checkbox still ticked');
  });
}

check('a missing progress row reports row_updated false with a reason, and still ticks the box', () => {
  const dir = seedProject(`# Roadmap

### Phase 5: Ground

**Plans:** TBD

Plans:
- [ ] 05-01: first

## Progress

${STD_HEADER}
${STD_SEP}
| 7. Something else | 0/2 | Not started | - |
`);
  const res = runWriter(dir);
  const after = fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
  assert.strictEqual(res.row_updated, false, 'row_updated is false');
  assert.ok(String(res.reason || '').length > 0, 'carries a reason');
  assert.ok(/- \[x\] 05-01/.test(after), 'the checkbox half still ran');
  assert.ok(after.includes('| 7. Something else | 0/2 | Not started | - |'), 'another phase row untouched');
});

check('a decimal sub-phase row is not mistaken for its parent', () => {
  const dir = seedProject(roadmapWith(STD_HEADER, STD_SEP,
    '| 5.1 Sub-phase | 0/TBD | Not started | - |'));
  const res = runWriter(dir);
  const after = fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
  assert.strictEqual(res.row_updated, false, 'phase 5 must not claim the 5.1 row');
  assert.ok(after.includes('| 5.1 Sub-phase | 0/TBD | Not started | - |'), 'the 5.1 row is byte-identical');
});

check('a longer phase number sharing the prefix is not matched', () => {
  const dir = seedProject(roadmapWith(STD_HEADER, STD_SEP,
    '| 50. Later phase | 0/TBD | Not started | - |'));
  const res = runWriter(dir);
  const after = fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
  assert.strictEqual(res.row_updated, false, 'phase 5 must not claim the phase 50 row');
  assert.ok(after.includes('| 50. Later phase | 0/TBD | Not started | - |'), 'the phase 50 row is byte-identical');
});

check('a complete phase writes Complete and a date', () => {
  const dir = seedProject(roadmapWith(STD_HEADER, STD_SEP, '| 5. Ground | 0/TBD | Not started | - |'));
  const phaseDir = path.join(dir, '.planning', 'phases', '05-ground-terraces');
  for (let i = 2; i <= 11; i++) {
    const id = String(i).padStart(2, '0');
    fs.writeFileSync(path.join(phaseDir, `05-${id}-SUMMARY.md`), '---\nstatus: complete\n---\n# done\n');
  }
  const res = runWriter(dir);
  const after = fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
  const rowLine = after.split('\n').find((l) => l.startsWith('|') && l.includes('11/11'));
  assert.strictEqual(res.complete, true);
  assert.ok(/Complete/.test(rowLine), `row carries Complete, got: ${rowLine}`);
  assert.ok(/\d{4}-\d{2}-\d{2}/.test(rowLine), `row carries a date, got: ${rowLine}`);
});

// Round-trip gate: the shipped template is the shape the roadmapper is told to
// emit, so the writer must be able to mutate the template's own sample. If the
// template drifts from the writer's grammar, this fails at the source.
check('round trip: the writer mutates the shipped roadmap template sample', () => {
  const template = fs.readFileSync(path.join(__dirname, '..', 'templates', 'roadmap.md'), 'utf-8');
  const rows = template.split('\n').filter((l) => /^\|\s*\d+\.\s/.test(l));
  assert.ok(rows.length >= 3, `template still carries sample progress rows, found ${rows.length}`);

  const headerIdx = template.split('\n').findIndex((l) => /^\|\s*Phase\s*\|/i.test(l));
  assert.ok(headerIdx !== -1, 'template still carries a progress table header');
  const lines = template.split('\n');
  const sample = roadmapWith(lines[headerIdx], lines[headerIdx + 1],
    rows[0].replace(/^\|\s*\d+\./, '| 5.').replace(/0\/\d+/, '0/TBD'));

  const dir = seedProject(sample);
  const res = runWriter(dir);
  assert.strictEqual(res.row_updated, true,
    'the writer must be able to update a row in the template it ships, got ' + JSON.stringify(res));
});

// Both progress-table shapes the template ships must be writable: the 4 column
// one used before a milestone ships, and the 5 column milestone-grouped one
// used after. Each is located by header text, not by a sample row's position.
check('round trip: every progress table in the shipped template is writable', () => {
  const template = fs.readFileSync(path.join(__dirname, '..', 'templates', 'roadmap.md'), 'utf-8');
  const lines = template.split('\n');
  const headers = [];
  lines.forEach((line, i) => {
    if (/^\|\s*Phase\s*\|/i.test(line)) headers.push(i);
  });
  assert.ok(headers.length >= 2,
    `template ships both progress table shapes, found ${headers.length}`);

  for (const h of headers) {
    const sampleRow = lines.slice(h + 2).find((l) => /^\|\s*\d+\.\s/.test(l));
    assert.ok(sampleRow, `header at template line ${h + 1} is followed by a sample row`);
    const row = sampleRow.replace(/^\|(\s*)\d+\./, '|$1 5.').replace(/\d+\/\d+/, '0/TBD');
    const dir = seedProject(roadmapWith(lines[h], lines[h + 1], row));
    const res = runWriter(dir);
    assert.strictEqual(res.row_updated, true,
      `writer must handle the template table at line ${h + 1}, got ${JSON.stringify(res)}`);
    const after = fs.readFileSync(path.join(dir, '.planning', 'ROADMAP.md'), 'utf-8');
    const written = after.split('\n').find((l) => l.startsWith('|') && l.includes('1/11'));
    assert.ok(written, `row rewritten for the table at line ${h + 1}`);
  }
});

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}
console.log('\nAll roadmap-progress-row tests passed');

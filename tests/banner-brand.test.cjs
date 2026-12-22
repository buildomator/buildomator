#!/usr/bin/env node
'use strict';
// Guard: the user-facing stage banner must say BUILDOMATOR, never GSD.
//
// bin/build-bm.cjs rewrites command namespaces (/gsd: to /bm:) and never the
// brand token, so a GSD-prefixed banner in the authored source ships
// byte-identically into the /bm: plugin. The fix lives in the source, and this
// test keeps it there. Do not widen or weaken the detector to silence a real
// violation: fix the offending line instead.
//
// BANNER_SCAN_BASE points the scan at another tree, used to prove the guard
// goes red on old text. CI never sets it, and setting it in CI would be cheating.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ARROW = String.fromCharCode(0x25BA);
const BAD_ARROW = 'GSD ' + ARROW;
const BAD_ASCII = 'GSD ' + '>';
const GOOD_ARROW = 'BUILDOMATOR ' + ARROW;
const GOOD_ASCII = 'BUILDOMATOR ' + '>';

const BASE = process.env.BANNER_SCAN_BASE || path.join(__dirname, '..');
const ROOTS = ['workflows', 'skills', 'references', 'agents', 'templates', 'sdk/src'];
// dist/ and CHANGELOG.md are generated or historical and are never scanned.
const SKIP_DIRS = new Set(['dist', 'node_modules', '.git']);

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

function countHits(text) {
  return text.split(BAD_ARROW).length - 1 + (text.split(BAD_ASCII).length - 1);
}
function countGood(text) {
  return text.split(GOOD_ARROW).length - 1 + (text.split(GOOD_ASCII).length - 1);
}

function walk(dir, out) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
  for (const e of entries) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) { if (!SKIP_DIRS.has(e.name)) walk(p, out); }
    else if (e.isFile() && e.name !== 'CHANGELOG.md') out.push(p);
  }
}

check('positive control: detector flags both separator forms', () => {
  assert.strictEqual(countHits('x ' + BAD_ARROW + ' PHASE 1'), 1);
  assert.strictEqual(countHits(BAD_ASCII + ' PLANNING'), 1);
});

check('narrowness control: allow-listed GSD tokens are not flagged', () => {
  const ok = 'GSD_WS class GSD GSD-internal <!-- GSD:project-start --> ' + GOOD_ARROW + ' ' + GOOD_ASCII;
  assert.strictEqual(countHits(ok), 0);
});

const files = [];
for (const r of ROOTS) walk(path.join(BASE, r), files);
const hits = [];
let good = 0;
let textFiles = 0;
for (const f of files) {
  let t;
  try { t = fs.readFileSync(f, 'utf8'); } catch { continue; }
  if (t.includes('\u0000')) continue;
  textFiles++;
  good += countGood(t);
  if (countHits(t)) {
    t.split('\n').forEach((line, i) => {
      if (countHits(line)) hits.push(`${path.relative(BASE, f)}:${i + 1}`);
    });
  }
}

check('file floor: the walk visited more than 300 text files', () => {
  assert.ok(textFiles > 300, `only ${textFiles} text files visited`);
});

check('brand floor: at least 100 BUILDOMATOR banner tokens present', () => {
  assert.ok(good >= 100, `only ${good} BUILDOMATOR banner tokens found`);
});

check('no GSD-prefixed banner token in the prompt tree', () => {
  assert.strictEqual(hits.length, 0, `${hits.length} hit(s):\n    ${hits.join('\n    ')}`);
});

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nall checks passed');

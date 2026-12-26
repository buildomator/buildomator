#!/usr/bin/env node
'use strict';
// Guard: the user-facing stage banner must say BM, never GSD.
//
// bin/build-bm.cjs rewrites command namespaces (/gsd: to /bm:) and never the
// brand token, so a GSD-prefixed banner in the authored source ships
// byte-identically into the /bm: plugin. The fix lives in the source, and this
// test keeps it there. Do not widen or weaken the detector to silence a real
// violation: fix the offending line instead.
//
// BANNER_SCAN_BASE points the scan at another tree, used to prove the guard
// goes red on old text. CI never sets it, and setting it in CI would be cheating.
//
// Two forms are detected, because the brand leaks in two shapes:
//   1. the stage banner, "GSD" + U+25BA, in the prompt tree (workflows, skills,
//      references, agents, templates, sdk/src)
//   2. the message prefix, "GSD: ", in the code that writes to the terminal
//      (bin, hooks, sdk/src)
// Form 2 was added after v5.3.0 shipped a 44-string rebrand that missed five
// workspace.json diagnostics: nothing scanned bin/ and nothing looked for the
// prefix shape. Two prefix strings are deliberate and allow-listed below.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ARROW = String.fromCharCode(0x25BA);
const BAD_ARROW = 'GSD ' + ARROW;
const BAD_ASCII = 'GSD ' + '>';
const GOOD_ARROW = 'BM ' + ARROW;
const GOOD_ASCII = 'BM ' + '>';

// Built from parts for the same reason the banner tokens are: so a careless
// grep over this file does not read the detector itself as a violation.
const BAD_PREFIX = 'GSD' + ': ';

// The only two GSD-prefixed messages that are meant to stay. Both sit inside
// an `if (hookIdentity === 'gsd')` guard in bin/bm-tools.cjs, so both are
// addressing a /gsd: user in the brand that user still has installed. Each
// entry must match exactly one line, which keeps a stale entry from rotting
// here unnoticed.
const ALLOWED_PREFIX = [
  { snippet: 'the /gsd: command prefix is now Buildomator', why: 'migration notice to a /gsd: user' },
  { snippet: 'enabled the Buildomator (bm) plugin', why: 'one-time auto-enable notice to a /gsd: user' },
];

const BASE = process.env.BANNER_SCAN_BASE || path.join(__dirname, '..');
const ROOTS = ['workflows', 'skills', 'references', 'agents', 'templates', 'sdk/src'];
// Where terminal messages are written. sdk/src is in both lists on purpose.
const CODE_ROOTS = ['bin', 'hooks', 'sdk/src'];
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

// Returns the 1-indexed lines carrying the prefix form, split into the ones an
// allow-list entry claims and the ones nothing claims.
function scanPrefix(text) {
  const taken = [];
  const loose = [];
  text.split('\n').forEach((line, i) => {
    if (!line.includes(BAD_PREFIX)) return;
    const owner = ALLOWED_PREFIX.findIndex((a) => line.includes(a.snippet));
    if (owner >= 0) taken.push(owner);
    else loose.push(i + 1);
  });
  return { taken, loose };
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

check('positive control: prefix detector flags an unlisted GSD message', () => {
  const bad = "process.stderr.write('" + BAD_PREFIX + "something broke');";
  assert.deepStrictEqual(scanPrefix(bad).loose, [1]);
});

check('narrowness control: prefix detector spares the non-message GSD forms', () => {
  const ok = [
    '<!-- GSD:project-start source:PROJECT.md -->',
    'const STALENESS_DAYS = Number(process.env.GSD_STALENESS_DAYS) || 14;',
    "mail -s 'GSD upstream release: v5 available'",
    '// upstream GSD syncs, and new safety hooks',
  ].join('\n');
  const r = scanPrefix(ok);
  assert.deepStrictEqual(r.loose, [], 'spared forms were flagged');
  assert.deepStrictEqual(r.taken, [], 'spared forms matched the allow-list');
});

check('allow-list control: a listed message is claimed, not flagged', () => {
  const line = "'" + BAD_PREFIX + ALLOWED_PREFIX[0].snippet + " (/bm:).'";
  const r = scanPrefix(line);
  assert.deepStrictEqual(r.loose, [], 'listed message was flagged');
  assert.deepStrictEqual(r.taken, [0], 'listed message was not claimed');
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

const codeFiles = [];
for (const r of CODE_ROOTS) walk(path.join(BASE, r), codeFiles);
const prefixHits = [];
const claimed = ALLOWED_PREFIX.map(() => 0);
let codeTextFiles = 0;
for (const f of codeFiles) {
  let t;
  try { t = fs.readFileSync(f, 'utf8'); } catch { continue; }
  if (t.includes('\u0000')) continue;
  codeTextFiles++;
  const r = scanPrefix(t);
  for (const owner of r.taken) claimed[owner]++;
  for (const ln of r.loose) prefixHits.push(`${path.relative(BASE, f)}:${ln}`);
}

check('file floor: the walk visited more than 300 text files', () => {
  assert.ok(textFiles > 300, `only ${textFiles} text files visited`);
});

check('file floor: the code walk visited more than 50 text files', () => {
  assert.ok(codeTextFiles > 50, `only ${codeTextFiles} text files visited`);
});

check('brand floor: at least 100 BM banner tokens present', () => {
  assert.ok(good >= 100, `only ${good} BM banner tokens found`);
});

check('no GSD-prefixed banner token in the prompt tree', () => {
  assert.strictEqual(hits.length, 0, `${hits.length} hit(s):\n    ${hits.join('\n    ')}`);
});

check('allow-list is live: each listed message matches exactly one line', () => {
  ALLOWED_PREFIX.forEach((a, i) => {
    assert.strictEqual(claimed[i], 1, `"${a.snippet}" (${a.why}) matched ${claimed[i]} line(s)`);
  });
});

check('no unlisted GSD-prefixed message in the code tree', () => {
  assert.strictEqual(
    prefixHits.length, 0,
    `${prefixHits.length} hit(s), say BM instead or allow-list with a reason:\n    ` + prefixHits.join('\n    ')
  );
});

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nall checks passed');

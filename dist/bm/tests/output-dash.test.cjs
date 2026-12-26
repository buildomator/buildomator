#!/usr/bin/env node
'use strict';
// Guard: no em-dash or en-dash in the text bin/ and hooks/ print to the terminal.
//
// The project rule is that output uses periods, commas, colons, parentheses or
// a reword instead. 75 occurrences had accumulated across 34 files before this
// gate existed, including every `Status: PASS` line the maintenance checks
// print, because nothing was watching. Reword the offending line. Do not swap
// the character for a hyphen and call it done, and do not widen the allow-list
// to silence a real violation.
//
// SCOPE, deliberately narrow: a line whose first non-space characters are a
// comment marker is NOT scanned. Pure comments are out of scope for this gate
// (there are 413 of them in these two trees), so commenting a line out is not
// a way to pass. A trailing comment on a line of code IS scanned, because the
// detector cannot tell a trailing comment from a string without a tokenizer,
// and a tokenizer is the kind of thing that silently desyncs and passes
// everything. Reword the trailing comment too; it costs nothing.
//
// OUTPUT_DASH_SCAN_BASE points the scan at another tree, used to prove the
// guard goes red. CI never sets it, and setting it in CI would be cheating.
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

// Built from char codes so a repo-wide scan for these characters does not read
// this file's own detector as a violation.
const EM = String.fromCharCode(8212);
const EN = String.fromCharCode(8211);

const BASE = process.env.OUTPUT_DASH_SCAN_BASE || path.join(__dirname, '..');
const ROOTS = ['bin', 'hooks'];
const SKIP_DIRS = new Set(['dist', 'node_modules', '.git']);
const COMMENT_LEAD = ['//', '/*', '*', '#'];

// The only dashes allowed to survive in these trees, each for a reason that is
// not style. Every entry must match exactly one line: a stale entry fails here
// rather than sitting around quietly widening the hole.
//
// Group 1, parsers. These read STATE.md and ROADMAP.md text written by older
// plugin versions. Dropping the em-dash from the pattern stops them reading
// existing user projects.
//
// Group 2, writers of .planning/ file content. Changing these is a separate
// task: state.cjs writes a decision entry as `summary <dash> rationale` and
// reconcile.cjs parses exactly that separator, so the writer and the parser
// have to move together, and picking the replacement separator is a design
// call. Printed terminal output had no such coupling, which is why it went
// first.
const ALLOWED = [
  // group 1: parsers
  { snippet: 'const dashMatch = str.match(', why: 'parses a dash-separated phase heading written by older versions' },
  { snippet: "const sepIdx = text.indexOf(", why: 'parses the decision separator written by state.cjs' },
  { snippet: 'const idMatch = line.match(', why: 'parses a dash-separated plan row written by older versions' },
  // group 2: .planning/ file content, deferred with its parser
  { snippet: 'name: "${name || phaseInfo?.phase_name', why: 'plan file heading, deferred', times: 3 },
  { snippet: '`Phase: ${phasePrefix} (${phaseSlug})', why: 'imported STATE.md content, deferred' },
  { snippet: 'lines.push(`- [${check}] **Phase ${prefix}', why: 'imported ROADMAP.md row, deferred' },
  { snippet: '`Last activity: ${today}', why: 'STATE.md activity line, deferred', times: 3 },
  { snippet: '`Plan: ', why: 'STATE.md empty-plan placeholder, deferred', times: 2 },
  { snippet: "'Phase complete", why: 'STATE.md status value, deferred', times: 2 },
  { snippet: 'const entry = `- [Phase ${phase', why: 'STATE.md decision entry, paired with the reconcile parser', times: 1 },
  { snippet: 'const newPhase = `Phase: ${phaseNumber}', why: 'STATE.md phase line, deferred' },
  { snippet: "'Last Activity Description'", why: 'STATE.md activity description, deferred' },
  { snippet: 'const newPhase = `Phase: ${currentPhase}', why: 'STATE.md phase line, deferred' },
  { snippet: '`# Phase ${options.phase}', why: 'verification file heading, deferred' },
];

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

function isCommentLed(line) {
  const s = line.trim();
  return COMMENT_LEAD.some((m) => s.startsWith(m));
}

// Returns the dash occurrences on lines that are not comment-led.
function scan(text) {
  const out = [];
  text.split('\n').forEach((line, i) => {
    const n = line.split(EM).length - 1 + (line.split(EN).length - 1);
    if (!n || isCommentLed(line)) return;
    out.push({ line: i + 1, count: n, text: line.trim() });
  });
  return out;
}

function walk(dir, acc) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
  catch { return acc; }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) walk(path.join(dir, e.name), acc);
    } else if (e.isFile()) {
      acc.push(path.join(dir, e.name));
    }
  }
  return acc;
}

const files = [];
for (const r of ROOTS) walk(path.join(BASE, r), files);

const hits = [];
const claimed = ALLOWED.map(() => 0);
let scanned = 0;

for (const file of files) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); }
  catch { continue; }
  if (text.indexOf('\0') !== -1) continue;
  scanned++;
  const rel = path.relative(BASE, file);
  for (const hit of scan(text)) {
    const owner = ALLOWED.findIndex((a) => hit.text.includes(a.snippet));
    if (owner >= 0) { claimed[owner] += hit.count; continue; }
    hits.push(`${rel}:${hit.line}: ${hit.text.slice(0, 120)}`);
  }
}

check('positive control: a dash on a code line is detected', () => {
  const found = scan(`process.stdout.write('Status: PASS ${EM} all clean');`);
  assert.strictEqual(found.length, 1, 'detector missed a planted em-dash');
  const enFound = scan(`console.log('range 1${EN}9');`);
  assert.strictEqual(enFound.length, 1, 'detector missed a planted en-dash');
});

check('narrowness control: comment-led lines and plain hyphens are not detected', () => {
  assert.strictEqual(scan(`  // a comment ${EM} with a dash`).length, 0, 'flagged a comment-led line');
  assert.strictEqual(scan(`   * a jsdoc line ${EM} with a dash`).length, 0, 'flagged a jsdoc line');
  assert.strictEqual(scan(`# a shell comment ${EM} with a dash`).length, 0, 'flagged a shell comment');
  assert.strictEqual(scan("console.log('well-known, best-effort, --write-baseline');").length, 0, 'flagged a plain hyphen');
});

check('file floor: the walk found the bin and hooks trees', () => {
  assert.ok(scanned > 60, `only ${scanned} file(s) scanned, the walk is empty or mis-rooted`);
});

check('allow-list is live: each listed snippet matches the expected line count', () => {
  ALLOWED.forEach((a, i) => {
    const want = a.times || 1;
    assert.strictEqual(claimed[i], want, `"${a.snippet}" (${a.why}) matched ${claimed[i]} line(s), expected ${want}`);
  });
});

check('no em-dash or en-dash in printed output under bin/ or hooks/', () => {
  assert.strictEqual(
    hits.length, 0,
    `${hits.length} hit(s). Reword with a period, comma, colon or parentheses rather than ` +
    `swapping the character, and do not comment the line out: comment-led lines are ` +
    `deliberately out of scope for this gate.\n    ` + hits.join('\n    ')
  );
});

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nall checks passed');

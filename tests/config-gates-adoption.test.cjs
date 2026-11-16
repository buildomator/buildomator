#!/usr/bin/env node
'use strict';

// Adoption proof for the batched config query (`check.config-gates`).
//
// Seven groups:
//   adoption counts      each adopted file fetches the composite the expected
//                        number of times and no longer reads a covered key one
//                        at a time
//   fallback sentence    each adopted file states its own defaults for the case
//                        where the composite call returns nothing
//   carve-outs           files that must keep their per-key read
//   fixture matrix       the composite agrees with the per-key reads it replaces
//                        across ten config fixtures, apart from a short register
//                        of known and intended differences
//   extraction shapes    the three shell extractions the workflows run resolve to
//                        the same value as the per-key read
//   shell-read locality  a shell read of the composite sits in the same fenced
//                        block as the fetch that fills it
//   workstream parity    composite and per-key read agree under a workstream
//   string booleans      check.auto-mode coerces config strings like the composite
//
// Text assertions use JS regex only. BSD grep has no `\|` alternation in basic
// regular expressions, so a grep based gate written that way never matches.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const SDK = path.join(ROOT, 'bin', 'bm-sdk');
let failures = 0;
const ok = m => console.log(`  ok - ${m}`);
const fail = m => { console.error(`  FAIL - ${m}`); failures++; };
const read = rel => fs.readFileSync(path.join(ROOT, rel), 'utf8');
const section = t => console.log(`\n${t}`);

const ADOPTED = {
  // The blocking decision coverage gate in plan-phase runs in a fenced bash
  // block far below the first fetch. A shell variable does not survive between
  // two separate bash invocations, so that block fetches the composite itself
  // instead of reading a variable that would be empty there. Dropping the
  // second fetch would silently re-enable a gate the user turned off.
  'workflows/plan-phase.md': 2,
  'workflows/autonomous.md': 1,
  'workflows/execute-phase.md': 1,
  'workflows/code-review.md': 1,
  'workflows/verify-work.md': 1,
  'workflows/quick.md': 1,
  'agents/bm-executor.md': 1,
};

// Composite fields mapped back to their config paths.
const COVERED_PATHS = new Set([
  'context_window', 'workflow.research', 'workflow.plan_checker',
  'workflow.plan_check', 'workflow.nyquist_validation',
  'workflow.security_enforcement', 'workflow.security_asvs_level',
  'workflow.security_block_on', 'workflow.ui_phase', 'workflow.ui_safety_gate',
  'workflow.ui_review', 'workflow.text_mode', 'workflow.auto_advance',
  'workflow._auto_chain_active', 'workflow.code_review',
  'workflow.code_review_depth', 'workflow.discuss_mode',
  'workflow.use_worktrees', 'workflow.skip_discuss',
  'workflow.max_discuss_passes', 'workflow.node_repair',
  'workflow.research_before_questions', 'workflow.verifier',
  'workflow.subagent_timeout', 'workflow.context_coverage_gate',
]);

const FETCH_RE = /bm-sdk query check\.config-gates/;
const FALLBACK_SENTENCE = 'If `GATES` is empty (the query failed), use:';

// ---------------------------------------------------------------------------
section('adoption counts: one fetch per adopted file, no per-key reads of covered keys');
let pendingAdoption = 0;
for (const [rel, expected] of Object.entries(ADOPTED)) {
  const src = read(rel);
  const n = (src.match(/bm-sdk query check\.config-gates/g) || []).length;
  if (n === expected) ok(`${rel}: ${n} composite fetch(es)`);
  else { pendingAdoption++; fail(`${rel}: expected ${expected} composite fetch(es), found ${n}`); }

  const stray = [];
  src.split('\n').forEach((line, i) => {
    for (const m of line.matchAll(/config-get\s+(\S+)/g)) {
      const key = m[1].replace(/[`'")]+$/, '');
      if (COVERED_PATHS.has(key)) stray.push(`${rel}:${i + 1} ${key}`);
    }
  });
  if (stray.length === 0) ok(`${rel}: no per-key read of a covered key`);
  else fail(`${rel}: ${stray.length} per-key read(s) of covered keys:\n      ${stray.join('\n      ')}`);
}
console.log(`  pending adoption: ${pendingAdoption} of ${Object.keys(ADOPTED).length} adopted files`);

// ---------------------------------------------------------------------------
section('fallback sentence: each adopted file states its own defaults');
let pendingFallback = 0;
for (const rel of Object.keys(ADOPTED)) {
  const n = read(rel).split(FALLBACK_SENTENCE).length - 1;
  if (n >= 1) ok(`${rel}: fallback sentence present`);
  else { pendingFallback++; fail(`${rel}: fallback sentence missing`); }
}
console.log(`  pending fallback sentences: ${pendingFallback} of ${Object.keys(ADOPTED).length}`);

// ---------------------------------------------------------------------------
section('carve-outs: files that keep their per-key read');
{
  // One distinct key, read once in a bash block and restated once in prose.
  // The composite would swap one call for one call and buy nothing, and
  // tests/code-fixer-worktree-gate.test.cjs pins that literal on both the
  // source and the generated copy.
  const rel = 'agents/bm-code-fixer.md';
  const src = read(rel);
  const reads = src.split('config-get workflow.use_worktrees').length - 1;
  const comp = (src.match(/check\.config-gates/g) || []).length;
  if (reads === 2) ok(`${rel}: two use_worktrees reads kept`);
  else fail(`${rel}: expected 2 occurrences of config-get workflow.use_worktrees, found ${reads} (one call for one call saves nothing)`);
  if (comp === 0) ok(`${rel}: no composite fetch`);
  else fail(`${rel}: composite fetch present (one call for one call saves nothing)`);
}
{
  // One live read, only on the verification-failure path. Hoisting it to the
  // top would add a spawn to every successful run.
  const rel = 'workflows/execute-plan.md';
  const src = read(rel);
  if (/config-get workflow\.node_repair/.test(src)) ok(`${rel}: node_repair read kept`);
  else fail(`${rel}: config-get workflow.node_repair missing (hoisting adds a spawn to every successful run)`);
  if (!/check\.config-gates/.test(src)) ok(`${rel}: no composite fetch`);
  else fail(`${rel}: composite fetch present (hoisting adds a spawn to every successful run)`);
}
{
  // Each of these reads exactly one key the composite covers, so swapping one
  // call for one call saves no spawn and puts 25 unused keys into the reader's
  // context.
  const SINGLE = {
    'workflows/validate-phase.md': 'workflow.nyquist_validation',
    'workflows/diagnose-issues.md': 'workflow.use_worktrees',
    'workflows/code-review-fix.md': 'workflow.code_review',
    'workflows/secure-phase.md': 'workflow.security_enforcement',
    'workflows/progress.md': 'workflow.discuss_mode',
    'workflows/audit-milestone.md': 'workflow.nyquist_validation',
    'workflows/verify-phase.md': 'workflow.context_coverage_gate',
    'workflows/ui-phase.md': 'workflow.ui_phase',
    'workflows/discuss-phase/modes/auto.md': 'workflow.max_discuss_passes',
    'skills/discuss-phase/SKILL.md': 'workflow.discuss_mode',
  };
  for (const [rel, key] of Object.entries(SINGLE)) {
    if (!fs.existsSync(path.join(ROOT, rel))) { fail(`${rel}: file no longer exists, update the carve-out list`); continue; }
    const src = read(rel);
    const hasRead = src.includes(`config-get ${key}`);
    const hasComp = /check\.config-gates/.test(src);
    if (hasRead && !hasComp) ok(`${rel}: single read of ${key} kept`);
    else fail(`${rel}: expected config-get ${key} and no composite fetch (one call for one call saves no spawn)`);
  }
}

// ---------------------------------------------------------------------------
// Fixtures and key pairs: (config-get path, inline fallback it replaced, composite field)
const KEYS = [
  ['workflow.skip_discuss', 'false', 'skip_discuss'],
  ['workflow.ui_phase', 'true', 'ui_phase'],
  ['workflow.code_review', 'true', 'code_review'],
  ['workflow.ui_review', 'true', 'ui_review'],
  ['workflow.use_worktrees', 'true', 'use_worktrees'],
  ['context_window', '200000', 'context_window'],
  ['workflow.security_enforcement', 'true', 'security_enforcement'],
  ['workflow.security_asvs_level', '1', 'security_asvs_level'],
  ['workflow.security_block_on', 'high', 'security_block_on'],
  ['workflow.ui_safety_gate', 'true', 'ui_safety_gate'],
  ['workflow.discuss_mode', 'discuss', 'discuss_mode'],
  ['workflow.context_coverage_gate', 'true', 'context_coverage_gate'],
  ['workflow.code_review_depth', '', 'code_review_depth'],
  ['workflow.auto_advance', 'false', 'auto_advance'],
  ['workflow.node_repair', 'true', 'node_repair'],
  ['workflow._auto_chain_active', 'false', 'auto_chain_active'],
];
const NON_BOOL = new Set(['workflow.security_asvs_level', 'workflow.security_block_on', 'workflow.discuss_mode', 'workflow.code_review_depth']);
const boolKeys = KEYS.map(k => k[0]).filter(p => p.startsWith('workflow.') && !NON_BOOL.has(p)).map(p => p.slice('workflow.'.length));
const allOf = v => { const o = {}; for (const k of boolKeys) o[k] = v; return { workflow: o }; };
const FIXTURES = {
  'no-config': null,
  'empty-obj': {},
  'empty-workflow': { workflow: {} },
  'all-true': allOf(true),
  'all-false': allOf(false),
  'string-bools': { workflow: { use_worktrees: 'false', code_review: 'no', ui_phase: 'off', auto_advance: 'true', node_repair: '0', skip_discuss: 'yes' } },
  'nulls': { workflow: { use_worktrees: null, code_review: null, auto_advance: null, discuss_mode: null, code_review_depth: null } },
  'values': { context_window: 1000000, workflow: { security_asvs_level: 2, security_block_on: 'low', discuss_mode: 'assumptions', code_review_depth: 'deep' } },
  'odd-values': { context_window: '500000', workflow: { code_review_depth: '', discuss_mode: '' } },
  'malformed': '{not json',
};

function makeProject(cfg) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), 'cg-adopt-'));
  fs.mkdirSync(path.join(d, '.planning'));
  if (cfg !== null) {
    fs.writeFileSync(path.join(d, '.planning', 'config.json'), typeof cfg === 'string' ? cfg : JSON.stringify(cfg));
  }
  return d;
}
function sdk(args, dir, env) {
  return spawnSync(SDK, [...args, '--project-dir', dir], { encoding: 'utf8', env: { ...process.env, ...(env || {}) } });
}
// Strip JSON quoting a string value carries, so values compare as plain text.
function norm(s) {
  const t = String(s).trim();
  try {
    const v = JSON.parse(t);
    return typeof v === 'string' ? v : String(v);
  } catch (e) { return t; }
}
const storedValue = (cfg, p) => {
  if (cfg === null || typeof cfg === 'string') return { present: false };
  let cur = cfg;
  for (const part of p.split('.')) {
    if (cur === null || typeof cur !== 'object' || !(part in cur)) return { present: false };
    cur = cur[part];
  }
  return { present: true, value: cur };
};

// Known and intended differences between the per-key read and the composite.
// Returns the register entry name, or null when the difference is unregistered.
function classify(name, cfg, path_, field, oldV, newV, compositeFailed) {
  if (compositeFailed) {
    return 'malformed config: the composite fails as a whole and returns nothing, so every adopted file states its own empty-input defaults';
  }
  const sv = storedValue(cfg, path_);
  if (field === 'auto_advance' && !sv.present && oldV === 'false' && newV === 'true') {
    return 'auto_advance absent: the composite default wins, the inline fallback was the stale side';
  }
  if (field === 'code_review_depth' && oldV === '' && newV === 'standard') {
    return 'code_review_depth absent or empty: no effective change, the consumer already applies a standard fallback';
  }
  if (sv.present && typeof sv.value === 'string' && /^(yes|no|off|on|0|1|true|false)$/i.test(sv.value)) {
    return 'boolean stored as a string: the composite normalizes it, which is the correct reading';
  }
  if (sv.present && sv.value === null) {
    return 'stored null: falls back to the built-in default';
  }
  if (field === 'context_window' && sv.present && typeof sv.value === 'string') {
    return 'context_window stored as a string: non-numeric input returns the built-in default';
  }
  return null;
}

// ---------------------------------------------------------------------------
section('fixture matrix: composite versus the per-key reads it replaces');
const ctx = {}; // per fixture: { dir, cfg, json, raw, old: {field: value} }
const registerHits = {}; // entry -> Set of fixtures
let unregistered = 0;
const absentFixtures = { auto_advance: [], code_review_depth: [] };
const divergenceOutsideEntries = {}; // fixture -> count
for (const [name, cfg] of Object.entries(FIXTURES)) {
  const dir = makeProject(cfg);
  const comp = sdk(['query', 'check.config-gates'], dir);
  const failed = comp.status !== 0 || !comp.stdout.trim();
  const raw = failed ? '' : comp.stdout.trim();
  let json = null;
  if (!failed) { try { json = JSON.parse(raw); } catch (e) { json = null; } }
  const c = { dir, cfg, json, raw, old: {}, failed: json === null };
  ctx[name] = c;
  divergenceOutsideEntries[name] = 0;
  for (const [p, fb, field] of KEYS) {
    const r = sdk(['query', 'config-get', p], dir);
    const oldV = r.status === 0 ? norm(r.stdout) : fb;
    c.old[field] = oldV;
    const newV = c.failed ? '<composite-failed>' : norm(JSON.stringify(json[field]));
    if (!c.failed && !storedValue(cfg, p).present) {
      if (field === 'auto_advance') absentFixtures.auto_advance.push(name);
      if (field === 'code_review_depth') absentFixtures.code_review_depth.push(name);
    }
    if (oldV === newV) continue;
    const entry = classify(name, cfg, p, field, oldV, newV, c.failed);
    if (entry) {
      (registerHits[entry] = registerHits[entry] || new Set()).add(name);
      if (!/^(auto_advance absent|code_review_depth absent)/.test(entry)) divergenceOutsideEntries[name]++;
    } else {
      unregistered++;
      divergenceOutsideEntries[name]++;
      fail(`unregistered divergence in ${name}: ${p} old=${JSON.stringify(oldV)} new=${JSON.stringify(newV)}`);
    }
  }
}
if (unregistered === 0) ok('zero unregistered divergences across 10 fixtures and 16 keys');
for (const [entry, set] of Object.entries(registerHits)) {
  console.log(`  registered: ${entry} (${[...set].join(', ')})`);
}
{
  const want = (list, field) => {
    const hit = registerHits[
      field === 'auto_advance'
        ? 'auto_advance absent: the composite default wins, the inline fallback was the stale side'
        : 'code_review_depth absent or empty: no effective change, the consumer already applies a standard fallback'
    ] || new Set();
    const diverging = [...hit].sort().join(',');
    const expected = list.filter(n => !ctx[n].failed).sort().join(',');
    if (diverging === expected) ok(`${field} entry present exactly where the key is absent (${hit.size} fixtures)`);
    else fail(`${field} entry expected in [${expected}] but seen in [${diverging}]`);
  };
  want(absentFixtures.auto_advance, 'auto_advance');
  want(absentFixtures.code_review_depth, 'code_review_depth');
  if (absentFixtures.auto_advance.length === 5) ok('auto_advance absent in 5 fixtures');
  else fail(`auto_advance absent in ${absentFixtures.auto_advance.length} fixtures, expected 5`);
  if (absentFixtures.code_review_depth.length === 6) ok('code_review_depth absent in 6 fixtures');
  else fail(`code_review_depth absent in ${absentFixtures.code_review_depth.length} fixtures, expected 6`);
}
for (const n of ['no-config', 'empty-obj', 'empty-workflow']) {
  if (divergenceOutsideEntries[n] === 0) ok(`${n}: no divergence beyond the two absent-key entries`);
  else fail(`${n}: ${divergenceOutsideEntries[n]} divergence(s) beyond the two absent-key entries`);
}

// ---------------------------------------------------------------------------
section('extraction shapes: the shell extractions the workflows run');
{
  const runJq = (json, key) => {
    const r = spawnSync('jq', ['-r', '.' + key], { input: json, encoding: 'utf8' });
    return (r.stdout || '').replace(/\n$/, '');
  };
  const runSed = (json, key) => {
    const r = spawnSync('sed', ['-n', `s/.*"${key}":"\\([^"]*\\)".*/\\1/p`], { input: json, encoding: 'utf8' });
    return (r.stdout || '').replace(/\n$/, '');
  };
  const orDefault = (v, d) => (v === '' ? d : v);
  const shapeJq = json => orDefault(runJq(json, 'context_coverage_gate'), 'true');
  const shapeBool = json => (json.includes('"use_worktrees":false') ? 'false' : 'true');
  const shapeStr = json => orDefault(runSed(json, 'code_review_depth'), 'standard');
  const shapes = [
    ['SHAPE-JQ context_coverage_gate', shapeJq, 'workflow.context_coverage_gate', 'context_coverage_gate'],
    ['SHAPE-BOOL use_worktrees', shapeBool, 'workflow.use_worktrees', 'use_worktrees'],
    ['SHAPE-STR code_review_depth', shapeStr, 'workflow.code_review_depth', 'code_review_depth'],
  ];
  let bad = 0;
  for (const [label, fn, p, field] of shapes) {
    for (const [name, c] of Object.entries(ctx)) {
      const got = fn(c.raw);
      const oldV = c.old[field];
      if (got === oldV) continue;
      const entry = classify(name, c.cfg, p, field, oldV, got, c.failed);
      if (!entry) { bad++; fail(`${label} on ${name}: old=${JSON.stringify(oldV)} shape=${JSON.stringify(got)}`); }
    }
    const empty = fn('');
    const expectEmpty = { 'SHAPE-JQ context_coverage_gate': 'true', 'SHAPE-BOOL use_worktrees': 'true', 'SHAPE-STR code_review_depth': 'standard' }[label];
    if (empty === expectEmpty) ok(`${label}: empty input resolves to ${expectEmpty}`);
    else { bad++; fail(`${label}: empty input gave ${JSON.stringify(empty)}, expected ${expectEmpty}`); }
  }
  if (bad === 0) ok('all three shapes match the per-key read on every fixture (or a registered entry)');
}

// ---------------------------------------------------------------------------
section('shell-read locality: a shell read of the composite shares a block with its fetch');
{
  // A value extracted from the composite by shell is gone when the block ends,
  // because each fenced bash block in a workflow can be run as its own shell.
  // A prose consumer reads the JSON printed into the reader's context, which
  // does persist across blocks.
  let anyRead = 0;
  for (const rel of Object.keys(ADOPTED)) {
    const lines = read(rel).split('\n');
    const fences = [];
    lines.forEach((l, i) => { if (/^\s*`{3,}/.test(l)) fences.push(i); });
    if (fences.length % 2 !== 0) {
      fail(`${rel}: odd fence count (${fences.length}), not evaluated`);
      continue;
    }
    console.log(`  ${rel}: ${fences.length} fence lines`);
    let bad = 0;
    for (let b = 0; b < fences.length; b += 2) {
      const start = fences[b], end = fences[b + 1];
      const block = lines.slice(start + 1, end);
      const hasFetch = block.some(l => FETCH_RE.test(l));
      block.forEach((l, k) => {
        if (FETCH_RE.test(l)) return;
        if (/\$GATES\b|\$\{GATES\b/.test(l)) {
          anyRead++;
          if (!hasFetch) {
            bad++;
            fail(`${rel}: block starting at line ${start + 1} reads the composite without fetching it, line ${start + 2 + k}: ${l.trim().slice(0, 80)}`);
          }
        }
      });
    }
    if (bad === 0) ok(`${rel}: every shell read shares a block with a fetch`);
  }
  if (anyRead === 0) console.log('  note: no adopted file reads the composite from shell yet, so this group passes without exercising a read');
}

// ---------------------------------------------------------------------------
section('workstream parity: composite and per-key read agree under a workstream');
{
  const dir = makeProject(null);
  fs.writeFileSync(path.join(dir, '.planning', 'config.json'), JSON.stringify({ workflow: { use_worktrees: false, auto_advance: true } }));
  fs.mkdirSync(path.join(dir, '.planning', 'workstreams', 'ws1'), { recursive: true });
  fs.writeFileSync(path.join(dir, '.planning', 'workstreams', 'ws1', 'config.json'), JSON.stringify({ workflow: { use_worktrees: true, auto_advance: false } }));
  for (const env of [{ GSD_WORKSTREAM: 'ws1' }, { GSD_WORKSTREAM: '' }]) {
    const label = env.GSD_WORKSTREAM ? `GSD_WORKSTREAM=${env.GSD_WORKSTREAM}` : 'no workstream';
    const a = sdk(['query', 'config-get', 'workflow.use_worktrees'], dir, env);
    const b = sdk(['query', 'check.config-gates'], dir, env);
    const perKey = norm(a.stdout);
    let comp;
    try { comp = String(JSON.parse(b.stdout).use_worktrees); } catch (e) { comp = '<unparsable>'; }
    if (perKey === comp) ok(`${label}: use_worktrees agrees (${perKey})`);
    else fail(`${label}: config-get reports ${perKey}, composite reports ${comp}`);

    const c = sdk(['query', 'config-get', 'workflow.auto_advance'], dir, env);
    const d = sdk(['query', 'check.auto-mode'], dir, env);
    const perKeyAuto = norm(c.stdout);
    let auto;
    try { auto = String(JSON.parse(d.stdout).auto_advance); } catch (e) { auto = '<unparsable>'; }
    if (perKeyAuto === auto) ok(`${label}: check.auto-mode auto_advance agrees (${perKeyAuto})`);
    else fail(`${label}: config-get reports ${perKeyAuto}, check.auto-mode reports ${auto}`);
  }
}

// ---------------------------------------------------------------------------
section('string booleans: check.auto-mode agrees with the composite');
{
  const dir = makeProject({ workflow: { auto_advance: 'false' } });
  const am = sdk(['query', 'check.auto-mode'], dir);
  const cg = sdk(['query', 'check.config-gates'], dir);
  let a = {}, g = {};
  try { a = JSON.parse(am.stdout); } catch (e) { /* reported below */ }
  try { g = JSON.parse(cg.stdout); } catch (e) { /* reported below */ }
  if (a.auto_advance === false) ok('auto_advance "false" resolves to false');
  else fail(`auto_advance "false" resolved to ${JSON.stringify(a.auto_advance)}`);
  if (a.active === false && a.source === 'none') ok('active false, source none');
  else fail(`active/source were ${JSON.stringify(a.active)}/${JSON.stringify(a.source)}`);
  if (a.auto_advance === g.auto_advance) ok('check.auto-mode matches check.config-gates');
  else fail(`auto-mode ${JSON.stringify(a.auto_advance)} vs composite ${JSON.stringify(g.auto_advance)}`);
}

// ---------------------------------------------------------------------------
console.log(failures === 0 ? '\nall checks passed' : `\n${failures} check(s) failed`);
process.exit(failures === 0 ? 0 : 1);

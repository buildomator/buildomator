#!/usr/bin/env node
'use strict';

// config-get --default typing, driven through both twins:
//   CJS  bin/gsd-tools.cjs config-get
//   SDK  bin/bm-sdk query config-get (the committed sdk/dist, via the repo launcher)
// A default whose argv text is valid JSON comes back typed (true, [], null, 42).
// Anything else stays the string the caller passed. CJS --raw prints the
// caller's own text. A caller-supplied default is never masked.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const CJS = path.join(ROOT, 'bin', 'gsd-tools.cjs');
const SDK = path.join(ROOT, 'bin', 'bm-sdk');
let failures = 0;
const ok = m => console.log(`  ok - ${m}`);
const fail = m => { console.error(`  FAIL - ${m}`); failures++; };

const withCfg = fs.mkdtempSync(path.join(os.tmpdir(), 'cfgdef-a-'));
fs.mkdirSync(path.join(withCfg, '.planning'));
fs.writeFileSync(path.join(withCfg, '.planning', 'config.json'), '{"model_profile":"balanced"}');
const noCfg = fs.mkdtempSync(path.join(os.tmpdir(), 'cfgdef-b-'));

function runCjs(cwd, args) {
  const r = spawnSync(process.execPath, [CJS, 'config-get', ...args], { cwd, encoding: 'utf8' });
  return { out: r.stdout.trim(), code: r.status, err: r.stderr };
}
function runSdk(cwd, args) {
  const r = spawnSync(SDK, ['query', 'config-get', ...args], { cwd, encoding: 'utf8' });
  return { out: r.stdout.trim(), code: r.status, err: r.stderr };
}
function expect(label, got, want) {
  if (got.out === want && got.code === 0) ok(`${label} -> ${want}`);
  else fail(`${label}: want ${want}, got ${JSON.stringify(got.out)} (exit ${got.code}) ${got.err.trim()}`);
}

const NON_RAW = [
  [['ship.pr_body_sections', '--default', '[]'], '[]'],
  [['workflow.post_planning_gaps', '--default', 'true'], 'true'],
  [['workflow.absent', '--default', 'false'], 'false'],
  [['workflow.absent', '--default', 'null'], 'null'],
  [['workflow.absent', '--default', '42'], '42'],
  [['branching.base', '--default', 'main'], '"main"'],
  [['brave_search', '--default', 'placeholder'], '"placeholder"'],
];

console.log('\nCJS twin');
for (const [args, want] of NON_RAW) expect('cjs ' + args.join(' '), runCjs(withCfg, args), want);
expect('cjs --default ""', runCjs(withCfg, ['workflow.absent', '--default', '']), '""');
expect('cjs --raw --default true', runCjs(withCfg, ['workflow.absent', '--raw', '--default', 'true']), 'true');
expect('cjs --raw --default []', runCjs(withCfg, ['workflow.absent', '--raw', '--default', '[]']), '[]');
expect('cjs missing config.json --default true', runCjs(noCfg, ['workflow.absent', '--default', 'true']), 'true');

console.log('\nSDK twin');
for (const [args, want] of NON_RAW) expect('sdk ' + args.join(' '), runSdk(withCfg, args), want);
const plain = runSdk(withCfg, ['workflow.absent', '--default', 'true']);
expect('sdk --raw is ignored today, same as non-raw', runSdk(withCfg, ['workflow.absent', '--raw', '--default', 'true']), plain.out);

fs.rmSync(withCfg, { recursive: true, force: true });
fs.rmSync(noCfg, { recursive: true, force: true });
if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');

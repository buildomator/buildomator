#!/usr/bin/env node
'use strict';

// Regression guard for the CLAUDE.md managed-section markers. Both generator
// twins (bin/lib/profile-output.cjs via bin/gsd-tools.cjs, and
// sdk/src/query/profile-output.ts built into sdk/dist/cli.js) must write the
// BM: marker form, still locate legacy GSD: markers, and migrate them in place
// without duplicating sections or touching hand-written text.
//
// Requires a built SDK at sdk/dist/cli.js (npm --prefix sdk run build).

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const REPO_ROOT = path.resolve(__dirname, '..');
const GSD_TOOLS = path.join(REPO_ROOT, 'bin', 'gsd-tools.cjs');
const SDK_CLI = path.join(REPO_ROOT, 'sdk', 'dist', 'cli.js');
const SECTIONS = ['project', 'stack', 'conventions', 'architecture', 'skills', 'workflow'];

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

function fixture() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'claude-md-markers-'));
  fs.mkdirSync(path.join(root, '.planning'));
  return root;
}

function runTwin(twin, root) {
  const argv = twin === 'cjs'
    ? [GSD_TOOLS, 'generate-claude-md', '--output', 'CLAUDE.md']
    : [SDK_CLI, 'query', 'generate-claude-md', '--output', 'CLAUDE.md'];
  const r = spawnSync(process.execPath, argv, {
    cwd: root,
    env: { ...process.env, CLAUDE_CONFIG_DIR: path.join(root, 'cfg') },
    encoding: 'utf8',
  });
  assert.strictEqual(r.status, 0, `${twin} exited ${r.status}: ${r.stderr}`);
  return fs.readFileSync(path.join(root, 'CLAUDE.md'), 'utf8');
}

const markerLines = (t) => t.match(/<!-- (?:BM|GSD):[a-z-]+-(?:start|end)[^>]*-->/g) || [];
const countExactLines = (t, line) => t.split('\n').filter((l) => l === line).length;

const LEGACY = [
  '<!-- GSD:project-start source:minimal -->',
  '## Project',
  '',
  'Legacy project body.',
  '<!-- GSD:project-end -->',
  '',
  '## Hand Written Section',
  '',
  'SENTINEL-KEEP-THIS-TEXT',
  '',
].join('\n');

function assertBmMarkers(out) {
  for (const name of SECTIONS) {
    assert.ok(out.includes(`<!-- BM:${name}-start`), `missing BM:${name}-start`);
    assert.ok(out.includes(`<!-- BM:${name}-end -->`), `missing BM:${name}-end`);
  }
}

const fresh = {};
for (const twin of ['cjs', 'sdk']) {
  check(`legacy migration in place (${twin})`, () => {
    const root = fixture();
    fs.writeFileSync(path.join(root, 'CLAUDE.md'), LEGACY);
    let out = runTwin(twin, root);
    assert.strictEqual(countExactLines(out, '## Project'), 1, 'A1 duplicated ## Project');
    assert.strictEqual(markerLines(out).filter((m) => m.includes('project-start')).length, 1, 'A1 project-start count');
    assertBmMarkers(out);
    assert.strictEqual(/<!-- GSD:[a-z-]+-(?:start|end)/.test(out), false, 'A3 legacy marker survived');
    assert.ok(out.includes('## Hand Written Section') && out.includes('SENTINEL-KEEP-THIS-TEXT'), 'A4 hand-written text lost');
    out = runTwin(twin, root);
    assert.strictEqual(countExactLines(out, '## Project'), 1, 'idempotency: duplicated ## Project');
    assert.strictEqual(/<!-- GSD:[a-z-]+-(?:start|end)/.test(out), false, 'idempotency: legacy marker');
  });

  check(`fresh create (${twin})`, () => {
    const root = fixture();
    const out = runTwin(twin, root);
    assertBmMarkers(out);
    assert.ok(out.includes('<!-- BM:profile-start -->'));
    assert.ok(out.includes('## Buildomator Workflow Enforcement'));
    assert.strictEqual(out.includes('## GSD Workflow Enforcement'), false);
    assert.ok(out.includes('<!-- BM:workflow-start source:Buildomator defaults -->'));
    assert.strictEqual(/<!-- GSD:/.test(out), false);
    fresh[twin] = markerLines(out);
  });
}

check('twin parity on fresh-create marker lines', () => {
  assert.deepStrictEqual(fresh.cjs, fresh.sdk);
});

if (failures) { console.error(`${failures} failure(s)`); process.exit(1); }
console.log('all passed');

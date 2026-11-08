#!/usr/bin/env node
'use strict';

// Regression guard: the build and test gates resolve the project's package
// manager (packageManager field, then lockfile, else npm) instead of assuming
// npm, refuse script names that are not plain identifiers, and keep the npm
// command as the fallback at every gate site. Covers the CJS resolver, its CLI
// verb, and the SDK query twin.
//
// Zero-dep harness. CI runs it via `node tests/package-manager-resolve.test.cjs`.

const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const { resolvePackageManagerCommand } = require('../bin/lib/normalize-test-command.cjs');
const GSD_TOOLS = path.join(__dirname, '..', 'bin', 'gsd-tools.cjs');
const SDK_CLI = path.join(__dirname, '..', 'sdk', 'dist', 'cli.js');
const ROOT = path.join(__dirname, '..');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

function project({ packageManager, lockfiles = [], packageJson } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pm-resolve-'));
  fs.writeFileSync(
    path.join(dir, 'package.json'),
    packageJson ?? JSON.stringify({ scripts: { build: 'x', test: 'y' }, ...(packageManager ? { packageManager } : {}) }),
  );
  for (const lock of lockfiles) fs.writeFileSync(path.join(dir, lock), '');
  return dir;
}
function withProject(opts, fn) {
  const dir = project(opts);
  try { fn(dir); } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}

for (const [lock, testCmd, buildCmd] of [
  ['pnpm-lock.yaml', 'pnpm test', 'pnpm run build'],
  ['yarn.lock', 'yarn test', 'yarn run build'],
  ['bun.lock', 'bun run test', 'bun run build'],
  ['bun.lockb', 'bun run test', 'bun run build'],
  ['package-lock.json', 'npm test', 'npm run build'],
]) {
  check(`${lock}: test -> "${testCmd}", build -> "${buildCmd}"`, () => {
    withProject({ lockfiles: [lock] }, (d) => {
      assert.strictEqual(resolvePackageManagerCommand('test', d), testCmd);
      assert.strictEqual(resolvePackageManagerCommand('build', d), buildCmd);
    });
  });
}

check('no lockfile and no packageManager stays npm', () => {
  withProject({}, (d) => {
    assert.strictEqual(resolvePackageManagerCommand('test', d), 'npm test');
    assert.strictEqual(resolvePackageManagerCommand('build', d), 'npm run build');
  });
});

check('the packageManager field outranks a conflicting lockfile', () => {
  withProject({ packageManager: 'pnpm@9.1.0', lockfiles: ['yarn.lock'] }, (d) => {
    assert.strictEqual(resolvePackageManagerCommand('test', d), 'pnpm test');
  });
});

check('packageManager accepts a bare name and a version with a +sha suffix', () => {
  withProject({ packageManager: 'yarn' }, (d) => assert.strictEqual(resolvePackageManagerCommand('test', d), 'yarn test'));
  withProject({ packageManager: 'yarn@4.5.0+sha512.abc' }, (d) => assert.strictEqual(resolvePackageManagerCommand('test', d), 'yarn test'));
});

check('an unsupported packageManager is ignored and the lockfile decides', () => {
  withProject({ packageManager: 'rush@5.0.0', lockfiles: ['pnpm-lock.yaml'] }, (d) => {
    assert.strictEqual(resolvePackageManagerCommand('test', d), 'pnpm test');
  });
});

check('a malformed, non-object or oversized package.json never throws', () => {
  withProject({ packageJson: '{not json', lockfiles: ['yarn.lock'] }, (d) => assert.strictEqual(resolvePackageManagerCommand('test', d), 'yarn test'));
  withProject({ packageJson: '[1,2]' }, (d) => assert.strictEqual(resolvePackageManagerCommand('test', d), 'npm test'));
  withProject({ packageJson: 'null' }, (d) => assert.strictEqual(resolvePackageManagerCommand('test', d), 'npm test'));
  const big = JSON.stringify({ packageManager: 'pnpm', pad: 'x'.repeat(1024 * 1024 + 10) });
  withProject({ packageJson: big }, (d) => assert.strictEqual(resolvePackageManagerCommand('test', d), 'npm test'));
});

check('a missing directory resolves to npm', () => {
  assert.strictEqual(resolvePackageManagerCommand('build', path.join(os.tmpdir(), 'pm-resolve-does-not-exist')), 'npm run build');
});

for (const bad of ['', 'build; rm -rf /', '$(id)', 'a b', '../x', 'build\nx', '-x', 'x'.repeat(65)]) {
  check(`a script name that is not a plain identifier is refused: ${JSON.stringify(bad).slice(0, 30)}`, () => {
    withProject({ lockfiles: ['pnpm-lock.yaml'] }, (d) => assert.strictEqual(resolvePackageManagerCommand(bad, d), ''));
  });
}

check('the gsd-tools verb prints the bare resolved command', () => {
  withProject({ lockfiles: ['pnpm-lock.yaml'] }, (d) => {
    const out = execFileSync(process.execPath, [GSD_TOOLS, 'resolve-package-manager', 'test', '--cwd', d], { encoding: 'utf-8' });
    assert.strictEqual(out, 'pnpm test');
  });
});

check('the SDK query twin returns the same command for the same fixture', () => {
  if (!fs.existsSync(SDK_CLI)) throw new Error('sdk/dist/cli.js missing: build the SDK first');
  for (const opts of [{ lockfiles: ['pnpm-lock.yaml'] }, { lockfiles: ['yarn.lock'] }, { lockfiles: ['bun.lock'] }, {}]) {
    withProject(opts, (d) => {
      for (const script of ['test', 'build']) {
        const cjs = execFileSync(process.execPath, [GSD_TOOLS, 'resolve-package-manager', script, '--cwd', d], { encoding: 'utf-8' });
        const sdk = execFileSync(process.execPath, [SDK_CLI, 'query', 'resolve-package-manager', script, '--cwd', d],
          { encoding: 'utf-8', env: { ...process.env, GSD_QUERY_FALLBACK: 'off' } });
        assert.strictEqual(sdk.trim(), cjs, `${JSON.stringify(opts)} ${script}`);
      }
    });
  }
});

// Each gate site resolves through the shared verb and keeps its literal npm command as the fallback.
const SITES = [
  ['workflows/audit-fix.md', 'resolve-package-manager test', 'npm test'],
  ['workflows/verify-phase.md', 'resolve-package-manager test', 'npm test'],
  ['workflows/execute-phase.md', 'resolve-package-manager test', 'npm test'],
  ['workflows/execute-phase/steps/post-merge-gate.md', 'resolve-package-manager build', 'npm run build'],
  ['workflows/execute-phase/steps/post-merge-gate.md', 'resolve-package-manager test', 'npm test'],
];
for (const [file, call, fallback] of SITES) {
  check(`${file}: resolves through "${call}" and keeps the literal "${fallback}" fallback`, () => {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf-8');
    assert.ok(text.includes(call), `${file} does not call ${call}`);
    assert.ok(text.includes(`"${fallback}"`), `${file} lost its literal "${fallback}" fallback`);
  });
}

check('post-merge-gate recommends workflow.build_command when it runs a sniffed build script', () => {
  const text = fs.readFileSync(path.join(ROOT, 'workflows/execute-phase/steps/post-merge-gate.md'), 'utf-8');
  assert.match(text, /workflow\.build_command/);
  assert.match(text, /running this project's build script/);
});

if (failures > 0) {
  console.error(`\n${failures} test(s) failed`);
  process.exit(1);
}
console.log('\nAll package-manager-resolve tests passed');

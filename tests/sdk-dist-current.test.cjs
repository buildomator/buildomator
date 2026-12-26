#!/usr/bin/env node
'use strict';
// Guard: the committed sdk/dist must be the build of the committed sdk/src.
//
// sdk/dist is a build artifact that lives in git, and bin/build-bm.cjs
// --check structurally cannot see when it goes stale. --check builds dist/bm
// from `git ls-files`, so a stale sdk/dist is copied into both the committed
// dist/bm and the fresh comparison build. Both sides agree and both are
// wrong. The drift workflow only caught it because it runs
// `npm --prefix sdk run build` before --check.
//
// This happened: 1de3d58 changed sdk/src/query/helpers.ts and
// sdk/src/query/roadmap-update-plan-progress.ts without rebuilding, so the
// SDK half of the ROADMAP progress-row fix shipped dead while a local
// --check reported PASS.
//
// This test does what the workflow does, without leaving the tree changed:
// it refuses to run on a dirty sdk/dist, builds, compares, then restores.
const assert = require('node:assert');
const { execFileSync } = require('node:child_process');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const SDK = path.join(ROOT, 'sdk');

let failures = 0;
function check(name, fn) {
  try { fn(); console.log(`  ok - ${name}`); }
  catch (e) { console.error(`  FAIL - ${name}: ${e.message}`); failures++; }
}

function git(args) {
  return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' });
}
// Paths git reports as changed under sdk/dist, one per line.
function dirtyDist() {
  return git(['status', '--porcelain', '--', 'sdk/dist'])
    .split('\n').map((l) => l.trim()).filter(Boolean);
}

// Without sdk/node_modules the build cannot run. CI installs deps before
// this test, so the gate is real there; locally it says so rather than
// inventing a verdict it did not earn.
if (!fs.existsSync(path.join(SDK, 'node_modules'))) {
  console.log('  SKIP - sdk/node_modules is absent, run `npm --prefix sdk ci` to make this gate real');
  console.log('\nskipped (not a pass)');
  process.exit(0);
}

check('floor: sdk/dist is populated, so an empty tree cannot pass vacuously', () => {
  const tracked = git(['ls-files', 'sdk/dist']).split('\n').filter(Boolean);
  assert.ok(tracked.length > 100, `only ${tracked.length} tracked files under sdk/dist`);
});

const preDirty = dirtyDist();
check('precondition: sdk/dist is clean before the rebuild', () => {
  assert.deepStrictEqual(
    preDirty, [],
    'sdk/dist has uncommitted changes. Commit or stash them first; this gate ' +
    'restores sdk/dist after building and will not touch work it did not cause.\n    ' +
    preDirty.join('\n    ')
  );
});

// Bailing out here rather than building keeps the restore safe: the restore
// below is only sound because the precondition proved there was nothing of
// the user's own to lose.
if (preDirty.length) {
  console.error(`\n${failures} check(s) failed`);
  process.exit(1);
}

let buildError = null;
let afterBuild = [];
try {
  execFileSync('npm', ['--prefix', 'sdk', 'run', 'build'], { cwd: ROOT, stdio: 'pipe' });
  afterBuild = dirtyDist();
} catch (e) {
  buildError = e;
} finally {
  // Undo whatever the build wrote. Safe because sdk/dist was clean above, so
  // every change here is this test's own.
  try { git(['checkout', '--', 'sdk/dist']); } catch { /* reported below */ }
}

check('the sdk build runs', () => {
  assert.strictEqual(buildError, null, buildError && String(buildError.message).slice(0, 400));
});

check('committed sdk/dist matches a fresh build of sdk/src', () => {
  assert.deepStrictEqual(
    afterBuild, [],
    `${afterBuild.length} file(s) differ. Run \`npm --prefix sdk run build\`, commit sdk/dist, ` +
    'then regenerate dist/bm. A green `build-bm --check` does not prove sdk/dist is current.\n    ' +
    afterBuild.join('\n    ')
  );
});

check('postcondition: the tree is as clean as it was found', () => {
  assert.deepStrictEqual(dirtyDist(), [], 'this test left sdk/dist modified');
});

if (failures) { console.error(`\n${failures} check(s) failed`); process.exit(1); }
console.log('\nall checks passed');

'use strict';

/**
 * A repo that gitignores /.planning/ while tracking files inside it must still
 * commit both tracked modifications and brand new artifacts under .planning/.
 * A repo that tracks nothing there keeps the opt-out.
 */

const { test, describe, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const TOOLS = path.join(__dirname, '..', 'bin', 'gsd-tools.cjs');

let dir;

function git(...args) {
  const r = spawnSync('git', args, { cwd: dir, encoding: 'utf-8' });
  assert.equal(r.status, 0, `git ${args.join(' ')} failed: ${r.stderr}`);
  return r.stdout;
}

function write(rel, body) {
  const full = path.join(dir, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, body);
}

function commitCli(...args) {
  return spawnSync(process.execPath, [TOOLS, 'commit', ...args], { cwd: dir, encoding: 'utf-8' });
}

function headFiles() {
  return git('diff-tree', '--no-commit-id', '--name-only', '-r', 'HEAD').split('\n').filter(Boolean);
}

function initRepo() {
  git('init');
  git('config', 'user.email', 'test@test.com');
  git('config', 'user.name', 'Test User');
  write('.gitignore', '/.planning/\n');
  write('.planning/config.json', JSON.stringify({ commit_docs: true }));
  write('seed.txt', 'seed\n');
  git('add', '.gitignore', 'seed.txt');
}

function trackPlanning() {
  git('add', '-f', '.planning/STATE.md', '.planning/config.json');
  git('commit', '-m', 'seed');
  write('.planning/STATE.md', 'v2\n');
  write('.planning/quick/NEW-PLAN.md', 'plan\n');
}

describe('commit in a repo that gitignores /.planning/', () => {
  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gsd-ignored-planning-'));
    initRepo();
  });
  afterEach(() => {
    fs.rmSync(dir, { recursive: true, force: true });
  });

  test('commits a tracked modification and a new file named explicitly', () => {
    write('.planning/STATE.md', 'v1\n');
    trackPlanning();
    const r = commitCli('msg', '--files', '.planning/STATE.md', '.planning/quick/NEW-PLAN.md');
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(headFiles().sort(), ['.planning/STATE.md', '.planning/quick/NEW-PLAN.md']);
  });

  test('keeps the opt-out when nothing under .planning/ is tracked', () => {
    git('commit', '-m', 'seed');
    const before = git('rev-parse', 'HEAD');
    write('.planning/STATE.md', 'v1\n');
    const r = commitCli('msg', '--files', '.planning/STATE.md');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /skipped_gitignored/);
    assert.equal(git('rev-parse', 'HEAD'), before);
  });

  test('does not force a directory default scope', () => {
    write('.planning/STATE.md', 'v1\n');
    trackPlanning();
    write('.planning/scratch.tmp', 'junk\n');
    const r = commitCli('msg');
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(headFiles(), ['.planning/STATE.md']);
    assert.equal(git('ls-files', '.planning/scratch.tmp').trim(), '');
  });
});

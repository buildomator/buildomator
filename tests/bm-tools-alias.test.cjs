'use strict';

// bin/bm-tools.cjs is the CLI; bin/gsd-tools.cjs is a compatibility alias.
//
// The alias cannot be dropped: the old name is baked into the hook commands
// inside every installed plugin cache, into user scripts, and into the SDK's
// path resolution. So both names must stay invocable and must behave
// identically, and the hook resolver must be able to find either one, because
// its stale-path fallback probes OTHER cached versions, which may predate or
// postdate the rename.

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const PRIMARY = path.join(ROOT, 'bin', 'bm-tools.cjs');
const ALIAS = path.join(ROOT, 'bin', 'gsd-tools.cjs');

const checks = [];

function check(name, fn) {
  try {
    fn();
    checks.push([true, name]);
  } catch (err) {
    checks.push([false, `${name}: ${err.message}`]);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function run(bin, args) {
  const r = spawnSync(process.execPath, [bin, ...args], {
    cwd: ROOT,
    encoding: 'utf-8',
    timeout: 30000,
  });
  return { stdout: r.stdout || '', stderr: r.stderr || '', status: r.status };
}

check('both entry points exist and are executable', () => {
  for (const p of [PRIMARY, ALIAS]) {
    assert(fs.existsSync(p), `${p} must exist`);
    // eslint-disable-next-line no-bitwise
    assert((fs.statSync(p).mode & 0o111) !== 0, `${p} must be executable`);
  }
});

check('the alias is a thin shim, not a second copy of the CLI', () => {
  const aliasSrc = fs.readFileSync(ALIAS, 'utf-8');
  assert(
    /require\(['"]\.\/bm-tools\.cjs['"]\)/.test(aliasSrc),
    'the alias must delegate to ./bm-tools.cjs'
  );
  const aliasSize = fs.statSync(ALIAS).size;
  const primarySize = fs.statSync(PRIMARY).size;
  assert(
    aliasSize * 10 < primarySize,
    `the alias (${aliasSize}B) must stay a shim, not a fork of the CLI (${primarySize}B)`
  );
});

// `state json` reports a `last_updated` computed at read time, so two
// invocations a few milliseconds apart legitimately differ. Normalize wall
// clock out of the comparison rather than dropping the command, since it is
// the broadest read-only surface the CLI has.
function normalize(out) {
  return out.replace(/\d{4}-\d{2}-\d{2}T[\d:.]+Z/g, '<timestamp>');
}

// Read-only commands only: this runs against the real repo checkout.
for (const args of [
  ['current-timestamp', 'date'],
  ['state', 'json'],
  ['find-phase', '20'],
  ['resolve-model', 'bm-executor'],
]) {
  check(`both names agree on: ${args.join(' ')}`, () => {
    const a = run(PRIMARY, args);
    const b = run(ALIAS, args);
    assert(
      normalize(a.stdout) === normalize(b.stdout),
      `stdout differs.\n  bm-tools: ${a.stdout.slice(0, 200)}\n  gsd-tools: ${b.stdout.slice(0, 200)}`
    );
    assert(a.status === b.status, `exit status differs: ${a.status} vs ${b.status}`);
    assert(a.stdout.length > 0, 'expected output, so the comparison is not vacuous');
  });
}

check('an unknown command fails the same way through either name', () => {
  const a = run(PRIMARY, ['definitely-not-a-command']);
  const b = run(ALIAS, ['definitely-not-a-command']);
  assert(a.status === b.status, `exit status differs: ${a.status} vs ${b.status}`);
  assert(a.status !== 0, 'an unknown command must be a failure, not a silent success');
  assert(
    a.stderr.includes('Unknown command') && b.stderr.includes('Unknown command'),
    'both must report the unknown command'
  );
});

check('hook commands resolve the CLI under both names', () => {
  // The resolver's fallback walks other cached plugin versions. A version
  // cached before the rename only has gsd-tools.cjs and one cached after only
  // has bm-tools.cjs, so probing a single name would silently find nothing and
  // the hook would no-op instead of failing. Both names must be probed.
  const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks', 'hooks.json'), 'utf-8'));
  const toolCommands = [];
  for (const entries of Object.values(manifest.hooks)) {
    for (const entry of entries) {
      for (const hook of entry.hooks) {
        if (hook.command && hook.command.includes('bin/bm-tools.cjs')) toolCommands.push(hook.command);
      }
    }
  }
  assert(toolCommands.length > 0, 'expected at least one hook command to dispatch through the CLI');
  for (const cmd of toolCommands) {
    assert(
      cmd.includes("'bin/gsd-tools.cjs'"),
      'a hook command probes bin/bm-tools.cjs without also probing the bin/gsd-tools.cjs alias'
    );
  }
});

const failed = checks.filter(([ok]) => !ok);
const passed = checks.length - failed.length;

console.log('');
console.log(`bm-tools alias: ${passed}/${checks.length} checks passed`);
for (const [ok, name] of checks) {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}`);
}

process.exit(failed.length > 0 ? 1 : 0);

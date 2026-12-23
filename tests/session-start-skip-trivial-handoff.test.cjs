'use strict';

// Regression test for the trivial-handoff guard added in #12 (cherry-picked
// from @dboeckenhoff). The session-start hook in bin/gsd-tools.cjs must skip
// emitting the "GSD session continuity" resume system message when the
// HANDOFF.json shape is schema-valid-but-trivial (phase: null, task: null),
// which is what bin/lib/checkpoint.cjs writes when PreCompact fires in an
// idle session. Legacy or missing-field shapes (undefined !== null is true)
// must still emit, so the guard is safe-by-default on unknown shapes.

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const HOOK_BIN = path.join(__dirname, '..', 'bin', 'gsd-tools.cjs');
const CONTINUITY_MARKER = 'GSD session continuity';

function withTempRepo(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gsd-session-start-test-'));
  fs.mkdirSync(path.join(dir, '.planning'), { recursive: true });
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

function writeHandoff(dir, payload) {
  fs.writeFileSync(
    path.join(dir, '.planning', 'HANDOFF.json'),
    JSON.stringify(payload, null, 2)
  );
}

function runHook(cwd, source) {
  const result = spawnSync('node', [HOOK_BIN, 'hook', 'session-start'], {
    cwd,
    encoding: 'utf-8',
    timeout: 5000,
    input: JSON.stringify({ source: source || 'startup' }),
  });
  return { stdout: result.stdout || '', stderr: result.stderr || '', status: result.status };
}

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

// Schema-valid handoff skeleton with all required v1.0 fields, parameterized
// so each test case only declares its meaningful overrides.
function skeleton(overrides) {
  const base = {
    version: '1.0',
    timestamp: new Date().toISOString(),
    phase: null,
    phase_name: null,
    phase_dir: null,
    plan: null,
    task: null,
    total_tasks: null,
    status: 'auto-checkpoint',
    completed_tasks: [],
    remaining_tasks: [],
    blockers: [],
    human_actions_pending: [],
    decisions: [],
    uncommitted_files: [],
    next_action: null,
    context_notes: '',
    source: 'auto-compact',
  };
  return Object.assign(base, overrides || {});
}

check('null phase + null task -> resume prompt silenced', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({}));
    const r = runHook(dir, 'startup');
    assert(
      !r.stdout.includes(CONTINUITY_MARKER),
      `expected NO continuity marker, got stdout:\n${r.stdout}`
    );
    assert(r.status === 0, `expected exit 0, got ${r.status}`);
  });
});

check('populated phase + null task -> resume prompt emits', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({ phase: '5', phase_name: 'Auth Module', plan: '5-01' }));
    const r = runHook(dir, 'startup');
    assert(
      r.stdout.includes(CONTINUITY_MARKER),
      `expected continuity marker, got stdout:\n${r.stdout}`
    );
    assert(
      r.stdout.includes('Phase: Auth Module'),
      `expected Phase to use phase_name, got stdout:\n${r.stdout}`
    );
  });
});

check('null phase + populated task -> resume prompt emits', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({ task: '5-02' }));
    const r = runHook(dir, 'startup');
    assert(
      r.stdout.includes(CONTINUITY_MARKER),
      `expected continuity marker, got stdout:\n${r.stdout}`
    );
    assert(
      r.stdout.includes('Task: 5-02'),
      `expected Task: 5-02 in stdout, got:\n${r.stdout}`
    );
  });
});

check('both populated -> resume prompt emits', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({
      phase: '5',
      phase_name: 'Auth Module',
      plan: '5-01',
      task: '5-01-task-3',
    }));
    const r = runHook(dir, 'startup');
    assert(
      r.stdout.includes(CONTINUITY_MARKER),
      `expected continuity marker, got stdout:\n${r.stdout}`
    );
  });
});

check('missing phase field (undefined, not null) -> resume prompt emits (safe default)', () => {
  withTempRepo((dir) => {
    // Write a minimal handoff with NO phase / phase_name / task fields at all
    // (undefined, not null). The guard's `!== null` check should pass because
    // undefined !== null is true, so legacy/unknown shapes still get the
    // resume prompt. This is the safe default: over-prompt on unknown shapes.
    fs.writeFileSync(
      path.join(dir, '.planning', 'HANDOFF.json'),
      JSON.stringify({
        version: '1.0',
        timestamp: new Date().toISOString(),
        source: 'manual-pause',
        status: 'paused',
      }, null, 2)
    );
    const r = runHook(dir, 'startup');
    assert(
      r.stdout.includes(CONTINUITY_MARKER),
      `expected continuity marker for missing-field shape, got stdout:\n${r.stdout}`
    );
  });
});

check('source clear + meaningful handoff -> resume prompt emits', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({ phase: '5', phase_name: 'Auth Module', plan: '5-01' }));
    const r = runHook(dir, 'clear');
    assert(
      r.stdout.includes(CONTINUITY_MARKER),
      `expected continuity marker after clear, got stdout:\n${r.stdout}`
    );
  });
});

check('source clear + trivial handoff -> resume prompt silent', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({}));
    const r = runHook(dir, 'clear');
    assert(
      !r.stdout.includes(CONTINUITY_MARKER),
      `expected NO continuity marker after clear, got stdout:\n${r.stdout}`
    );
  });
});

check('no HANDOFF.json at all -> resume prompt silent', () => {
  withTempRepo((dir) => {
    // Deliberately do NOT create HANDOFF.json.
    const r = runHook(dir, 'startup');
    assert(
      !r.stdout.includes(CONTINUITY_MARKER),
      `expected NO continuity marker when HANDOFF.json absent, got stdout:\n${r.stdout}`
    );
    assert(r.status === 0, `expected exit 0, got ${r.status}`);
  });
});

// ── Leftover checkpoints must not command an unattended resume ───────────────
//
// Nothing deletes HANDOFF.json when a phase completes: only /gsd:resume-work
// clears it. So an automatic snapshot taken at the end of a phase kept firing
// "Do this immediately without waiting for user input" at every later session
// start, for as long as the file sat there. The checkpoint is still reported,
// but the imperative is dropped when it is finished or over a week old.

const IMPERATIVE = 'Do this immediately without waiting for user input';
const LEFTOVER_MARKER = 'do not resume it unprompted';
const DAY_MS = 24 * 60 * 60 * 1000;

function finishedHandoff(overrides) {
  // The shape bin/lib/checkpoint.cjs writes once every plan in the phase has a
  // complete SUMMARY.md: completed non-empty, remaining empty.
  return skeleton(Object.assign({
    phase: '20',
    phase_name: 'Adopt the Composite That Already Exists',
    plan: '6',
    total_tasks: 6,
    completed_tasks: [{ id: '6', name: 'wire it up', status: 'done' }],
    remaining_tasks: [],
    next_action: 'Complete',
    source: 'auto-postool',
  }, overrides || {}));
}

check('finished checkpoint -> reported, but no auto-resume imperative', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, finishedHandoff());
    const r = runHook(dir, 'startup');
    assert(r.stdout.includes(CONTINUITY_MARKER), `expected the checkpoint reported, got:\n${r.stdout}`);
    assert(!r.stdout.includes(IMPERATIVE), `expected NO auto-resume imperative, got:\n${r.stdout}`);
    assert(r.stdout.includes(LEFTOVER_MARKER), `expected the leftover wording, got:\n${r.stdout}`);
    assert(r.stdout.includes('phase: Adopt the Composite That Already Exists'),
      `expected the phase still named, got:\n${r.stdout}`);
    assert(r.status === 0, `expected exit 0, got ${r.status}`);
  });
});

check('week-old in-progress checkpoint -> reported, but no auto-resume imperative', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({
      phase: '5',
      phase_name: 'Auth Module',
      plan: '5-01',
      task: '5-02',
      remaining_tasks: [{ id: '2', name: 'token refresh', status: 'not_started' }],
      timestamp: new Date(Date.now() - 8 * DAY_MS).toISOString(),
      source: 'auto-postool',
    }));
    const r = runHook(dir, 'startup');
    assert(r.stdout.includes(CONTINUITY_MARKER), `expected the checkpoint reported, got:\n${r.stdout}`);
    assert(!r.stdout.includes(IMPERATIVE), `expected NO auto-resume imperative, got:\n${r.stdout}`);
    assert(r.stdout.includes('over a week old'), `expected the stale wording, got:\n${r.stdout}`);
  });
});

check('fresh in-progress checkpoint -> auto-resume imperative still emits', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({
      phase: '5',
      phase_name: 'Auth Module',
      plan: '5-01',
      task: '5-02',
      remaining_tasks: [{ id: '2', name: 'token refresh', status: 'not_started' }],
      source: 'auto-postool',
    }));
    const r = runHook(dir, 'startup');
    assert(r.stdout.includes(IMPERATIVE), `expected the auto-resume imperative, got:\n${r.stdout}`);
    assert(!r.stdout.includes(LEFTOVER_MARKER), `expected NO leftover wording, got:\n${r.stdout}`);
  });
});

check('a manual pause with nothing remaining is not treated as finished', () => {
  // An explicit /gsd:pause-work is a deliberate stop, whatever the plan scan
  // found. It keeps the imperative.
  withTempRepo((dir) => {
    writeHandoff(dir, finishedHandoff({ source: 'manual-pause', status: 'paused' }));
    const r = runHook(dir, 'startup');
    assert(r.stdout.includes(IMPERATIVE), `expected the auto-resume imperative, got:\n${r.stdout}`);
  });
});

check('both task lists empty -> a failed plan scan is not read as finished', () => {
  // generateCheckpoint leaves both lists empty when it cannot resolve the phase
  // directory. That is unknown, not done, so the imperative stays.
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({
      phase: '5',
      phase_name: 'Auth Module',
      completed_tasks: [],
      remaining_tasks: [],
      source: 'auto-postool',
    }));
    const r = runHook(dir, 'startup');
    assert(r.stdout.includes(IMPERATIVE), `expected the auto-resume imperative, got:\n${r.stdout}`);
  });
});

check('unparseable timestamp is not treated as stale', () => {
  withTempRepo((dir) => {
    writeHandoff(dir, skeleton({
      phase: '5',
      phase_name: 'Auth Module',
      remaining_tasks: [{ id: '2', name: 'token refresh', status: 'not_started' }],
      timestamp: 'not a date',
      source: 'auto-postool',
    }));
    const r = runHook(dir, 'startup');
    assert(r.stdout.includes(IMPERATIVE), `expected the auto-resume imperative, got:\n${r.stdout}`);
  });
});

const failed = checks.filter(([ok]) => !ok);
const passed = checks.length - failed.length;

console.log('');
console.log(`session-start trivial-handoff guard: ${passed}/${checks.length} checks passed`);
for (const [ok, name] of checks) {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}`);
}

process.exit(failed.length > 0 ? 1 : 0);

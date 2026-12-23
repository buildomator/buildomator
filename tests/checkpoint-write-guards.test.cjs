'use strict';

// Regression test for the writeCheckpoint() guards added to fix issue #17.
//
// writeCheckpoint() must no-op (never create files/dirs) when:
//   (a) .planning/ does not exist -- the cwd is not a GSD project
//   (b) the checkpoint data is trivial (phase:null, task:null) for an
//       automatic source (auto-postool, auto-compact)
//
// And it must still write when:
//   (c) there is an active phase/task and .planning/ exists

const fs = require('fs');
const path = require('path');
const os = require('os');
const { spawnSync } = require('child_process');

const { writeCheckpoint, parsePhaseLine } = require(path.join(__dirname, '..', 'bin', 'lib', 'checkpoint.cjs'));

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

function withTempDir(fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gsd-checkpoint-guard-test-'));
  try {
    fn(dir);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

// ── (a) No .planning/ dir -> no-op, directory must not be created ────────────

check('no-op when .planning/ does not exist (non-GSD dir)', () => {
  withTempDir((dir) => {
    const planningDir = path.join(dir, '.planning');
    assert(!fs.existsSync(planningDir), 'precondition: .planning must not exist');

    writeCheckpoint(dir, { source: 'auto-postool' });

    assert(
      !fs.existsSync(planningDir),
      '.planning/ must not be created for a non-GSD directory'
    );
    assert(
      !fs.existsSync(path.join(planningDir, 'HANDOFF.json')),
      'HANDOFF.json must not be created for a non-GSD directory'
    );
  });
});

check('no-op when .planning/ does not exist -- auto-compact source', () => {
  withTempDir((dir) => {
    writeCheckpoint(dir, { source: 'auto-compact' });
    assert(
      !fs.existsSync(path.join(dir, '.planning')),
      '.planning/ must not be created by auto-compact in a non-GSD directory'
    );
  });
});

// ── (b) Trivial checkpoint (phase:null, task:null) -> no-op for auto sources ─

check('no-op when checkpoint is trivial for auto-postool source', () => {
  withTempDir((dir) => {
    fs.mkdirSync(path.join(dir, '.planning'));
    // No STATE.md -> generateCheckpoint returns phase:null, task:null

    const handoffPath = path.join(dir, '.planning', 'HANDOFF.json');
    writeCheckpoint(dir, { source: 'auto-postool' });

    assert(
      !fs.existsSync(handoffPath),
      'HANDOFF.json must not be written for a trivial auto-postool checkpoint'
    );
  });
});

check('no-op when checkpoint is trivial for auto-compact source', () => {
  withTempDir((dir) => {
    fs.mkdirSync(path.join(dir, '.planning'));

    const handoffPath = path.join(dir, '.planning', 'HANDOFF.json');
    writeCheckpoint(dir, { source: 'auto-compact' });

    assert(
      !fs.existsSync(handoffPath),
      'HANDOFF.json must not be written for a trivial auto-compact checkpoint'
    );
  });
});

check('trivial guard does NOT block manual-pause source', () => {
  withTempDir((dir) => {
    fs.mkdirSync(path.join(dir, '.planning'));

    const handoffPath = path.join(dir, '.planning', 'HANDOFF.json');
    writeCheckpoint(dir, { source: 'manual-pause' });

    assert(
      fs.existsSync(handoffPath),
      'HANDOFF.json should be written for manual-pause even when checkpoint is trivial'
    );
    const parsed = JSON.parse(fs.readFileSync(handoffPath, 'utf-8'));
    assert(parsed.source === 'manual-pause', 'source field should be manual-pause');
  });
});

check('trivial guard preserves existing hand-authored HANDOFF.json', () => {
  withTempDir((dir) => {
    fs.mkdirSync(path.join(dir, '.planning'));

    const handoffPath = path.join(dir, '.planning', 'HANDOFF.json');
    const handAuthored = JSON.stringify({ custom: 'content', phase: '5' }, null, 2);
    fs.writeFileSync(handoffPath, handAuthored);

    writeCheckpoint(dir, { source: 'auto-postool' });

    const after = fs.readFileSync(handoffPath, 'utf-8');
    assert(
      after.trim() === handAuthored.trim(),
      'auto-postool must not overwrite an existing HANDOFF.json with a trivial skeleton'
    );
  });
});

// ── (c) .planning/ exists and source is not automatic -> writes normally ──────

check('writes HANDOFF.json when .planning/ exists and source is manual-pause', () => {
  // Guard (b) only applies to automatic sources (auto-postool, auto-compact).
  // manual-pause must always write so /gsd:pause-work works in idle projects.
  withTempDir((dir) => {
    const planningDir = path.join(dir, '.planning');
    fs.mkdirSync(planningDir);

    const handoffPath = path.join(planningDir, 'HANDOFF.json');
    writeCheckpoint(dir, { source: 'manual-pause' });

    assert(
      fs.existsSync(handoffPath),
      'HANDOFF.json should be written for manual-pause when .planning/ exists'
    );
    const parsed = JSON.parse(fs.readFileSync(handoffPath, 'utf-8'));
    assert(parsed.source === 'manual-pause', `expected source "manual-pause", got: ${parsed.source}`);
    assert(parsed.version === '1.0', `expected version "1.0", got: ${parsed.version}`);
  });
});

check('no-op for auto-postool but writes for manual-pause in same directory', () => {
  // Demonstrates that guard (b) is source-specific: auto-postool skips, manual-pause writes.
  withTempDir((dir) => {
    const planningDir = path.join(dir, '.planning');
    fs.mkdirSync(planningDir);
    const handoffPath = path.join(planningDir, 'HANDOFF.json');

    writeCheckpoint(dir, { source: 'auto-postool' });
    assert(!fs.existsSync(handoffPath), 'auto-postool must not write trivial checkpoint');

    writeCheckpoint(dir, { source: 'manual-pause' });
    assert(fs.existsSync(handoffPath), 'manual-pause must write even in idle project');
  });
});

// ── Position line as the state writer emits it ───────────────────────────────

const EM = String.fromCharCode(8212);

function writerPhaseLine(num, name) {
  // Same shape as the template in bin/lib/state.cjs: number, optional (name), dash, status.
  return `Phase: ${num}${name ? ` (${name})` : ''} ${EM} EXECUTING`;
}

function seedState(dir, phaseLine) {
  fs.mkdirSync(path.join(dir, '.planning'), { recursive: true });
  fs.writeFileSync(
    path.join(dir, '.planning', 'STATE.md'),
    `# Project State\n\n## Current Position\n\n${phaseLine}\nPlan: 1 of 3\nStatus: In progress\n`
  );
}

for (const source of ['auto-postool', 'auto-compact']) {
  check(`${source} writes a handoff for a writer-shaped position line`, () => {
    withTempDir((dir) => {
      seedState(dir, writerPhaseLine(2, 'Thin Monitoring Slice with Alerting and Watchdog'));
      writeCheckpoint(dir, { source });
      const hp = path.join(dir, '.planning', 'HANDOFF.json');
      assert(fs.existsSync(hp), `${source} must write HANDOFF.json`);
      const data = JSON.parse(fs.readFileSync(hp, 'utf8'));
      assert(String(data.phase) === '2', `phase must be 2, got ${data.phase}`);
    });
  });
}

for (const [label, line] of [
  ['idle line', 'Phase: Not started (defining requirements)'],
  ['template placeholder', 'Phase: [X] of [Y] ([Phase name])'],
]) {
  check(`auto-postool still writes nothing for ${label}`, () => {
    withTempDir((dir) => {
      seedState(dir, line);
      writeCheckpoint(dir, { source: 'auto-postool' });
      assert(!fs.existsSync(path.join(dir, '.planning', 'HANDOFF.json')), 'must not write');
    });
  });
}

// ── (c) An automatic source must not overwrite an explicit pause ─────────────
//
// Guard (b) only catches the fully-empty snapshot. When STATE.md still names a
// phase, an automatic snapshot has phase non-null and sails past (b), so before
// guard (c) it replaced a /gsd:pause-work handoff with a strictly poorer one:
// plan and task went null, blockers and human_actions_pending were emptied, and
// the hand-authored next_action and context_notes were lost.

function pausedHandoff(overrides) {
  return Object.assign({
    version: '1.0',
    timestamp: new Date().toISOString(),
    source: 'manual-pause',
    partial: false,
    phase: '2',
    phase_name: 'Thin Monitoring Slice',
    phase_dir: '.planning/phases/02',
    plan: '3',
    task: 4,
    total_tasks: 9,
    status: 'paused',
    completed_tasks: [],
    remaining_tasks: [{ id: '3', name: 'retry path' }],
    blockers: [{ description: 'a real blocker', type: 'technical', workaround: '' }],
    human_actions_pending: ['rotate the API key'],
    decisions: [],
    uncommitted_files: [],
    next_action: 'resume at task 4 of plan 3',
    context_notes: 'hand authored by the pause workflow',
  }, overrides || {});
}

function seedPaused(dir, overrides) {
  // A phase line keeps the automatic snapshot non-trivial, so guard (b) cannot
  // be what does the work in these cases. Guard (c) has to.
  seedState(dir, writerPhaseLine(2, 'Thin Monitoring Slice'));
  const hp = path.join(dir, '.planning', 'HANDOFF.json');
  fs.writeFileSync(hp, JSON.stringify(pausedHandoff(overrides), null, 2) + '\n');
  return hp;
}

for (const source of ['auto-postool', 'auto-compact']) {
  check(`${source} must not overwrite a manual-pause handoff`, () => {
    withTempDir((dir) => {
      const hp = seedPaused(dir);
      const before = fs.readFileSync(hp, 'utf8');

      writeCheckpoint(dir, { source });

      const after = JSON.parse(fs.readFileSync(hp, 'utf8'));
      assert(after.source === 'manual-pause', `source was downgraded to ${after.source}`);
      assert(after.plan === '3', `plan was downgraded to ${after.plan}`);
      assert(after.task === 4, `task was downgraded to ${after.task}`);
      assert(after.blockers.length === 1, `blockers were dropped (${after.blockers.length} left)`);
      assert(
        after.human_actions_pending.length === 1,
        'human_actions_pending was emptied'
      );
      assert(
        after.next_action === 'resume at task 4 of plan 3',
        `next_action was overwritten with: ${after.next_action}`
      );
      assert(fs.readFileSync(hp, 'utf8') === before, 'the paused handoff must be byte-identical');
    });
  });
}

check('manual-pause may overwrite an existing manual-pause handoff', () => {
  withTempDir((dir) => {
    const hp = seedPaused(dir, { next_action: 'the older pause' });

    writeCheckpoint(dir, { source: 'manual-pause' });

    const after = JSON.parse(fs.readFileSync(hp, 'utf8'));
    assert(after.source === 'manual-pause', `expected manual-pause, got ${after.source}`);
    assert(
      after.next_action !== 'the older pause',
      'a fresh pause must replace the earlier one, not be skipped by guard (c)'
    );
  });
});

check('auto-postool still overwrites an existing automatic handoff', () => {
  withTempDir((dir) => {
    const hp = seedPaused(dir, { source: 'auto-postool', next_action: 'the older snapshot' });

    writeCheckpoint(dir, { source: 'auto-postool' });

    const after = JSON.parse(fs.readFileSync(hp, 'utf8'));
    assert(after.source === 'auto-postool', `expected auto-postool, got ${after.source}`);
    assert(
      after.next_action !== 'the older snapshot',
      'guard (c) must only protect a manual pause, not every existing file'
    );
  });
});

check('a corrupt existing handoff does not block an automatic write', () => {
  // Otherwise a truncated or hand-mangled file would be permanent: nothing could
  // ever replace it, because its source can never be read.
  withTempDir((dir) => {
    seedState(dir, writerPhaseLine(2, 'Thin Monitoring Slice'));
    const hp = path.join(dir, '.planning', 'HANDOFF.json');
    fs.writeFileSync(hp, '{ "source": "manual-pause", "phase":');

    writeCheckpoint(dir, { source: 'auto-postool' });

    const after = JSON.parse(fs.readFileSync(hp, 'utf8'));
    assert(after.source === 'auto-postool', `corrupt file was not replaced (source ${after.source})`);
  });
});

check('a contentless manual pause is NOT protected, so guard (c) cannot wedge', () => {
  // Guard (b) lets a manual pause write a trivial skeleton, so one can exist
  // with no phase and no task. If guard (c) protected that, no automatic
  // checkpoint could ever replace it and the project would keep a contentless
  // handoff until the next resume. Observed for real: `bm-sdk query
  // checkpoint.clear` used to write exactly this skeleton.
  withTempDir((dir) => {
    seedState(dir, writerPhaseLine(2, 'Thin Monitoring Slice'));
    const hp = path.join(dir, '.planning', 'HANDOFF.json');
    fs.writeFileSync(hp, JSON.stringify(pausedHandoff({
      phase: null, task: null, plan: null, next_action: null,
    }), null, 2) + '\n');

    writeCheckpoint(dir, { source: 'auto-postool' });

    const after = JSON.parse(fs.readFileSync(hp, 'utf8'));
    assert(
      after.source === 'auto-postool',
      'an automatic checkpoint must be able to replace a positionless manual pause'
    );
    assert(String(after.phase) === '2', `expected the real phase, got ${after.phase}`);
  });
});

// ── (d) An automatic source must not write a finished snapshot ───────────────
//
// Nothing removes HANDOFF.json when a phase completes, so a finished snapshot
// used to sit there and greet every later session as live work.

function seedFinishedPhase(dir) {
  seedState(dir, writerPhaseLine(2, 'Thin Monitoring Slice'));
  const phaseDir = path.join(dir, '.planning', 'phases', '02-thin-monitoring-slice');
  fs.mkdirSync(phaseDir, { recursive: true });
  // One plan with a complete summary: the scan finds a plan and nothing remains.
  fs.writeFileSync(path.join(phaseDir, '02-01-PLAN.md'), '---\nplan: 01\n---\n\n# Wire it up\n');
  fs.writeFileSync(
    path.join(phaseDir, '02-01-SUMMARY.md'),
    '---\nstatus: complete\n---\n\n# Done\n'
  );
  return phaseDir;
}

for (const source of ['auto-postool', 'auto-compact']) {
  check(`${source} writes nothing when every plan in the phase is done`, () => {
    withTempDir((dir) => {
      seedFinishedPhase(dir);
      const probe = writeCheckpoint(dir, { source });
      // Guard (d) only fires on a genuinely finished scan, so prove the scan ran.
      assert(
        probe.completed_tasks.length > 0 && probe.remaining_tasks.length === 0,
        `fixture did not produce a finished scan: ${probe.completed_tasks.length} done, ${probe.remaining_tasks.length} left`
      );
      assert(
        !fs.existsSync(path.join(dir, '.planning', 'HANDOFF.json')),
        `${source} must not create a handoff for a finished phase`
      );
    });
  });
}

check('manual-pause still writes for a finished phase', () => {
  // Pausing with nothing remaining is a deliberate stop the user asked to record.
  withTempDir((dir) => {
    seedFinishedPhase(dir);
    writeCheckpoint(dir, { source: 'manual-pause' });
    const hp = path.join(dir, '.planning', 'HANDOFF.json');
    assert(fs.existsSync(hp), 'manual-pause must still write');
    assert(JSON.parse(fs.readFileSync(hp, 'utf8')).source === 'manual-pause', 'source must be manual-pause');
  });
});

check('guard (d) does not fire when the plan scan found nothing', () => {
  // Both lists empty means the phase directory could not be resolved. That is
  // unknown, not done, so the checkpoint must still be written.
  withTempDir((dir) => {
    seedState(dir, writerPhaseLine(2, 'Thin Monitoring Slice'));
    const probe = writeCheckpoint(dir, { source: 'auto-postool' });
    assert(
      probe.completed_tasks.length === 0 && probe.remaining_tasks.length === 0,
      'fixture should have produced an unresolvable phase scan'
    );
    assert(
      fs.existsSync(path.join(dir, '.planning', 'HANDOFF.json')),
      'an unresolvable scan must not be mistaken for a finished phase'
    );
  });
});

// ── `checkpoint clear` must clear, under either spelling ────────────────────

for (const form of [['checkpoint', '--clear'], ['checkpoint', 'clear']]) {
  check(`\`${form.join(' ')}\` removes the handoff instead of writing one`, () => {
    // `bm-sdk query checkpoint.clear` has no native handler, so the SDK bridges
    // it to the CLI as `checkpoint clear`. Recognizing only the --clear flag
    // meant that call fell through and WROTE a checkpoint over the file it was
    // asked to delete. Observed for real against a 33-day-old handoff.
    withTempDir((dir) => {
      fs.mkdirSync(path.join(dir, '.planning'));
      const hp = path.join(dir, '.planning', 'HANDOFF.json');
      fs.writeFileSync(hp, JSON.stringify(pausedHandoff(), null, 2) + '\n');

      const r = spawnSync(
        process.execPath,
        [path.join(__dirname, '..', 'bin', 'bm-tools.cjs'), '--cwd', dir, ...form],
        { encoding: 'utf-8', timeout: 30000 }
      );

      assert(r.status === 0, `expected exit 0, got ${r.status}: ${r.stderr}`);
      assert(!fs.existsSync(hp), `${form.join(' ')} must delete HANDOFF.json, not rewrite it`);
    });
  });
}

check('parsePhaseLine case table', () => {
  const must = [
    [`2 (Thin Monitoring Slice with Alerting and Watchdog) ${EM} EXECUTING`, '2', 'Thin Monitoring Slice with Alerting and Watchdog'],
    ['2 (Name) - EXECUTING', '2', 'Name'],
    ['2 of 5 (thin-monitoring-slice)', '2', 'Thin Monitoring Slice'],
    ['4 - Checkpoint and Resume', '4', 'Checkpoint and Resume'],
    ['14 - Backward Compatibility', '14', 'Backward Compatibility'],
    ['04-checkpoint-and-resume', '04', 'checkpoint-and-resume'],
    ['2', '2', null],
    [`2 ${EM} COMPLETE`, '2', 'COMPLETE'],
  ];
  for (const [input, num, name] of must) {
    const r = parsePhaseLine(input);
    assert(r.number === num, `"${input}": number ${r.number} != ${num}`);
    assert(r.name === name, `"${input}": name ${r.name} != ${name}`);
  }
  for (const input of ['Not started (defining requirements)', '[X] of [Y] ([Phase name])', '', undefined]) {
    assert(parsePhaseLine(input).number === null, `"${input}" must not parse a number`);
  }
});

// ── Summary ──────────────────────────────────────────────────────────────────

const failed = checks.filter(([ok]) => !ok);
const passed = checks.length - failed.length;

console.log('');
console.log(`checkpoint write guards: ${passed}/${checks.length} checks passed`);
for (const [ok, name] of checks) {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}`);
}

process.exit(failed.length > 0 ? 1 : 0);

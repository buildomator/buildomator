/**
 * Unit tests for STATE.md mutation handlers.
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, readFile, rm, mkdir, utimes, stat, chmod } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { existsSync } from 'node:fs';

// ─── Helpers (internal) ─────────────────────────────────────────────────────

/** Minimal STATE.md for testing. */
const MINIMAL_STATE = `---
gsd_state_version: 1.0
milestone: v3.0
milestone_name: SDK-First Migration
status: executing
---

# Project State

## Project Reference

**Core value:** Test project

## Current Position

Phase: 10 (Read-Only Queries) — EXECUTING
Plan: 2 of 3
Status: Executing Phase 10
Last activity: 2026-04-08 -- Phase 10 execution started

Progress: [░░░░░░░░░░] 50%

## Performance Metrics

**Velocity:**

| Phase | Duration | Tasks | Files |
|-------|----------|-------|-------|

## Accumulated Context

### Decisions

None yet.

### Pending Todos

None yet.

### Blockers/Concerns

None yet.

## Session Continuity

Last session: 2026-04-07T10:00:00.000Z
Stopped at: Completed 10-02-PLAN.md
Resume file: None
`;

/** Create a minimal .planning directory for testing. */
async function setupTestProject(tmpDir: string, stateContent?: string): Promise<string> {
  const planningDir = join(tmpDir, '.planning');
  await mkdir(planningDir, { recursive: true });
  await mkdir(join(planningDir, 'phases'), { recursive: true });
  await writeFile(join(planningDir, 'STATE.md'), stateContent || MINIMAL_STATE, 'utf-8');
  // Minimal ROADMAP.md for buildStateFrontmatter
  await writeFile(join(planningDir, 'ROADMAP.md'), '# Roadmap\n\n## Current Milestone: v3.0 SDK-First Migration\n\n### Phase 10: Read-Only Queries\n\nGoal: Port queries.\n', 'utf-8');
  await writeFile(join(planningDir, 'config.json'), '{"model_profile":"balanced"}', 'utf-8');
  return tmpDir;
}

// ─── Import tests ───────────────────────────────────────────────────────────

describe('state-mutation imports', () => {
  it('exports stateUpdate handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateUpdate).toBe('function');
  });

  it('exports statePatch handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.statePatch).toBe('function');
  });

  it('exports stateBeginPhase handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateBeginPhase).toBe('function');
  });

  it('exports stateAdvancePlan handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateAdvancePlan).toBe('function');
  });

  it('exports stateRecordMetric handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateRecordMetric).toBe('function');
  });

  it('exports stateUpdateProgress handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateUpdateProgress).toBe('function');
  });

  it('exports stateAddDecision handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateAddDecision).toBe('function');
  });

  it('exports stateAddBlocker handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateAddBlocker).toBe('function');
  });

  it('exports stateResolveBlocker handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateResolveBlocker).toBe('function');
  });

  it('exports stateRecordSession handler', async () => {
    const mod = await import('./state-mutation.js');
    expect(typeof mod.stateRecordSession).toBe('function');
  });
});

// ─── stateReplaceField ──────────────────────────────────────────────────────

describe('stateReplaceField', () => {
  it('replaces bold format field', async () => {
    const { stateReplaceField } = await import('./state-mutation.js');
    const content = '**Status:** executing\n**Plan:** 1';
    const result = stateReplaceField(content, 'Status', 'done');
    expect(result).toContain('**Status:** done');
  });

  it('replaces plain format field', async () => {
    const { stateReplaceField } = await import('./state-mutation.js');
    const content = 'Status: executing\nPlan: 1';
    const result = stateReplaceField(content, 'Status', 'done');
    expect(result).toContain('Status: done');
  });

  it('returns null when field not found', async () => {
    const { stateReplaceField } = await import('./state-mutation.js');
    const result = stateReplaceField('no fields here', 'Missing', 'value');
    expect(result).toBeNull();
  });

  it('is case-insensitive', async () => {
    const { stateReplaceField } = await import('./state-mutation.js');
    const content = '**status:** executing';
    const result = stateReplaceField(content, 'Status', 'done');
    expect(result).toContain('done');
  });
});

// ─── stateUpdateProgress: zero-plan no-op ────────────────────────────────────

describe('stateUpdateProgress zero-plan no-op', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-updprog-'));
    await mkdir(join(tmpDir, '.planning', 'phases'), { recursive: true });
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  async function writeState(progressLine: string): Promise<void> {
    await writeFile(join(tmpDir, '.planning', 'STATE.md'),
      `---\ngsd_state_version: 1.0\nmilestone: v1.0\n---\n\n# Project State\n\n## Current Position\n\nProgress: ${progressLine}\n`, 'utf-8');
  }

  it('A-1: leaves a shipped 100% Progress line unchanged when zero plans exist', async () => {
    const { stateUpdateProgress } = await import('./state-mutation.js');
    await writeState('[██████████] 100%');
    const before = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    const result = await stateUpdateProgress([], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.updated).toBe(false);
    const after = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(after).toBe(before);
  });

  it('A-2: rewrites Progress to 50% with 2 plans and 1 paired summary', async () => {
    const { stateUpdateProgress } = await import('./state-mutation.js');
    await writeState('[░░░░░░░░░░] 0%');
    const pd = join(tmpDir, '.planning', 'phases', '01-x');
    await mkdir(pd, { recursive: true });
    await writeFile(join(pd, '01-01-PLAN.md'), 'plan', 'utf-8');
    await writeFile(join(pd, '01-02-PLAN.md'), 'plan', 'utf-8');
    await writeFile(join(pd, '01-01-SUMMARY.md'), 'summary', 'utf-8');
    await stateUpdateProgress([], tmpDir);
    const after = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(after).toMatch(/Progress:.*\b50%/);
  });
});

// ─── write only what you parsed ──────────────────────────────────────────────

describe('write only what you parsed', () => {
  let tmpDir: string;
  const PINNED = new Date('2000-01-01T00:00:00Z');
  const FM = '---\n'
    + 'gsd_state_version: 1.0\n'
    + 'milestone: v1.0\n'
    + 'progress:\n'
    + '  total_phases: 30\n'
    + '  completed_plans: 5\n'
    + '---\n\n'
    + '# Project State\n\n'
    + '## Current Position\n\n';

  const sp = () => join(tmpDir, '.planning', 'STATE.md');

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-writeonly-'));
    await mkdir(join(tmpDir, '.planning', 'phases'), { recursive: true });
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  async function pin(): Promise<number> {
    await utimes(sp(), PINNED, PINNED);
    return (await stat(sp())).mtimeMs;
  }

  async function mtimeOf(): Promise<number> {
    return (await stat(sp())).mtimeMs;
  }

  async function seedPlans(): Promise<void> {
    const pd = join(tmpDir, '.planning', 'phases', '01-x');
    await mkdir(pd, { recursive: true });
    await writeFile(join(pd, '01-01-PLAN.md'), 'plan', 'utf-8');
    await writeFile(join(pd, '01-02-PLAN.md'), 'plan', 'utf-8');
    await writeFile(join(pd, '01-01-SUMMARY.md'), 'summary', 'utf-8');
  }

  it('advance-plan on an unparseable STATE.md reports the error and never writes', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');
    await writeFile(sp(), `${FM}Phase: 3\nStatus: Executing\n\nProgress: [░░░░░░░░░░] 0%\n`, 'utf-8');
    const before = await readFile(sp(), 'utf-8');
    const m = await pin();
    const result = await stateAdvancePlan([], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(String(data.error)).toMatch(/Cannot parse/);
    expect(await readFile(sp(), 'utf-8')).toBe(before);
    expect(await mtimeOf()).toBe(m);
  });

  it('update-progress rewrites the body line while frontmatter progress survives', async () => {
    const { stateUpdateProgress } = await import('./state-mutation.js');
    await writeFile(sp(), `${FM}Phase: 3\nStatus: Executing\n\nProgress: [░░░░░░░░░░] 0%\n`, 'utf-8');
    await seedPlans();
    await stateUpdateProgress([], tmpDir);
    const after = await readFile(sp(), 'utf-8');
    expect(after).toMatch(/^Progress:.*50%/m);
    expect(after).toMatch(/^  total_phases: \d+$/m);
  });

  it('update-progress with a frontmatter-only Progress key is a byte-identical no-op', async () => {
    const { stateUpdateProgress } = await import('./state-mutation.js');
    await writeFile(sp(), `${FM}Phase: 3\nStatus: Executing\n`, 'utf-8');
    await seedPlans();
    const before = await readFile(sp(), 'utf-8');
    const m = await pin();
    const result = await stateUpdateProgress([], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.updated).toBe(false);
    expect(String(data.reason)).toMatch(/Progress field not found/);
    expect(await readFile(sp(), 'utf-8')).toBe(before);
    expect(await mtimeOf()).toBe(m);
  });
});

// ─── unreadable STATE.md is never overwritten ──────────────────────────────

// A read failure other than ENOENT (EACCES, EMFILE, EIO...) must not be treated
// as an empty file: the handler would rebuild bare frontmatter and write it over
// the real STATE.md. A write-only file (0o200) makes the read fail with EACCES
// while a write would still succeed, which is exactly the destructive case.
const canMakeUnreadable = process.platform !== 'win32'
  && !(typeof process.getuid === 'function' && process.getuid() === 0);

describe.skipIf(!canMakeUnreadable)('unreadable STATE.md is never overwritten', () => {
  let tmpDir: string;
  const sp = () => join(tmpDir, '.planning', 'STATE.md');

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-unreadable-'));
    await setupTestProject(tmpDir);
    await chmod(sp(), 0o200);
  });

  afterEach(async () => {
    await chmod(sp(), 0o600).catch(() => {});
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('state.begin-phase rethrows the read error and leaves the file intact', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');
    await expect(
      stateBeginPhase(['--phase', '11', '--name', 'Next', '--plans', '2'], tmpDir),
    ).rejects.toMatchObject({ code: 'EACCES' });
    await chmod(sp(), 0o600);
    expect(await readFile(sp(), 'utf-8')).toBe(MINIMAL_STATE);
  });

  it('readModifyWriteStateMdFull rethrows the read error and leaves the file intact', async () => {
    const { readModifyWriteStateMdFull } = await import('./state-mutation.js');
    await expect(
      readModifyWriteStateMdFull(tmpDir, (content) => `${content}\nappended\n`),
    ).rejects.toMatchObject({ code: 'EACCES' });
    await chmod(sp(), 0o600);
    expect(await readFile(sp(), 'utf-8')).toBe(MINIMAL_STATE);
  });

  it('a missing STATE.md is still treated as empty', async () => {
    const { readModifyWriteStateMdFull } = await import('./state-mutation.js');
    await rm(sp());
    await readModifyWriteStateMdFull(tmpDir, (content) => `${content}# Project State\n`);
    expect(await readFile(sp(), 'utf-8')).toContain('# Project State');
  });
});

// ─── acquireStateLock / releaseStateLock ─────────────────────────────────────

describe('acquireStateLock / releaseStateLock', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-lock-'));
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('creates and removes lockfile', async () => {
    const { acquireStateLock, releaseStateLock } = await import('./state-mutation.js');
    const statePath = join(tmpDir, 'STATE.md');
    await writeFile(statePath, 'test', 'utf-8');

    const lockPath = await acquireStateLock(statePath);
    expect(existsSync(lockPath)).toBe(true);

    await releaseStateLock(lockPath);
    expect(existsSync(lockPath)).toBe(false);
  });

  it('tracks lockPath in _heldStateLocks on acquire and removes on release', async () => {
    const { acquireStateLock, releaseStateLock, _heldStateLocks } = await import('./state-mutation.js');
    const statePath = join(tmpDir, 'STATE.md');
    await writeFile(statePath, 'test', 'utf-8');

    const lockPath = await acquireStateLock(statePath);
    expect(_heldStateLocks.has(lockPath)).toBe(true);

    await releaseStateLock(lockPath);
    expect(_heldStateLocks.has(lockPath)).toBe(false);
  });

  it('returns lockPath on non-EEXIST errors instead of throwing', async () => {
    // Simulate a non-EEXIST error by using a path in a non-existent directory
    // This triggers ENOENT (not EEXIST), which should return lockPath gracefully
    const { acquireStateLock } = await import('./state-mutation.js');
    const badPath = join(tmpDir, 'nonexistent-dir', 'subdir', 'STATE.md');

    // Should NOT throw — should return lockPath gracefully
    const lockPath = await acquireStateLock(badPath);
    expect(lockPath).toBe(badPath + '.lock');
  });
});

// ─── stateUpdate ────────────────────────────────────────────────────────────

describe('stateUpdate', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-update-'));
    await setupTestProject(tmpDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('updates a single field and round-trips through stateLoad', async () => {
    const { stateUpdate } = await import('./state-mutation.js');
    const { stateJson } = await import('./state.js');

    const result = await stateUpdate(['Status', 'Phase complete'], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.updated).toBe(true);

    // Verify round-trip
    const loaded = await stateJson([], tmpDir);
    const loadedData = loaded.data as Record<string, unknown>;
    // Status gets normalized by buildStateFrontmatter
    expect(loadedData.status).toBeTruthy();
  });

  it('returns updated false when field not found', async () => {
    const { stateUpdate } = await import('./state-mutation.js');

    const result = await stateUpdate(['NonExistentField', 'value'], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.updated).toBe(false);
  });

  it('preserves curated progress frontmatter during body-only updates', async () => {
    const stateContent = `---
gsd_state_version: 1.0
milestone: v3.0
milestone_name: SDK-First Migration
status: executing
progress:
  total_phases: 12
  completed_phases: 6
  total_plans: 22
  completed_plans: 22
  percent: 50
---

# Project State

## Current Position

Status: Executing
Last Activity: 2026-01-01
Progress: [█████░░░░░] 50%
`;
    await setupTestProject(tmpDir, stateContent);

    const { stateUpdate } = await import('./state-mutation.js');
    const { stateJson } = await import('./state.js');

    const result = await stateUpdate(['Last Activity', '2026-05-07'], tmpDir);
    expect((result.data as Record<string, unknown>).updated).toBe(true);

    const loaded = await stateJson([], tmpDir);
    const progress = (loaded.data as Record<string, unknown>).progress as Record<string, unknown>;
    expect(Number(progress.total_phases)).toBe(12);
    expect(Number(progress.completed_phases)).toBe(6);
    expect(Number(progress.total_plans)).toBe(22);
    expect(Number(progress.completed_plans)).toBe(22);
    expect(Number(progress.percent)).toBe(50);

    const after = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(after).toContain('Last Activity: 2026-05-07');
  });

  it('resyncs progress frontmatter when updating the Progress body field', async () => {
    const stateContent = `---
gsd_state_version: 1.0
milestone: v3.0
milestone_name: SDK-First Migration
status: executing
progress:
  total_phases: 12
  completed_phases: 6
  total_plans: 22
  completed_plans: 22
  percent: 50
---

# Project State

## Current Position

Status: Executing
Progress: [█████░░░░░] 50%
`;
    await setupTestProject(tmpDir, stateContent);
    await rm(join(tmpDir, '.planning', 'ROADMAP.md'), { force: true });

    const { stateUpdate } = await import('./state-mutation.js');
    await stateUpdate(['Progress', '[████████░░] 80%'], tmpDir);

    const after = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    const progress = fm.progress as Record<string, unknown>;
    expect(Number(progress.percent)).toBe(80);
  });

  it('syncs full-file workstream STATE.md frontmatter from the selected workstream', async () => {
    const planningDir = join(tmpDir, '.planning');
    const wsDir = join(planningDir, 'workstreams', 'feature');
    await mkdir(join(wsDir, 'phases'), { recursive: true });

    await writeFile(
      join(planningDir, 'STATE.md'),
      [
        '---',
        'milestone: v0.1',
        'milestone_name: Root Milestone',
        '---',
        '',
        '# Root State',
        '',
        'Status: Root',
        '',
      ].join('\n'),
      'utf-8',
    );
    await writeFile(join(planningDir, 'ROADMAP.md'), '# Roadmap\n\n## v0.1 Root Milestone\n', 'utf-8');
    await writeFile(
      join(wsDir, 'STATE.md'),
      [
        '---',
        'milestone: v2.0',
        'milestone_name: Feature Milestone',
        '---',
        '',
        '# Workstream State',
        '',
        'Status: Executing',
        '',
      ].join('\n'),
      'utf-8',
    );
    await writeFile(join(wsDir, 'ROADMAP.md'), '# Roadmap\n\n## v2.0 Feature Milestone\n', 'utf-8');

    const { readModifyWriteStateMdFull } = await import('./state-mutation.js');
    await readModifyWriteStateMdFull(tmpDir, content => content.replace('Status: Executing', 'Status: Complete'), 'feature');

    const after = await readFile(join(wsDir, 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    expect(fm.milestone).toBe('v2.0');
    expect(fm.milestone_name).toBe('Feature Milestone');
    expect(fm.status).toBe('completed');
  });

  it('throws on missing args', async () => {
    const { stateUpdate } = await import('./state-mutation.js');

    await expect(stateUpdate([], tmpDir)).rejects.toThrow(/field and value required/);
  });
});

// ─── statePatch ─────────────────────────────────────────────────────────────

describe('statePatch', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-patch-'));
    await setupTestProject(tmpDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('updates multiple fields in one lock cycle', async () => {
    const { statePatch } = await import('./state-mutation.js');

    const patches = JSON.stringify({ Status: 'done', Progress: '100%' });
    const result = await statePatch([patches], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect((data.updated as string[]).length).toBeGreaterThan(0);

    // Verify file was updated
    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('done');
  });

  it('preserves curated progress frontmatter when patching body-only fields', async () => {
    const stateContent = `---
gsd_state_version: 1.0
milestone: v3.0
milestone_name: SDK-First Migration
status: executing
progress:
  total_phases: 12
  completed_phases: 6
  total_plans: 22
  completed_plans: 22
  percent: 50
---

# Project State

## Current Position

Status: Executing
Last Activity: 2026-01-01
Progress: [█████░░░░░] 50%
`;
    await setupTestProject(tmpDir, stateContent);

    const { statePatch } = await import('./state-mutation.js');
    await statePatch([JSON.stringify({ 'Last Activity': '2026-05-07' })], tmpDir);

    const after = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    const progress = fm.progress as Record<string, unknown>;
    expect(Number(progress.total_phases)).toBe(12);
    expect(Number(progress.completed_phases)).toBe(6);
    expect(Number(progress.total_plans)).toBe(22);
    expect(Number(progress.completed_plans)).toBe(22);
    expect(Number(progress.percent)).toBe(50);
    expect(after).toContain('Last Activity: 2026-05-07');
  });
});

// ─── stateBeginPhase ────────────────────────────────────────────────────────

describe('stateBeginPhase', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-begin-'));
    await setupTestProject(tmpDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('sets all expected fields', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');

    const result = await stateBeginPhase(['11', 'State Mutations', '3'], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.phase).toBe('11');

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Executing Phase 11');
    expect(content).toContain('State Mutations');
  });

  // ─── Bug #2420: flag-form args not parsed ────────────────────────────
  it('bug-2420: parses --phase/--name/--plans flag-form args correctly', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');

    // This is how execute-phase.md calls it: flag form
    const result = await stateBeginPhase(
      ['--phase', '99', '--name', 'probe-test', '--plans', '1'],
      tmpDir
    );
    const data = result.data as Record<string, unknown>;

    // Must return the actual values, not the flag names
    expect(data.phase).toBe('99');
    expect(data.phase_name).toBe('probe-test');
    expect(data.plan_count).toBe(1);

    // STATE.md must contain clean output, not literal "--phase"
    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).not.toContain('--phase');
    expect(content).not.toContain('--name');
    expect(content).not.toContain('--plans');
    expect(content).toContain('Executing Phase 99');
    expect(content).toContain('probe-test');
  });

  it('bug-2420: positional args still work after flag-parsing fix', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');

    const result = await stateBeginPhase(['42', 'Positional Test', '5'], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.phase).toBe('42');
    expect(data.phase_name).toBe('Positional Test');
    expect(data.plan_count).toBe(5);
  });

  it('bug-2420: flag parser throws when a flag value is missing (next token is a flag)', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');

    // --phase has no value — next token is --name, which is itself a flag.
    await expect(
      stateBeginPhase(['--phase', '--name', 'Title', '--plans', '1'], tmpDir)
    ).rejects.toThrow('missing value for --phase');
  });

  it('bug-2420: flag parser throws when a flag is last token with no value', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');

    await expect(
      stateBeginPhase(['--name', 'Title', '--plans', '1', '--phase'], tmpDir)
    ).rejects.toThrow('missing value for --phase');
  });

  it('does not treat argv after named flags as positional name/plans', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');

    const result = await stateBeginPhase(['--phase', '2', '--plans', '3'], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.phase).toBe('2');
    expect(data.phase_name).toBeFalsy();
    expect(data.plan_count).toBe(3);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Plan: 1 of 3');
  });

  it('preserves literal dollar amounts in Current Position body', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');
    const withBudget = MINIMAL_STATE.replace(
      'Last activity: 2026-04-08 -- Phase 10 execution started',
      'Last activity: 2026-04-08 -- Phase 10 execution started\nBudget: $2,500 max test',
    );
    await setupTestProject(tmpDir, withBudget);

    await stateBeginPhase(['11', 'State Mutations', '3'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Budget: $2,500 max test');
    expect((content.match(/^Budget:/gm) || []).length).toBe(1);
  });

  const WRAPPED_FOCUS_STATE = `---
gsd_state_version: 1.0
milestone: v3.0
status: executing
---

# Project State

**Current focus:** old focus line one
wrapped continuation line two

## Current Position

Phase: 6
Plan: 1 of 3
Status: Paused

Progress: [..........] 0%
`;

  async function seedGapPhase(): Promise<void> {
    const pd = join(tmpDir, '.planning', 'phases', '07-gap');
    await mkdir(pd, { recursive: true });
    for (const n of ['01', '02', '03']) {
      await writeFile(join(pd, `07-${n}-PLAN.md`), 'plan', 'utf-8');
    }
    // Plan 01 and 03 are summarized; 02 is the gap.
    await writeFile(join(pd, '07-01-SUMMARY.md'), 'summary', 'utf-8');
    await writeFile(join(pd, '07-03-SUMMARY.md'), 'summary', 'utf-8');
  }

  it('replaces a wrapped Current focus value whole (#4945)', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');
    await setupTestProject(tmpDir, WRAPPED_FOCUS_STATE);
    await seedGapPhase();

    await stateBeginPhase(['--phase', '7', '--name', 'Gap Phase', '--plans', '3'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('**Current focus:** Phase 7: Gap Phase');
    expect(content).not.toContain('wrapped continuation line two');
  });

  it('gap-closure re-entry resumes at the first unfinished plan, not plan 1 (#4945)', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');
    await setupTestProject(tmpDir, WRAPPED_FOCUS_STATE);
    await seedGapPhase();

    await stateBeginPhase(['--phase', '7', '--name', 'Gap Phase', '--plans', '3'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Plan: 2 of 3');
  });

  it('writes the live lines and leaves a fenced example byte-identical (#5460)', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');
    const fence = '```';
    const example = [
      'Status: Not started',
      'Phase: 9 (Example) -- READY',
      'Plan: 9 of 9',
      'Last activity: 2020-01-01 -- example',
      '**Current focus:** Example focus',
    ].join('\n');
    await setupTestProject(tmpDir, [
      '# Project State', '', fence, example, fence, '',
      '**Current focus:** Phase 2: Old', '', '## Current Position', '',
      'Phase: 2 (Old) -- READY', 'Plan: 1 of 1', 'Status: Ready to execute',
      'Last activity: 2024-01-01 -- old', '',
    ].join('\n'));

    await stateBeginPhase(['--phase', '3', '--name', 'Build', '--plans', '2'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain(`${fence}\n${example}\n${fence}`);
    expect(content).toMatch(/^\*\*Current focus:\*\* Phase 3: Build$/m);
    expect(content).toMatch(/^Status: Executing Phase 3$/m);
    expect(content).toMatch(/^Plan: 1 of 2$/m);
  });

  it('keeps the next field after a U+2028 inside a wrapped Current focus value (#5460)', async () => {
    const { stateBeginPhase } = await import('./state-mutation.js');
    await setupTestProject(tmpDir,
      '# State\n\n**Current focus:** Phase 2: wrapped\u2028**Stopped at:** x\n\n## Current Position\n\nStatus: Ready\n');

    await stateBeginPhase(['--phase', '3', '--name', 'Build', '--plans', '2'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('**Stopped at:** x');
    expect(content).toContain('**Current focus:** Phase 3: Build');
  });
});

// ─── stateAdvancePlan ───────────────────────────────────────────────────────

describe('stateAdvancePlan', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-advance-'));
    await setupTestProject(tmpDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('increments plan counter', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');

    const result = await stateAdvancePlan([], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.advanced).toBe(true);
    expect(data.current_plan).toBe(3);
  });

  it('keeps literal dollar amounts stable after multiple updates', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');
    const withBudget = MINIMAL_STATE.replace(
      'Last activity: 2026-04-08 -- Phase 10 execution started',
      'Last activity: 2026-04-08 -- Phase 10 execution started\nBudget: $2,500 max test',
    ).replace('Plan: 2 of 3', 'Plan: 1 of 20');
    await setupTestProject(tmpDir, withBudget);

    for (let i = 0; i < 8; i += 1) {
      await stateAdvancePlan([], tmpDir);
    }

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Budget: $2,500 max test');
    expect((content.match(/^Budget:/gm) || []).length).toBe(1);
  });

  // Issue #9 (v2.45.0): preservation of executor-authored Status / Last Activity.

  it('#9: preserves executor-authored Status with rich context (does not clobber with template default)', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');
    const richStatus = 'Plan 10-02 (Pre-Copy gate) execution complete; gate-sign pending operator merge of five PRs across two repos';
    const withRichStatus = MINIMAL_STATE.replace(
      'Status: Executing Phase 10',
      `Status: ${richStatus}`,
    );
    await setupTestProject(tmpDir, withRichStatus);

    await stateAdvancePlan([], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    // The rich Status should be preserved, NOT clobbered with "Ready to execute"
    expect(content).toContain(`Status: ${richStatus}`);
    expect(content).not.toContain('Status: Ready to execute');
  });

  it('#9: overwrites template-default Status when current value matches a known default', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');
    const withTemplateStatus = MINIMAL_STATE.replace(
      'Status: Executing Phase 10',
      'Status: Ready to execute',
    );
    await setupTestProject(tmpDir, withTemplateStatus);

    await stateAdvancePlan([], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    // Template default → overwritten (handler's own past output is overridable)
    expect(content).toContain('Status: Ready to execute');
  });

  it('#9: preserves executor-authored Last activity with descriptive suffix', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');
    const richActivity = '2026-04-08 -- Plan 10-02 execution complete with operator-sign pending';
    const withRichActivity = MINIMAL_STATE.replace(
      'Last activity: 2026-04-08 -- Phase 10 execution started',
      `Last activity: ${richActivity}`,
    );
    await setupTestProject(tmpDir, withRichActivity);

    await stateAdvancePlan([], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    // The descriptive Last activity should be preserved
    expect(content).toContain(richActivity);
  });

  it('#9: overwrites bare-date Last activity (template default for the handler)', async () => {
    const { stateAdvancePlan } = await import('./state-mutation.js');
    const withBareDate = MINIMAL_STATE.replace(
      'Last activity: 2026-04-08 -- Phase 10 execution started',
      'Last activity: 2026-04-08',
    );
    await setupTestProject(tmpDir, withBareDate);

    await stateAdvancePlan([], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    // Bare ISO date matches the handler's own output pattern; overwritable
    const today = new Date().toISOString().split('T')[0];
    expect(content).toContain(`Last activity: ${today}`);
    expect(content).not.toContain('Last activity: 2026-04-08\n');
  });
});

// ─── stateAddDecision ───────────────────────────────────────────────────────

describe('stateAddDecision', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-decision-'));
    await setupTestProject(tmpDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('appends decision and removes placeholder', async () => {
    const { stateAddDecision } = await import('./state-mutation.js');

    const result = await stateAddDecision(
      ['--phase', '10', '--summary', 'Use lockfile atomicity'],
      tmpDir,
    );
    const data = result.data as Record<string, unknown>;
    expect(data.added).toBe(true);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Use lockfile atomicity');
    // Verify "None yet." was removed from the Decisions section specifically
    const decisionsMatch = content.match(/###?\s*Decisions\s*\n([\s\S]*?)(?=\n###?|\n##[^#]|$)/i);
    expect(decisionsMatch).not.toBeNull();
    expect(decisionsMatch![1]).not.toContain('None yet.');
  });
});

// ─── stateAddRoadmapEvolution (bug #2662) ──────────────────────────────────

describe('stateAddRoadmapEvolution', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-evo-'));
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('creates the Roadmap Evolution subsection when missing and appends the entry', async () => {
    await setupTestProject(tmpDir); // MINIMAL_STATE has no Roadmap Evolution.
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');

    const result = await stateAddRoadmapEvolution(
      ['--phase', '72.1', '--action', 'inserted', '--after', '72',
       '--note', 'Fix critical auth bug', '--urgent'],
      tmpDir,
    );
    const data = result.data as Record<string, unknown>;
    expect(data.added).toBe(true);
    expect(data.entry).toBe('- Phase 72.1 inserted after Phase 72: Fix critical auth bug (URGENT)');

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('### Roadmap Evolution');
    expect(content).toContain('- Phase 72.1 inserted after Phase 72: Fix critical auth bug (URGENT)');
    // Subsection sits under Accumulated Context.
    const idxAccum = content.indexOf('## Accumulated Context');
    const idxEvo = content.indexOf('### Roadmap Evolution');
    expect(idxAccum).toBeGreaterThan(-1);
    expect(idxEvo).toBeGreaterThan(idxAccum);
  });

  it('appends to an existing Roadmap Evolution subsection preserving prior entries', async () => {
    const stateWithEvo = `---
gsd_state_version: 1.0
milestone: v3.0
milestone_name: SDK-First Migration
status: executing
---

# Project State

## Current Position

Phase: 10 — EXECUTING

## Accumulated Context

### Decisions

None yet.

### Roadmap Evolution

- Phase 5 added: Baseline work
- Phase 6 added: Follow-up

## Session Continuity

Last session: 2026-04-07T10:00:00.000Z
`;
    await setupTestProject(tmpDir, stateWithEvo);
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');

    const result = await stateAddRoadmapEvolution(
      ['--phase', '72.1', '--action', 'inserted', '--after', '72', '--note', 'Urgent fix', '--urgent'],
      tmpDir,
    );
    expect((result.data as Record<string, unknown>).added).toBe(true);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('- Phase 5 added: Baseline work');
    expect(content).toContain('- Phase 6 added: Follow-up');
    expect(content).toContain('- Phase 72.1 inserted after Phase 72: Urgent fix (URGENT)');

    // Order preserved: existing entries come before the new one.
    const idx5 = content.indexOf('Phase 5 added');
    const idx6 = content.indexOf('Phase 6 added');
    const idxNew = content.indexOf('Phase 72.1 inserted');
    expect(idx5).toBeLessThan(idx6);
    expect(idx6).toBeLessThan(idxNew);
  });

  it('dedupes exact-match entries and reports reason=duplicate', async () => {
    await setupTestProject(tmpDir);
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');

    const argv = ['--phase', '72.1', '--action', 'inserted', '--after', '72', '--note', 'Fix X', '--urgent'];

    const first = await stateAddRoadmapEvolution(argv, tmpDir);
    expect((first.data as Record<string, unknown>).added).toBe(true);

    const second = await stateAddRoadmapEvolution(argv, tmpDir);
    const data = second.data as Record<string, unknown>;
    expect(data.added).toBe(false);
    expect(data.reason).toBe('duplicate');

    // Entry appears exactly once.
    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    const matches = content.match(/Phase 72\.1 inserted after Phase 72: Fix X \(URGENT\)/g) || [];
    expect(matches.length).toBe(1);
  });

  it('is idempotent: calling twice with same input leaves a single entry', async () => {
    await setupTestProject(tmpDir);
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');
    const argv = ['--phase', '9', '--action', 'added', '--note', 'new work'];

    await stateAddRoadmapEvolution(argv, tmpDir);
    await stateAddRoadmapEvolution(argv, tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    const matches = content.match(/Phase 9 added: new work/g) || [];
    expect(matches.length).toBe(1);
  });

  it('throws GSDError(Validation) when phase is missing', async () => {
    await setupTestProject(tmpDir);
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');
    const { GSDError, ErrorClassification } = await import('../errors.js');

    await expect(stateAddRoadmapEvolution(
      ['--action', 'inserted'],
      tmpDir,
    )).rejects.toSatisfy((err: unknown) => {
      return err instanceof GSDError && err.classification === ErrorClassification.Validation;
    });
  });

  it('throws GSDError(Validation) when action is missing', async () => {
    await setupTestProject(tmpDir);
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');
    const { GSDError, ErrorClassification } = await import('../errors.js');

    await expect(stateAddRoadmapEvolution(
      ['--phase', '72.1'],
      tmpDir,
    )).rejects.toSatisfy((err: unknown) => {
      return err instanceof GSDError && err.classification === ErrorClassification.Validation;
    });
  });

  it('throws GSDError(Validation) on invalid action', async () => {
    await setupTestProject(tmpDir);
    const { stateAddRoadmapEvolution } = await import('./state-mutation.js');
    const { GSDError, ErrorClassification } = await import('../errors.js');

    await expect(stateAddRoadmapEvolution(
      ['--phase', '72.1', '--action', 'frobnicated'],
      tmpDir,
    )).rejects.toSatisfy((err: unknown) => {
      return err instanceof GSDError && err.classification === ErrorClassification.Validation;
    });
  });
});

// ─── stateRecordSession ─────────────────────────────────────────────────────

describe('stateRecordSession', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-session-'));
    await setupTestProject(tmpDir);
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('updates session fields', async () => {
    const { stateRecordSession } = await import('./state-mutation.js');

    const result = await stateRecordSession(
      ['--stopped-at', 'Completed 11-01-PLAN.md', '--resume-file', 'None'],
      tmpDir,
    );
    const data = result.data as Record<string, unknown>;
    expect(data.recorded).toBe(true);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Completed 11-01-PLAN.md');
  });

  // Issue #9 (v2.45.0): no more `?? 'None'` default. When --resume-file is not
  // passed, the existing Resume File pointer (set by the executor pointing at a
  // SUMMARY.md) must be preserved, not clobbered with the literal string 'None'.

  it('#9: preserves existing Resume File when --resume-file is NOT passed', async () => {
    const { stateRecordSession } = await import('./state-mutation.js');
    // Replace the MINIMAL_STATE template's `Resume file: None` line with an executor-set pointer
    const withResume = MINIMAL_STATE.replace(
      'Resume file: None',
      'Resume file: .planning/phases/00-cleanup-platform-scaffold/00-02-SUMMARY.md',
    );
    await setupTestProject(tmpDir, withResume);

    // Call WITHOUT --resume-file. Previously this clobbered with 'None'.
    await stateRecordSession([], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Resume file: .planning/phases/00-cleanup-platform-scaffold/00-02-SUMMARY.md');
    expect(content).not.toContain('Resume file: None');
  });

  it('#9: overwrites Resume File when --resume-file IS passed (caller authority)', async () => {
    const { stateRecordSession } = await import('./state-mutation.js');
    const withResume = MINIMAL_STATE.replace(
      'Resume file: None',
      'Resume file: old-pointer.md',
    );
    await setupTestProject(tmpDir, withResume);

    await stateRecordSession(['--resume-file', 'new-pointer.md'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Resume file: new-pointer.md');
    expect(content).not.toContain('Resume file: old-pointer.md');
  });

  it('#9: preserves existing Resume File when --resume-file is omitted (no clobber to None)', async () => {
    const { stateRecordSession } = await import('./state-mutation.js');
    const withResume = MINIMAL_STATE.replace(
      'Resume file: None',
      'Resume file: phases/00/00-02-SUMMARY.md',
    );
    await setupTestProject(tmpDir, withResume);

    // Pass other args but NOT --resume-file
    await stateRecordSession(['--stopped-at', 'Plan complete'], tmpDir);

    const content = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    expect(content).toContain('Resume file: phases/00/00-02-SUMMARY.md');
    expect(content).toContain('Stopped at: Plan complete');
    expect(content).not.toContain('Resume file: None');
  });
});

// ─── Bug #2613: write-side frontmatter preservation ─────────────────────────

describe('Bug #2613: STATE.md frontmatter preservation through mutations', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-state-2613-'));
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('record-session preserves milestone + milestone_name when ROADMAP has a different current milestone', async () => {
    // STATE.md declares v12.0 / Focus (shipped). ROADMAP's heading-parseable
    // current is v11.0 / Research-Depth. Before the fix, re-derivation pulled
    // v11.0 / Research-Depth into STATE.md's frontmatter on every mutation.
    const stateContent = `---
gsd_state_version: 1.0
milestone: v12.0
milestone_name: Focus
status: shipped
---

# Project State

## Session Continuity

Last session: 2026-04-20T00:00:00Z
Stopped at: v12.0 SHIPPED
Resume file: None
`;
    const roadmapContent = `# Roadmap

## Phases

## v11.0 Research-Depth Scoring (In Progress)

### Phase 55
- stuff

## v12.0 Focus — ✅ SHIPPED 2026-04-20

### Phase 60
- shipped stuff
`;
    const planningDir = join(tmpDir, '.planning');
    await mkdir(join(planningDir, 'phases'), { recursive: true });
    await writeFile(join(planningDir, 'STATE.md'), stateContent, 'utf-8');
    await writeFile(join(planningDir, 'ROADMAP.md'), roadmapContent, 'utf-8');
    await writeFile(join(planningDir, 'config.json'), '{}', 'utf-8');

    const { stateRecordSession } = await import('./state-mutation.js');
    await stateRecordSession(
      ['--stopped-at', 'regression test', '--resume-file', '.planning/MILESTONES.md'],
      tmpDir,
    );

    const after = await readFile(join(planningDir, 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    expect(fm.milestone).toBe('v12.0');
    expect(fm.milestone_name).toBe('Focus');
  });

  it('record-session preserves status from existing frontmatter when body has no Status field', async () => {
    // STATE.md frontmatter declares status: shipped. Body has no "Status:" line.
    // Before the fix, derived status defaulted to 'unknown' and the frontmatter
    // value was lost because existingFm was {} at the preservation branch.
    const stateContent = `---
gsd_state_version: 1.0
milestone: v12.0
milestone_name: Focus
status: shipped
---

# Project State

## Session Continuity

Last session: 2026-04-20T00:00:00Z
Stopped at: v12.0 SHIPPED
Resume file: None
`;
    const planningDir = join(tmpDir, '.planning');
    await mkdir(join(planningDir, 'phases'), { recursive: true });
    await writeFile(join(planningDir, 'STATE.md'), stateContent, 'utf-8');
    await writeFile(join(planningDir, 'ROADMAP.md'), '# Roadmap\n\n## v12.0 Focus\n', 'utf-8');
    await writeFile(join(planningDir, 'config.json'), '{}', 'utf-8');

    const { stateRecordSession } = await import('./state-mutation.js');
    await stateRecordSession(
      ['--stopped-at', 'regression test', '--resume-file', 'None'],
      tmpDir,
    );

    const after = await readFile(join(planningDir, 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    expect(fm.status).toBe('shipped');
  });

  it('record-session preserves progress from frontmatter when disk scan returns zero counts', async () => {
    // Shipped milestone: phase directories have been archived, so disk scan
    // returns total_plans=0. Existing frontmatter has authoritative counts
    // (5/5, 12/12, 100%). Before the fix, disk scan stomped the counts to 0/0.
    const stateContent = `---
gsd_state_version: 1.0
milestone: v12.0
milestone_name: Focus
status: shipped
progress:
  total_phases: 5
  completed_phases: 5
  total_plans: 12
  completed_plans: 12
  percent: 100
---

# Project State

## Session Continuity

Last session: 2026-04-20T00:00:00Z
Stopped at: v12.0 SHIPPED
Resume file: None
`;
    const planningDir = join(tmpDir, '.planning');
    await mkdir(join(planningDir, 'phases'), { recursive: true });
    await writeFile(join(planningDir, 'STATE.md'), stateContent, 'utf-8');
    await writeFile(join(planningDir, 'ROADMAP.md'), '# Roadmap\n\n## v12.0 Focus\n', 'utf-8');
    await writeFile(join(planningDir, 'config.json'), '{}', 'utf-8');

    const { stateRecordSession } = await import('./state-mutation.js');
    await stateRecordSession(
      ['--stopped-at', 'regression test', '--resume-file', 'None'],
      tmpDir,
    );

    const after = await readFile(join(planningDir, 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    const progress = fm.progress as Record<string, unknown>;
    expect(Number(progress.total_plans)).toBe(12);
    expect(Number(progress.completed_plans)).toBe(12);
    expect(Number(progress.percent)).toBe(100);
  });

  it('regression guard: state.update Status still updates frontmatter status when body is mutated', async () => {
    // Legitimate status change must still propagate. If the body's Status
    // field becomes "executing", derived status is 'executing' and option 2
    // must NOT overwrite it with the frontmatter's prior 'shipped'.
    await setupTestProject(tmpDir);

    const { stateUpdate } = await import('./state-mutation.js');
    await stateUpdate(['Status', 'executing'], tmpDir);

    const after = await readFile(join(tmpDir, '.planning', 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    expect(fm.status).toBe('executing');
  });

  it('regression guard: disk-scanned progress wins when scan returns non-zero counts', async () => {
    // Mid-milestone: disk has real phase directories with plans + summaries.
    // Disk is the ground truth — frontmatter progress must not override it.
    const stateContent = `---
gsd_state_version: 1.0
milestone: v3.0
milestone_name: SDK-First Migration
status: executing
progress:
  total_phases: 99
  completed_phases: 99
  total_plans: 99
  completed_plans: 99
  percent: 99
---

# Project State

## Current Position

Status: Executing
Last activity: today

## Session Continuity

Last session: 2026-04-08T05:00:00Z
Stopped at: work
Resume file: None
`;
    const planningDir = join(tmpDir, '.planning');
    const phasesDir = join(planningDir, 'phases');
    await mkdir(phasesDir, { recursive: true });
    // Real phase with 1 plan and 1 summary — disk scan must report these.
    const phase10 = join(phasesDir, '10-foo');
    await mkdir(phase10, { recursive: true });
    await writeFile(join(phase10, '10-01-PLAN.md'), 'plan', 'utf-8');
    await writeFile(join(phase10, '10-01-SUMMARY.md'), 'summary', 'utf-8');
    await writeFile(join(planningDir, 'STATE.md'), stateContent, 'utf-8');
    await writeFile(join(planningDir, 'ROADMAP.md'), '# Roadmap\n\n### Phase 10: Foo\n', 'utf-8');
    await writeFile(join(planningDir, 'config.json'), '{}', 'utf-8');

    const { stateRecordSession } = await import('./state-mutation.js');
    await stateRecordSession(['--stopped-at', 'x', '--resume-file', 'None'], tmpDir);

    const after = await readFile(join(planningDir, 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);
    const progress = fm.progress as Record<string, unknown>;
    // Disk ground truth — not the stale 99/99 from frontmatter.
    expect(Number(progress.total_plans)).toBe(1);
    expect(Number(progress.completed_plans)).toBe(1);
    expect(Number(progress.percent)).toBe(100);
  });
});

// ─── stateMilestoneSwitch (#2630) ──────────────────────────────────────────

describe('stateMilestoneSwitch', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-milestone-switch-'));
  });

  afterEach(async () => {
    await rm(tmpDir, { recursive: true, force: true });
  });

  it('writes milestone/milestone_name/status into STATE.md frontmatter and resets progress on milestone switch', async () => {
    // Previous milestone shipped: STATE.md frontmatter points at v1.0 with
    // non-zero progress. ROADMAP.md now advertises the NEW milestone v1.1.
    // Regardless of what getMilestoneInfo derives from the old STATE.md
    // frontmatter, a milestone switch must stomp the frontmatter with the new
    // version/name and reset progress counters.
    const stateContent = `---
gsd_state_version: 1.0
milestone: v1.0
milestone_name: Foundation
status: completed
progress:
  total_phases: 5
  completed_phases: 5
  total_plans: 12
  completed_plans: 12
  percent: 100
---

# Project State

## Current Position

Phase: 5 (Foundation) — COMPLETED
Plan: 3 of 3
Status: v1.0 milestone complete
Last activity: 2026-04-20 -- v1.0 shipped

## Accumulated Context

### Decisions

- [Phase 1]: Use Node 20
`;
    const planningDir = join(tmpDir, '.planning');
    await mkdir(join(planningDir, 'phases'), { recursive: true });
    await writeFile(join(planningDir, 'STATE.md'), stateContent, 'utf-8');
    // ROADMAP advertises the new milestone
    await writeFile(
      join(planningDir, 'ROADMAP.md'),
      '# Roadmap\n\n## v1.1 Notifications\n\n### Phase 6: Notify\n',
      'utf-8',
    );
    await writeFile(join(planningDir, 'config.json'), '{}', 'utf-8');

    const { stateMilestoneSwitch } = await import('./state-mutation.js');
    const result = await stateMilestoneSwitch(
      ['--milestone', 'v1.1', '--name', 'Notifications'],
      tmpDir,
    );

    const data = result.data as Record<string, unknown>;
    expect(data.switched).toBe(true);
    expect(data.version).toBe('v1.1');
    expect(data.name).toBe('Notifications');

    const after = await readFile(join(planningDir, 'STATE.md'), 'utf-8');
    const { extractFrontmatter } = await import('./frontmatter.js');
    const fm = extractFrontmatter(after);

    // The heart of #2630 — frontmatter must reflect the NEW milestone.
    expect(fm.milestone).toBe('v1.1');
    expect(fm.milestone_name).toBe('Notifications');
    // Status resets to planning (Defining requirements phase).
    expect(fm.status).toBe('planning');
    // Progress counters reset for the new milestone (no phases executed yet).
    const progress = fm.progress as Record<string, unknown> | undefined;
    if (progress) {
      expect(Number(progress.completed_phases ?? 0)).toBe(0);
      expect(Number(progress.completed_plans ?? 0)).toBe(0);
      expect(Number(progress.percent ?? 0)).toBe(0);
    }

    // Accumulated Context is preserved across the milestone switch.
    expect(after).toContain('[Phase 1]: Use Node 20');

    // Current Position body is reset to the new milestone's starting state.
    expect(after).toMatch(/Status:\s*Defining requirements/);
  });

  it('rejects missing --milestone', async () => {
    await writeFile(join(tmpDir, '.planning', 'config.json'), '{}', 'utf-8').catch(async () => {
      await mkdir(join(tmpDir, '.planning'), { recursive: true });
      await writeFile(join(tmpDir, '.planning', 'config.json'), '{}', 'utf-8');
    });
    const { stateMilestoneSwitch } = await import('./state-mutation.js');
    const result = await stateMilestoneSwitch([], tmpDir);
    const data = result.data as Record<string, unknown>;
    expect(data.error).toBeDefined();
  });
});

describe('statePrune current phase extraction (#3471)', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await mkdtemp(join(tmpdir(), 'gsd-sdk-stateprune-'));
  });

  afterEach(async () => {
    if (tmpDir) await rm(tmpDir, { recursive: true, force: true });
  });

  it('uses frontmatter progress.completed_phases when body Current Phase field is absent', async () => {
    const stateContent = `---
gsd_state_version: 1.0
milestone: v1.1
status: executing
progress:
  total_phases: 21
  completed_phases: 12
  total_plans: 79
  completed_plans: 75
  percent: 95
---

# Session State

## Current Position

Phase 12 execution in progress.
`;
    await setupTestProject(tmpDir, stateContent);
    const { statePrune } = await import('./state-mutation.js');
    const result = await statePrune(['--keep-recent', '3', '--dry-run'], tmpDir);
    const data = result.data as Record<string, unknown>;

    expect(data.pruned).toBe(false);
    expect(data.dry_run).toBe(true);
    expect(data.cutoff_phase).toBe(9);
    expect(data.reason).toBeUndefined();
  });

  it('returns a targeted reason when no current phase source can be parsed', async () => {
    const stateContent = `---
gsd_state_version: 1.0
milestone: v1.1
status: executing
---

# Session State
`;
    await setupTestProject(tmpDir, stateContent);
    const { statePrune } = await import('./state-mutation.js');
    const result = await statePrune(['--keep-recent', '3', '--dry-run'], tmpDir);
    const data = result.data as Record<string, unknown>;

    expect(data.pruned).toBe(false);
    expect(typeof data.reason).toBe('string');
    expect(String(data.reason)).toContain('Could not determine current phase');
  });
});

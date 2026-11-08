/**
 * Unit tests for roadmap.update-plan-progress query handler.
 *
 * Focuses on the planCountPattern regex fix: when **Plans:** is on its own
 * line (followed by a bullet list), the handler must NOT overwrite the next
 * line with "N/N plans complete/executed".
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdtemp, writeFile, readFile, mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

// ─── Helpers ──────────────────────────────────────────────────────────────

let tmpDir: string;

beforeEach(async () => {
  tmpDir = await mkdtemp(join(tmpdir(), 'gsd-roadmap-update-'));
});

afterEach(async () => {
  await rm(tmpDir, { recursive: true, force: true });
});

async function setupProject(opts: {
  roadmap: string;
  phaseDir: string;
  plans?: string[];
  summaries?: string[];
}) {
  const planningDir = join(tmpDir, '.planning');
  const phasesDir = join(planningDir, 'phases');
  const phaseFullDir = join(phasesDir, opts.phaseDir);

  const phaseNum = parseInt(opts.phaseDir, 10) || 1;

  await mkdir(phaseFullDir, { recursive: true });
  await writeFile(join(planningDir, 'ROADMAP.md'), opts.roadmap, 'utf-8');
  await writeFile(
    join(planningDir, 'STATE.md'),
    [
      '---',
      'gsd_state_version: 1.0',
      'milestone: v3.0',
      'status: executing',
      '---',
      '',
      '# Project State',
      '',
      `Phase: ${phaseNum} of 2 — EXECUTING`,
    ].join('\n'),
    'utf-8',
  );
  await writeFile(
    join(planningDir, 'config.json'),
    JSON.stringify({ model_profile: 'balanced', phase_naming: 'sequential' }),
    'utf-8',
  );

  for (const plan of opts.plans ?? []) {
    await writeFile(join(phaseFullDir, plan), 'plan content', 'utf-8');
  }
  for (const summary of opts.summaries ?? []) {
    await writeFile(join(phaseFullDir, summary), 'summary content', 'utf-8');
  }

  return { roadmapPath: join(planningDir, 'ROADMAP.md') };
}

// ─── planCountPattern regression: **Plans:** on its own line ─────────────

describe('roadmapUpdatePlanProgress', () => {
  it('updates unpadded ROADMAP phase entries when called with a padded phase argument', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');

    const roadmap = [
      '# Roadmap',
      '',
      '## Current Milestone: v3.0',
      '',
      '- [ ] **Phase 3: build** - build it',
      '',
      '### Phase 3: build',
      '',
      '**Goal:** Build it',
      '**Plans:** 0 plans',
      '- [ ] 03-01-PLAN.md',
      '',
      '## Progress',
      '',
      '| Phase | Plans Complete | Status | Completed |',
      '|-------|----------------|--------|-----------|',
      '| 3. build | 0/1 | Planned |  |',
      '',
    ].join('\n');

    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '03-build',
      plans: ['03-01-PLAN.md'],
      summaries: ['03-01-SUMMARY.md'],
    });

    await roadmapUpdatePlanProgress(['03'], tmpDir, undefined);

    const updated = await readFile(roadmapPath, 'utf-8');

    expect(updated).toMatch(/- \[x\] \*\*Phase 3: build\*\* - build it \(completed \d{4}-\d{2}-\d{2}\)/);
    expect(updated).toContain('**Plans:** 1/1 plans complete');
    expect(updated).toMatch(/\| 3\. build \| 1\/1 \| Complete\s+\| \d{4}-\d{2}-\d{2} \|/);
    expect(updated).toContain('- [x] 03-01-PLAN.md');
  });

  it('does not overwrite plan bullet list when **Plans:** is on its own line (regression #2728 propagation)', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');

    const roadmap = [
      '# Roadmap',
      '',
      '## Current Milestone: v3.0',
      '',
      '- [ ] Phase 7: marketing-landing-v2',
      '',
      '### Phase 7: marketing-landing-v2',
      '',
      '**Goal:** Landing page',
      '**Plans:**',
      '- [x] 07-01-cherry-pick-foundation-PLAN.md — Wave 1',
      '- [ ] 07-02-routing-auth-seo-PLAN.md — Wave 2',
      '',
      '### Phase 8: p3-nice-to-haves',
      '',
      '**Goal:** Nice to haves',
      '**Plans:** 3 plans',
      '',
    ].join('\n');

    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '07-marketing-landing-v2',
      plans: ['07-01-PLAN.md', '07-02-PLAN.md'],
      summaries: ['07-01-SUMMARY.md'],
    });

    await roadmapUpdatePlanProgress(['7'], tmpDir, undefined);

    const updated = await readFile(roadmapPath, 'utf-8');

    // The bullet list lines must survive intact — not replaced by "N/N plans ..."
    expect(updated).toContain('07-01-cherry-pick-foundation-PLAN.md');
    expect(updated).toContain('07-02-routing-auth-seo-PLAN.md');
    // The replacement text must not appear at the start of a line
    expect(updated).not.toMatch(/^1\/2 plans/m);

    // Phase 8's **Plans:** line must NOT be touched (cross-section boundary guard)
    expect(updated).toContain('**Plans:** 3 plans');
  });

  it('updates inline **Plans:** count when it is on the same line as existing text', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');

    const roadmap = [
      '# Roadmap',
      '',
      '## Current Milestone: v3.0',
      '',
      '- [ ] Phase 9: foundation',
      '',
      '### Phase 9: foundation',
      '',
      '**Goal:** Build foundation',
      '**Plans:** 0 plans',
      '',
    ].join('\n');

    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '09-foundation',
      plans: ['09-01-PLAN.md', '09-02-PLAN.md'],
      summaries: ['09-01-SUMMARY.md'],
    });

    await roadmapUpdatePlanProgress(['9'], tmpDir, undefined);

    const updated = await readFile(roadmapPath, 'utf-8');

    // Inline count must be updated
    expect(updated).toContain('**Plans:** 1/2 plans executed');
    // Original placeholder must be gone
    expect(updated).not.toContain('**Plans:** 0 plans');
  });

  it('excludes a stray non-plan summary from the count and does not tick the phase checkbox', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');

    const roadmap = [
      '# Roadmap',
      '',
      '## Current Milestone: v3.0',
      '',
      '- [ ] **Phase 12: hardening** - harden it',
      '',
      '### Phase 12: hardening',
      '',
      '**Goal:** Harden it',
      '**Plans:** 0 plans',
      '',
      '## Progress',
      '',
      '| Phase | Plans Complete | Status | Completed |',
      '|-------|----------------|--------|-----------|',
      '| 12. hardening | 0/2 | Planned |  |',
      '',
    ].join('\n');

    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '12-hardening',
      plans: ['12-01-PLAN.md', '12-02-PLAN.md'],
      // One real plan summary plus a stray remediation summary that pairs with no plan.
      summaries: ['12-01-SUMMARY.md', '12-GAPCLOSURE-SUMMARY.md'],
    });

    const result = await roadmapUpdatePlanProgress(['12'], tmpDir, undefined);

    expect((result.data as { summary_count: number }).summary_count).toBe(1);

    const updated = await readFile(roadmapPath, 'utf-8');
    // Stray summary must not push the phase to Complete.
    expect(updated).not.toMatch(/- \[x\] \*\*Phase 12: hardening\*\*/);
    expect(updated).toMatch(/\| 12\. hardening \| 1\/2 \| In Progress/);
  });

  it('excludes a paused matched summary from the count and does not tick checkboxes', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');

    const roadmap = [
      '# Roadmap',
      '',
      '## Current Milestone: v3.0',
      '',
      '- [ ] **Phase 12: hardening** - harden it',
      '',
      '### Phase 12: hardening',
      '',
      '**Goal:** Harden it',
      '**Plans:** 0 plans',
      '- [ ] 12-01',
      '- [ ] 12-02',
      '',
      '## Progress',
      '',
      '| Phase | Plans Complete | Status | Completed |',
      '|-------|----------------|--------|-----------|',
      '| 12. hardening | 0/2 | Planned |  |',
      '',
    ].join('\n');

    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '12-hardening',
      plans: ['12-01-PLAN.md', '12-02-PLAN.md'],
    });

    const phaseFullDir = join(tmpDir, '.planning', 'phases', '12-hardening');
    // Plan 01 paused at a checkpoint; plan 02 not started.
    await writeFile(join(phaseFullDir, '12-01-SUMMARY.md'), '---\nphase: 12\nplan: 01\nstatus: paused\n---\n# Summary\n', 'utf-8');

    const result = await roadmapUpdatePlanProgress(['12'], tmpDir, undefined);

    expect((result.data as { summary_count: number }).summary_count).toBe(0);
    expect((result.data as { complete: boolean }).complete).toBe(false);

    const updated = await readFile(roadmapPath, 'utf-8');
    // Paused plan must not tick the phase checkbox nor its own plan checkbox.
    expect(updated).not.toMatch(/- \[x\] \*\*Phase 12: hardening\*\*/);
    expect(updated).toMatch(/- \[ \] 12-01/);
    expect(updated).toMatch(/\| 12\. hardening \| 0\/2 \| Planned/);
  });

  it('does not cross section boundaries when searching for **Plans:**', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');

    // Phase 9 has NO Plans: line; Phase 10 does. The regex must NOT match Phase 10's Plans: line
    // when updating Phase 9.
    const roadmap = [
      '# Roadmap',
      '',
      '## Current Milestone: v3.0',
      '',
      '- [ ] Phase 9: foundation',
      '',
      '### Phase 9: foundation',
      '',
      '**Goal:** Build foundation',
      '',
      '### Phase 10: queries',
      '',
      '**Goal:** Port queries',
      '**Plans:** 5 plans',
      '',
    ].join('\n');

    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '09-foundation',
      plans: ['09-01-PLAN.md'],
      summaries: [],
    });

    await roadmapUpdatePlanProgress(['9'], tmpDir, undefined);

    const updated = await readFile(roadmapPath, 'utf-8');

    // Phase 10's Plans: line must remain untouched
    expect(updated).toContain('**Plans:** 5 plans');
    // Must not be rewritten to Phase 9's count
    expect(updated).not.toContain('**Plans:** 0/1 plans');
  });
});

// ─── Writer anchoring: plan-id boundary and phase checklist bullet ────────

describe('roadmapUpdatePlanProgress anchoring', () => {
  it('a 47-1 summary leaves the 47-10 row unticked', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');
    const roadmap = [
      '# Roadmap',
      '',
      '## v3.0',
      '',
      '- [ ] **Phase 47: Foo**',
      '',
      '### Phase 47: Foo',
      '**Plans:** 0/2',
      'Plans:',
      '- [ ] 47-10-PLAN.md',
      '- [ ] 47-1-PLAN.md',
      '',
    ].join('\n');
    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '47-foo',
      plans: ['47-1-PLAN.md', '47-10-PLAN.md'],
      summaries: ['47-1-SUMMARY.md'],
    });
    await roadmapUpdatePlanProgress(['47'], tmpDir, undefined);
    const updated = await readFile(roadmapPath, 'utf-8');
    expect(updated).toContain('- [ ] 47-10-PLAN.md');
    expect(updated).toContain('- [x] 47-1-PLAN.md');
  });

  it('a summary with no live plan ticks nothing', async () => {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');
    const roadmap = [
      '# Roadmap', '', '## v3.0', '', '- [ ] **Phase 47: Foo**', '',
      '### Phase 47: Foo', '**Plans:** 0/1', 'Plans:', '- [ ] 47-10-PLAN.md', '',
    ].join('\n');
    const { roadmapPath } = await setupProject({
      roadmap,
      phaseDir: '47-foo',
      plans: ['47-10-PLAN.md'],
      summaries: ['47-1-SUMMARY.md'],
    });
    await roadmapUpdatePlanProgress(['47'], tmpDir, undefined);
    expect(await readFile(roadmapPath, 'utf-8')).toContain('- [ ] 47-10-PLAN.md');
  });

  async function stampOutcome(bullets: string[]): Promise<string[]> {
    const { roadmapUpdatePlanProgress } = await import('./roadmap-update-plan-progress.js');
    const { roadmapPath } = await setupProject({
      roadmap: ['# Roadmap', '', '## v3.0', '', ...bullets, ''].join('\n'),
      phaseDir: '02-new',
      plans: ['02-01-PLAN.md'],
      summaries: ['02-01-SUMMARY.md'],
    });
    await roadmapUpdatePlanProgress(['2'], tmpDir, undefined);
    return (await readFile(roadmapPath, 'utf-8')).split('\n').filter((l) => /^\s*- \[/.test(l));
  }

  it('ticks only the phase own bullet, not one that merely mentions it', async () => {
    const [mention, own] = await stampOutcome([
      '- [ ] v1.0 - Phase 1 through Phase 2',
      '- [ ] **Phase 2: New**',
    ]);
    expect(mention).toBe('- [ ] v1.0 - Phase 1 through Phase 2');
    expect(own).toMatch(/^- \[x\] \*\*Phase 2: New\*\* \(completed \d{4}-\d{2}-\d{2}\)$/);
  });

  it('keeps the annotation on its own line when the label ends the line', async () => {
    const [own, other] = await stampOutcome(['- [ ] Phase 2', '- [ ] Other work']);
    expect(own).toMatch(/^- \[x\] Phase 2 \(completed \d{4}-\d{2}-\d{2}\)$/);
    expect(other).toBe('- [ ] Other work');
  });

  it('does not match a decimal sub-phase for its parent', async () => {
    const [sub] = await stampOutcome(['- [ ] Phase 2.1: Sub']);
    expect(sub).toBe('- [ ] Phase 2.1: Sub');
  });
});

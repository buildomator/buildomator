/**
 * Unit tests for `check.auto-mode` (decision-routing audit §3.5).
 */

import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { checkAutoMode } from './check-auto-mode.js';

describe('checkAutoMode', () => {
  let projectDir: string;

  beforeEach(async () => {
    projectDir = join(tmpdir(), `gsd-auto-mode-${Date.now()}-${Math.random().toString(36).slice(2)}`);
    await mkdir(join(projectDir, '.planning'), { recursive: true });
  });

  afterEach(async () => {
    await rm(projectDir, { recursive: true, force: true });
  });

  it('active by default when config.json is missing (auto_advance defaults on)', async () => {
    const { data } = await checkAutoMode([], projectDir);
    expect(data).toEqual({
      active: true,
      source: 'auto_advance',
      auto_chain_active: false,
      auto_advance: true,
    });
  });

  it('active true when only auto_advance is set', async () => {
    await writeFile(
      join(projectDir, '.planning', 'config.json'),
      JSON.stringify({ workflow: { auto_advance: true } }),
      'utf-8',
    );
    const { data } = await checkAutoMode([], projectDir);
    expect(data).toMatchObject({
      active: true,
      source: 'auto_advance',
      auto_advance: true,
      auto_chain_active: false,
    });
  });

  it('active true when only _auto_chain_active is set (auto_advance explicitly off)', async () => {
    await writeFile(
      join(projectDir, '.planning', 'config.json'),
      JSON.stringify({ workflow: { _auto_chain_active: true, auto_advance: false } }),
      'utf-8',
    );
    const { data } = await checkAutoMode([], projectDir);
    expect(data).toMatchObject({
      active: true,
      source: 'auto_chain',
      auto_advance: false,
      auto_chain_active: true,
    });
  });

  it('uses source both when both flags are true', async () => {
    await writeFile(
      join(projectDir, '.planning', 'config.json'),
      JSON.stringify({ workflow: { auto_advance: true, _auto_chain_active: true } }),
      'utf-8',
    );
    const { data } = await checkAutoMode([], projectDir);
    expect(data).toMatchObject({
      active: true,
      source: 'both',
      auto_advance: true,
      auto_chain_active: true,
    });
  });

  // A handler-level test cannot prove the dispatch path; the CLI gate is
  // tests/config-gates-adoption.test.cjs.
  it.each([
    ['off', false], ['0', false], ['no', false], ['false', false],
    ['on', true], ['1', true], ['yes', true], ['true', true],
  ])('coerces string %s to %s for auto_advance', async (raw, expected) => {
    await writeFile(
      join(projectDir, '.planning', 'config.json'),
      JSON.stringify({ workflow: { auto_advance: raw } }),
      'utf-8',
    );
    const { data } = await checkAutoMode([], projectDir);
    expect(data).toMatchObject({ auto_advance: expected });
  });

  it('applies the same coercion to _auto_chain_active', async () => {
    await writeFile(
      join(projectDir, '.planning', 'config.json'),
      JSON.stringify({ workflow: { auto_advance: false, _auto_chain_active: 'false' } }),
      'utf-8',
    );
    const { data } = await checkAutoMode([], projectDir);
    expect(data).toMatchObject({ active: false, source: 'none', auto_chain_active: false });
  });

  it('reads the workstream config when a workstream is given', async () => {
    await writeFile(
      join(projectDir, '.planning', 'config.json'),
      JSON.stringify({ workflow: { auto_advance: true } }),
      'utf-8',
    );
    await mkdir(join(projectDir, '.planning', 'workstreams', 'ws1'), { recursive: true });
    await writeFile(
      join(projectDir, '.planning', 'workstreams', 'ws1', 'config.json'),
      JSON.stringify({ workflow: { auto_advance: false } }),
      'utf-8',
    );
    const root = await checkAutoMode([], projectDir);
    const ws = await checkAutoMode([], projectDir, 'ws1');
    expect(root.data).toMatchObject({ auto_advance: true });
    expect(ws.data).toMatchObject({ auto_advance: false });
  });
});

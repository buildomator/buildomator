#!/usr/bin/env node
'use strict';

// W021 gate: a registered context monitor with no statusline feeding it.
// Drives both twins per case and requires them to agree:
//   CJS  node bin/gsd-tools.cjs validate health
//   SDK  node sdk/dist/cli.js query validate.health (the committed build)
// The plugin root and home are faked through CLAUDE_PLUGIN_ROOT and HOME.
// The SDK is run through sdk/dist/cli.js directly because bin/bm-sdk rewrites
// CLAUDE_PLUGIN_ROOT to its own checkout.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const CJS = path.join(ROOT, 'bin', 'gsd-tools.cjs');
const SDK = path.join(ROOT, 'sdk', 'dist', 'cli.js');
let failures = 0;
const ok = m => console.log(`  ok - ${m}`);
const fail = m => { console.error(`  FAIL - ${m}`); failures++; };

const MONITOR_JSON = '{"hooks":{"PostToolUse":[{"hooks":[{"command":"node hooks/gsd-context-monitor.js"}]}]}}';
const OTHER_JSON = '{"hooks":{"PostToolUse":[{"hooks":[{"command":"node hooks/other.js"}]}]}}';

function build(opts) {
  const base = fs.mkdtempSync(path.join(os.tmpdir(), 'w021-'));
  const project = path.join(base, 'project');
  const home = path.join(base, 'home');
  const plugin = path.join(base, 'plugin');
  fs.mkdirSync(path.join(project, '.planning'), { recursive: true });
  fs.mkdirSync(path.join(home, '.claude'), { recursive: true });
  fs.mkdirSync(path.join(plugin, 'hooks'), { recursive: true });
  const pl = path.join(project, '.planning');
  fs.writeFileSync(path.join(pl, 'PROJECT.md'), '# Project\n\n## What This Is\n\nx\n\n## Core Value\n\nx\n\n## Requirements\n\nx\n');
  fs.writeFileSync(path.join(pl, 'ROADMAP.md'), '# Roadmap\n');
  fs.writeFileSync(path.join(pl, 'STATE.md'), '# State\n');
  fs.writeFileSync(path.join(pl, 'config.json'), JSON.stringify(opts.config || { model_profile: 'balanced' }));
  if (opts.hooksJson !== null) fs.writeFileSync(path.join(plugin, 'hooks', 'hooks.json'), opts.hooksJson === undefined ? MONITOR_JSON : opts.hooksJson);
  if (opts.pluginStatusline) fs.writeFileSync(path.join(plugin, 'hooks', 'gsd-statusline.js'), '');
  if (opts.homeSettings) fs.writeFileSync(path.join(home, '.claude', 'settings.json'), opts.homeSettings);
  return { base, project, home, plugin, unsetRoot: opts.unsetRoot };
}

function codes(fx, which) {
  const env = { ...process.env, HOME: fx.home };
  if (fx.unsetRoot) delete env.CLAUDE_PLUGIN_ROOT; else env.CLAUDE_PLUGIN_ROOT = fx.plugin;
  const argv = which === 'cjs' ? [CJS, 'validate', 'health'] : [SDK, 'query', 'validate.health'];
  const r = spawnSync(process.execPath, argv, { cwd: fx.project, env, encoding: 'utf8' });
  try { return JSON.parse(r.stdout).warnings.map(w => w.code); }
  catch { return `unparseable (exit ${r.status}): ${r.stdout.slice(0, 200)} ${r.stderr.slice(0, 200)}`; }
}

const CASES = [
  ['fires: monitor registered, no statusline anywhere', {}, true],
  ['silent: plugin ships hooks/gsd-statusline.js', { pluginStatusline: true }, false],
  ['silent: home settings.json has a statusLine', { homeSettings: '{"statusLine":{"type":"command","command":"x"}}' }, false],
  ['silent: hooks.json does not register the monitor', { hooksJson: OTHER_JSON }, false],
  ['silent: hooks.context_warnings is false', { config: { hooks: { context_warnings: false } } }, false],
  ['silent: plugin root has no readable hooks.json (fail-soft)', { hooksJson: null }, false],
];

for (const [label, opts, wantW021] of CASES) {
  console.log(`\n${label}`);
  const fx = build(opts);
  for (const which of ['cjs', 'sdk']) {
    const c = codes(fx, which);
    if (typeof c === 'string') { fail(`${which}: ${c}`); continue; }
    const has = c.includes('W021');
    if (has === wantW021) ok(`${which}: W021 ${has ? 'present' : 'absent'}`);
    else fail(`${which}: expected W021 ${wantW021 ? 'present' : 'absent'}, warnings were ${JSON.stringify(c)}`);
  }
  fs.rmSync(fx.base, { recursive: true, force: true });
}

if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');

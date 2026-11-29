#!/usr/bin/env node
'use strict';

// Behavioral gate for the context-monitor subagent guard.
// A subagent's hook input carries the PARENT's session_id, so the monitor's
// metrics and debounce files would be the parent's. A payload with agent_id
// must exit silently without touching them. The same payload without agent_id
// is the control: it must still warn and spend the debounce.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const HOOK = path.join(ROOT, 'hooks', 'gsd-context-monitor.js');
let failures = 0;
const ok = m => console.log(`  ok - ${m}`);
const fail = m => { console.error(`  FAIL - ${m}`); failures++; };

const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'ctxmon-cwd-'));
const created = [];

function scenario(label, extra, expectWarn) {
  const id = `sc6-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const metrics = path.join(os.tmpdir(), `claude-ctx-${id}.json`);
  const warned = path.join(os.tmpdir(), `claude-ctx-${id}-warned.json`);
  created.push(metrics, warned);
  fs.writeFileSync(metrics, JSON.stringify({
    timestamp: Math.floor(Date.now() / 1000), remaining_percentage: 10, used_pct: 90,
  }));
  const payload = { session_id: id, hook_event_name: 'PostToolUse', cwd, ...extra };
  const r = spawnSync(process.execPath, [HOOK], { input: JSON.stringify(payload), encoding: 'utf8' });
  const out = r.stdout.trim();
  const warnedExists = fs.existsSync(warned);
  if (r.status !== 0) { fail(`${label}: exit ${r.status}`); return; }
  if (expectWarn) {
    let ctx = '';
    try { ctx = JSON.parse(out).hookSpecificOutput.additionalContext; } catch { /* reported below */ }
    if (/CONTEXT CRITICAL/.test(ctx)) ok(`${label}: warns with CONTEXT CRITICAL`); else fail(`${label}: no CRITICAL warning, stdout ${JSON.stringify(out)}`);
    if (warnedExists) ok(`${label}: debounce file written`); else fail(`${label}: debounce file missing`);
  } else {
    if (out === '') ok(`${label}: stdout empty`); else fail(`${label}: stdout not empty: ${JSON.stringify(out)}`);
    if (!warnedExists) ok(`${label}: parent debounce not spent`); else fail(`${label}: debounce file was written`);
  }
}

scenario('subagent payload (agent_id)', { agent_id: 'agent-1' }, false);
scenario('control payload (no agent_id)', {}, true);

const hooks = JSON.parse(fs.readFileSync(path.join(ROOT, 'hooks', 'hooks.json'), 'utf8'));
const events = Object.keys(hooks.hooks || {}).filter(ev =>
  JSON.stringify(hooks.hooks[ev]).includes('gsd-context-monitor.js'));
if (events.length) ok(`monitor registered under ${events.join(', ')}`); else fail('monitor not registered in hooks.json');

for (const f of created) fs.rmSync(f, { force: true });
fs.rmSync(cwd, { recursive: true, force: true });
if (failures) { console.error(`\n${failures} failure(s)`); process.exit(1); }
console.log('\nall passed');

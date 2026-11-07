'use strict';

// Regression test: every subagent spawn in the prompt tree must carry a model
// argument that actually resolves to a model name.
//
// GSD agent definitions have no `model:` frontmatter, so a spawn that omits the
// model argument inherits the orchestrator's model. Over a long unattended run
// a "leave the model out when inherit" instruction generalizes into always
// leaving it out, and executor/verifier spawns silently run on the most
// expensive tier. The fix is structural: each workflow resolves the agent's
// model in shell, builds a ready-to-paste MODEL_ARG fragment (empty for
// inherit, model="<name>", otherwise), and embeds it unconditionally.
//
// A second defect hides behind the first. `bm-sdk query resolve-model` prints a
// JSON envelope and has no --raw form (the flag parses and is ignored), so a
// shell assignment that skips a JSON extractor captures the whole envelope,
// and that envelope is what gets passed as the model name. A presence-only
// check would certify such a site green, so resolution is checked as well.
//
//   A. every spawn site has a model argument or MODEL_ARG fragment within 3 lines
//   B. every resolve-model command substitution pipes through node or jq
//   C. every file that references a MODEL_ARG fragment also assigns one
//   D. both scans found sites (guards against a regex that matches nothing)
//
// allow-test-rule: source-text-is-the-product
// Workflow/agent/skill .md files ARE the installed prompts; their text IS the
// deployed spawn contract.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const checks = [];
const ok = (label, cond) => checks.push([!!cond, label]);

function walk(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...walk(p));
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

const files = [...walk(path.join(ROOT, 'workflows')), ...walk(path.join(ROOT, 'skills')), ...walk(path.join(ROOT, 'agents'))];

// A literal model argument: `model` at a token boundary, then `=`, then a quote,
// backtick or dollar sign (a bare word such as model=executor_model is prose).
const literalModelRe = /(?:^|[\s(,{`])model\s*=\s*["`$]/;
// A shell-built fragment reference such as ${EXECUTOR_MODEL_ARG}.
const fragmentRefRe = /\$\{[A-Z][A-Z_]*MODEL_ARG\}/;
const fragmentAssignRe = /\b[A-Z][A-Z_]*MODEL_ARG=/;

const rel = (f) => path.relative(ROOT, f);

// ─── A. adjacent model argument per spawn site ───────────────────────────────
const spawnOffenders = [];
let spawnCount = 0;
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf-8').split('\n');
  lines.forEach((line, i) => {
    if (!line.includes('subagent_type=')) return;
    spawnCount++;
    const win = lines.slice(Math.max(0, i - 3), i + 4).join('\n');
    if (!literalModelRe.test(win) && !fragmentRefRe.test(win)) {
      spawnOffenders.push(`${rel(f)}:${i + 1}: ${line.trim().slice(0, 80)}`);
    }
  });
}
ok(`every subagent_type= spawn has a model argument within 3 lines (offenders: ${spawnOffenders.length})`, spawnOffenders.length === 0);
spawnOffenders.forEach((o) => console.log('   ' + o));

// ─── B. resolve-model assignments must extract the model scalar ──────────────
const resolveOffenders = [];
let resolveCount = 0;
for (const f of files) {
  const lines = fs.readFileSync(f, 'utf-8').split('\n');
  lines.forEach((line, i) => {
    if (!/resolve-model/.test(line) || !/=\s*\$\(/.test(line)) return;
    resolveCount++;
    if (!/\|\s*(?:node|jq)\b/.test(line)) {
      resolveOffenders.push(`${rel(f)}:${i + 1}: ${line.trim().slice(0, 80)}`);
    }
  });
}
ok(`every resolve-model assignment pipes through node or jq (offenders: ${resolveOffenders.length})`, resolveOffenders.length === 0);
resolveOffenders.forEach((o) => console.log('   ' + o));

// ─── C. no dangling fragment reference ───────────────────────────────────────
const danglingOffenders = [];
for (const f of files) {
  const txt = fs.readFileSync(f, 'utf-8');
  if (fragmentRefRe.test(txt) && !fragmentAssignRe.test(txt)) danglingOffenders.push(rel(f));
}
ok(`every file referencing a MODEL_ARG fragment also assigns one (offenders: ${danglingOffenders.length})`, danglingOffenders.length === 0);
danglingOffenders.forEach((o) => console.log('   ' + o));

// ─── D. sanity ───────────────────────────────────────────────────────────────
ok(`spawn sites were found (${spawnCount})`, spawnCount > 0);
ok(`resolve-model assignments were found (${resolveCount})`, resolveCount > 0);

for (const [pass, label] of checks) console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}`);
const failed = checks.filter(([pass]) => !pass);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length > 0 ? 1 : 0);

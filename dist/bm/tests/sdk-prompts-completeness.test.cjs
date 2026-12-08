'use strict';

// Completeness guard for the SDK's bundled template fallback.
//
// sdk/prompts/ is NOT a mirror of templates/. It is the fallback the SDK init
// runner reads when no plugin is installed: readGSDFile (sdk/src/init-runner.ts)
// tries the installed templates first and only then sdk/prompts/{path}. On a
// miss it RETURNS the string "(Template not found: <path>)" instead of throwing,
// so a template that exists in templates/ but not under sdk/prompts/ degrades
// silently into a prompt containing that placeholder.
//
// Two trees are covered, each with its own invariant:
//   - templates (readGSDFile -> sdk/prompts/templates/): EXISTENCE only. These
//     are vendored upstream SDK content, so wording legitimately differs from
//     templates/, which carries this plugin's own edits.
//   - agents (readAgentFile -> sdk/prompts/agents/): existence AND byte parity
//     with agents/. The bm-* agents are plugin-owned, so both copies are ours and
//     must stay identical. A miss degrades to "(Agent definition not found: ...)".
//
// It derives the required paths from the source rather than a hardcoded list, so
// a new research type or a new readGSDFile/readAgentFile call is covered
// automatically:
//   1. Every readGSDFile('...') literal resolves to a file under sdk/prompts/.
//   2. The ${researchType} call is expanded across RESEARCH_TYPES.
//   3. Every readAgentFile('...') literal exists under sdk/prompts/agents/ and is
//      byte-identical to agents/<filename>.
//   4. Both extractions are non-vacuous (a regex that matches nothing would
//      otherwise pass forever).
//
// Zero-dep harness: a bare ok(label, cond) runner, a failure counter, and a
// process.exit(1) footer.

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const RUNNER_REL = 'sdk/src/init-runner.ts';
const PROMPTS_REL = 'sdk/prompts';
const RUNNER_ABS = path.join(ROOT, RUNNER_REL);
const PROMPTS_ABS = path.join(ROOT, PROMPTS_REL);

const MIN_PATHS = 6;
const MIN_AGENTS = 3;
const MIN_RESEARCH_TYPES = 4;

const checks = [];
const ok = (label, cond) => checks.push([!!cond, label]);

ok(`${RUNNER_REL} exists`, fs.existsSync(RUNNER_ABS));
ok(`${PROMPTS_REL}/ exists`, fs.existsSync(PROMPTS_ABS));
if (checks.some(([pass]) => !pass)) {
  for (const [pass, label] of checks) console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}`);
  console.log('\nCannot continue: the runner source or the prompts directory is missing.');
  process.exit(1);
}

const src = fs.readFileSync(RUNNER_ABS, 'utf8');

// --- RESEARCH_TYPES ----------------------------------------------------------
// const RESEARCH_TYPES = ['STACK', 'FEATURES', ...] as const;
const rtMatch = src.match(/RESEARCH_TYPES\s*=\s*\[([^\]]*)\]/);
const researchTypes = rtMatch
  ? [...rtMatch[1].matchAll(/['"`]([^'"`]+)['"`]/g)].map((m) => m[1])
  : [];

ok('RESEARCH_TYPES array found in the runner source', Boolean(rtMatch));
ok(
  `RESEARCH_TYPES extraction is non-vacuous (>= ${MIN_RESEARCH_TYPES} members, found ${researchTypes.length})`,
  researchTypes.length >= MIN_RESEARCH_TYPES,
);

// --- readGSDFile paths -------------------------------------------------------
// Both quoted literals and template literals, e.g.
//   readGSDFile('templates/project.md')
//   readGSDFile(`templates/research-project/${researchType}.md`)
const rawPaths = [...src.matchAll(/readGSDFile\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map((m) => m[1]);

ok(
  `readGSDFile extraction is non-vacuous (>= ${MIN_PATHS} call sites, found ${rawPaths.length})`,
  rawPaths.length >= MIN_PATHS,
);

// Expand the interpolated research-type call across RESEARCH_TYPES.
const required = new Set();
let expandedAny = false;
for (const raw of rawPaths) {
  const interpolation = raw.match(/\$\{\s*researchType\s*\}/);
  if (interpolation) {
    expandedAny = true;
    for (const t of researchTypes) required.add(raw.replace(/\$\{\s*researchType\s*\}/, t));
    continue;
  }
  if (raw.includes('${')) {
    // An interpolation this guard does not know how to expand: fail loudly
    // rather than skip it, so a new dynamic path cannot slip through.
    ok(`unexpanded interpolation in readGSDFile path "${raw}" (teach this guard to expand it)`, false);
    continue;
  }
  required.add(raw);
}

ok('the ${researchType} readGSDFile call was found and expanded', expandedAny);

// --- Existence --------------------------------------------------------------
const requiredSorted = [...required].sort();
for (const rel of requiredSorted) {
  const abs = path.join(PROMPTS_ABS, rel);
  const exists = fs.existsSync(abs) && fs.statSync(abs).isFile();
  ok(
    exists
      ? `${PROMPTS_REL}/${rel} exists`
      : `MISSING ${PROMPTS_REL}/${rel} -- readGSDFile requests it, so add the file under ${PROMPTS_REL}/. ` +
        `A miss does not throw: it degrades to the literal string "(Template not found: ${rel})" inside the prompt.`,
    exists,
  );
}

ok(`resolved a non-empty required set (${requiredSorted.length} paths)`, requiredSorted.length > 0);

// --- readAgentFile: existence + byte parity ----------------------------------
const AGENTS_SRC_ABS = path.join(ROOT, 'agents');
const agentFiles = [
  ...new Set([...src.matchAll(/readAgentFile\(\s*['"`]([^'"`]+)['"`]\s*\)/g)].map((m) => m[1])),
].sort();

ok(
  `readAgentFile extraction is non-vacuous (>= ${MIN_AGENTS} call sites, found ${agentFiles.length})`,
  agentFiles.length >= MIN_AGENTS,
);

for (const name of agentFiles) {
  const vendored = path.join(PROMPTS_ABS, 'agents', name);
  const source = path.join(AGENTS_SRC_ABS, name);
  const exists = fs.existsSync(vendored) && fs.statSync(vendored).isFile();
  ok(
    exists
      ? `${PROMPTS_REL}/agents/${name} exists`
      : `MISSING ${PROMPTS_REL}/agents/${name} -- readAgentFile requests it, so add the file there. ` +
        `A miss does not throw: it degrades to the literal string "(Agent definition not found: ${name})".`,
    exists,
  );
  if (!exists) continue;
  const srcExists = fs.existsSync(source);
  ok(`agents/${name} exists (the copy source)`, srcExists);
  if (!srcExists) continue;
  const same = fs.readFileSync(vendored).equals(fs.readFileSync(source));
  ok(
    same
      ? `${PROMPTS_REL}/agents/${name} is byte-identical to agents/${name}`
      : `PARITY ${PROMPTS_REL}/agents/${name} differs from agents/${name} -- both are plugin-owned and must stay ` +
        `identical. Copy from agents/${name} (cp agents/${name} ${PROMPTS_REL}/agents/${name}).`,
    same,
  );
}

// --- Report ------------------------------------------------------------------
for (const [pass, label] of checks) console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}`);
const failed = checks.filter(([pass]) => !pass);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length > 0 ? 1 : 0);

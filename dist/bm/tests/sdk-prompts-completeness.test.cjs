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
// Content is deliberately allowed to differ: sdk/prompts/ is vendored upstream
// SDK content, while templates/ carries this plugin's own edits. So this guard
// checks EXISTENCE only, never byte equality.
//
// It derives the required paths from the source rather than a hardcoded list, so
// a new research type or a new readGSDFile call is covered automatically:
//   1. Every readGSDFile('...') literal resolves to a file under sdk/prompts/.
//   2. The ${researchType} call is expanded across RESEARCH_TYPES.
//   3. The extraction itself is non-vacuous (a regex that matches nothing would
//      otherwise pass forever).
//
// Not covered: readAgentFile reads sdk/prompts/agents/, which does not exist at
// all, so its three requests already degrade to "(Agent definition not found)".
// That is a separate decision about vendoring agent copies; this guard asserts
// nothing about it.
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

// --- Report ------------------------------------------------------------------
for (const [pass, label] of checks) console.log(`${pass ? 'PASS' : 'FAIL'}  ${label}`);
const failed = checks.filter(([pass]) => !pass);
console.log(`\n${checks.length - failed.length}/${checks.length} checks passed`);
process.exit(failed.length > 0 ? 1 : 0);

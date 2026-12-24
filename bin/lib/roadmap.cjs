/**
 * Roadmap — Roadmap parsing and update operations
 */

const fs = require('fs');
const path = require('path');
const { escapeRegex, normalizePhaseName, phaseMarkdownRegexSource, phaseMarkdownRegexSourceExact, output, error, findPhaseInternal, stripShippedMilestones, extractCurrentMilestone, replaceInCurrentMilestone, phaseTokenMatches, maskFencedBlocks, planRowPattern, phaseChecklistBullet, phaseCellMatches, splitTableRow } = require('./core.cjs');
const { platformWriteSync } = require('./shell-command-projection.cjs');
const { planningPaths, withPlanningLock } = require('./planning-workspace.cjs');
const scanPhasePlans = require('./plan-scan.cjs');
const { countMatchedCompleteSummaries, summaryFileIsComplete, resolveSummaryPath, summaryPairsWithAnyPlan } = require('./plan-scan.cjs');

/**
 * Coerce an arbitrary YAML scalar/object into a string for cross-cutting
 * truth aggregation. Handles:
 *   - strings (passthrough)
 *   - numbers / booleans (String() coercion — issue #2770: bare YAML ints
 *     like `- 3` must be surfaced, not silently skipped)
 *   - kv-shaped objects from parseMustHavesBlock continuation kv (issue
 *     #2757) — extract the first meaningful string field
 *
 * Returns the empty string when no usable text can be derived; callers should
 * skip empty results.
 */
function coerceTruthToString(t) {
  if (t === null || t === undefined) return '';
  if (typeof t === 'string') return t;
  if (typeof t === 'number' || typeof t === 'boolean' || typeof t === 'bigint') {
    return String(t);
  }
  if (typeof t === 'object') {
    // Prefer common title-bearing keys produced by parseMustHavesBlock
    for (const k of ['title', 'text', 'name', 'rule', 'path', 'provides']) {
      const v = t[k];
      if (typeof v === 'string' && v.trim()) return v;
      if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    }
  }
  return '';
}

// Read a `**Label:**` phase field that may be soft-wrapped across continuation
// lines (port of gsd-core #4826). The roadmapper wraps long Goal/Requirements
// values onto a second or third line; a single-line `[^\n]+` read silently
// truncated them, dropping continuation REQ IDs. Accepts `**Label:**`,
// `**Label**:`, `**Label** :`, and the no-colon `**Label**` form (#2769).
function extractPhaseFieldMultiline(section, label) {
  const escaped = escapeRegex(label);
  const labelRe = new RegExp(`^[ \\t]*\\*\\*${escaped}:?\\*\\*[ \\t]*:?[ \\t]*(.*)$`, 'i');
  const lines = section.split('\n');
  let idx = -1;
  let firstValue = '';
  for (let i = 0; i < lines.length; i++) {
    const lm = lines[i].match(labelRe);
    if (lm) { idx = i; firstValue = lm[1]; break; }
  }
  if (idx === -1) return null;
  // Stop rules. The first four (blank, bold label, heading, table row) mirror
  // upstream; the last three (list item, HTML tag line, bare label line such as
  // `Plans:`) are a downstream extension because our ROADMAP template places
  // `Plans:` and `- [ ]` rows directly under the fields.
  const stop = (line) =>
    /^[ \t]*$/.test(line) ||
    /^[ \t]*\*\*[^*\n]+\*\*/.test(line) ||
    /^[ \t]*#{1,6}\s/.test(line) ||
    /^[ \t]*\|/.test(line) ||
    /^[ \t]*(?:[-*+]|\d+[.)])\s/.test(line) ||
    /^[ \t]*</.test(line) ||
    /^[A-Za-z][A-Za-z ]{0,40}:[ \t]*$/.test(line);
  const collected = [firstValue];
  for (let i = idx + 1; i < lines.length; i++) {
    if (stop(lines[i])) break;
    collected.push(lines[i]);
  }
  const result = collected.map((l) => l.trim()).join(' ').trim();
  return result === '' ? null : result;
}

function countPhasePlansAndSummaries(phaseDir) {
  const { planCount, summaryCount } = scanPhasePlans(phaseDir);
  // hasContext and hasResearch are not plan-scan concerns — read the directory
  // once for the non-plan metadata that cmdRoadmapAnalyze needs.
  let phaseFiles = [];
  try { phaseFiles = fs.readdirSync(phaseDir); } catch { /* empty */ }
  return {
    planCount,
    summaryCount,
    hasContext: phaseFiles.some(f => f.endsWith('-CONTEXT.md') || f === 'CONTEXT.md'),
    hasResearch: phaseFiles.some(f => f.endsWith('-RESEARCH.md') || f === 'RESEARCH.md'),
  };
}

// `phaseMarkdownRegexSource` moved to core.cjs (#3537) so phase.cjs and
// core.cjs itself can consume it without circular deps. Imported above.

/**
 * Search for a phase header (and its section) within the given content string.
 * Returns a result object if found (either a full match or a malformed_roadmap
 * checklist-only match), or null if the phase is not present at all.
 */
function searchPhaseInContent(content, escapedPhase, phaseNum) {
  // Match "## Phase X:", "### Phase X:", or "#### Phase X:" with optional name
  const phasePattern = new RegExp(
    `#{2,4}\\s*Phase\\s+${escapedPhase}:\\s*([^\\n]+)`,
    'i'
  );
  const headerMatch = content.match(phasePattern);

  if (!headerMatch) {
    // Fallback: check if phase exists in summary list but missing detail section
    const checklistPattern = new RegExp(
      `-\\s*\\[[ x]\\]\\s*\\*\\*Phase\\s+${escapedPhase}:\\s*([^*]+)\\*\\*`,
      'i'
    );
    const checklistMatch = content.match(checklistPattern);

    if (checklistMatch) {
      return {
        found: false,
        phase_number: phaseNum,
        phase_name: checklistMatch[1].trim(),
        error: 'malformed_roadmap',
        message: `Phase ${phaseNum} exists in summary list but missing "### Phase ${phaseNum}:" detail section. ROADMAP.md needs both formats.`
      };
    }

    return null;
  }

  const phaseName = headerMatch[1].trim();
  const headerIndex = headerMatch.index;

  // Find the end of this section (next ## or ### phase header, or end of file)
  const restOfContent = content.slice(headerIndex);
  const nextHeaderMatch = restOfContent.match(/\n#{2,4}\s+Phase\s+[\w][\w.-]*/i);
  const sectionEnd = nextHeaderMatch
    ? headerIndex + nextHeaderMatch.index
    : content.length;

  const section = content.slice(headerIndex, sectionEnd).trim();

  // Extract goal if present (supports both **Goal:** and **Goal**: formats),
  // reading past a soft wrap (#4826).
  const goal = extractPhaseFieldMultiline(section, 'Goal');

  // Mode: vertical-MVP slice mode flag. Lowercased + trimmed for canonical
  // comparison; unrecognized values are preserved verbatim for forward-compat.
  const modeMatch = section.match(/\*\*Mode(?::\*\*|\*\*:)\s*([^\n]+)/i);
  const mode = modeMatch ? modeMatch[1].trim().toLowerCase() : null;

  // Extract success criteria as structured array
  const criteriaMatch = section.match(/\*\*Success Criteria\*\*[^\n]*:\s*\n((?:\s*\d+\.\s*[^\n]+\n?)+)/i);
  const success_criteria = criteriaMatch
    ? criteriaMatch[1].trim().split('\n').map(line => line.replace(/^\s*\d+\.\s*/, '').trim()).filter(Boolean)
    : [];

  return {
    found: true,
    phase_number: phaseNum,
    phase_name: phaseName,
    goal,
    mode,
    success_criteria,
    section,
  };
}

function cmdRoadmapGetPhase(cwd, phaseNum, raw) {
  const roadmapPath = planningPaths(cwd).roadmap;

  if (!fs.existsSync(roadmapPath)) {
    output({ found: false, error: 'ROADMAP.md not found' }, raw, '');
    return;
  }

  try {
    const rawContent = fs.readFileSync(roadmapPath, 'utf-8');
    const milestoneContent = extractCurrentMilestone(rawContent, cwd);

    // #3599 two-pass: when the caller passes a project-code-prefixed ID like
    // `PROJ-42`, try the exact-prefixed heading first (`### Phase PROJ-42:`).
    // If no match, fall back to the #3537 padding-tolerant numeric form so
    // a `CK-01` query still resolves to `### Phase 1:`. Doing this at the
    // call site (instead of inside phaseMarkdownRegexSource) avoids the
    // alternation-order ambiguity where a bare `### Phase 42:` heading in
    // the same document would intercept the match for a `PROJ-42` query.
    const fullContent = stripShippedMilestones(rawContent);

    const exactSource = phaseMarkdownRegexSourceExact(phaseNum);
    if (exactSource) {
      const exactMilestone = searchPhaseInContent(milestoneContent, exactSource, phaseNum);
      if (exactMilestone && !exactMilestone.error) {
        output(exactMilestone, raw, exactMilestone.section);
        return;
      }
      const exactFull = searchPhaseInContent(fullContent, exactSource, phaseNum);
      if (exactFull && !exactFull.error) {
        output(exactFull, raw, exactFull.section);
        return;
      }
    }

    // #3537: padding-tolerant fragment so callers passing `02.7` still match
    // un-padded ROADMAP prose (`### Phase 2.7:`).
    const escapedPhase = phaseMarkdownRegexSource(phaseNum);

    // Search the current milestone slice first, then fall back to full roadmap.
    // A malformed_roadmap result (checklist-only) from the milestone should not
    // block finding a full header match in the wider roadmap content.
    const milestoneResult = searchPhaseInContent(milestoneContent, escapedPhase, phaseNum);
    const result = (milestoneResult && !milestoneResult.error)
      ? milestoneResult
      : searchPhaseInContent(fullContent, escapedPhase, phaseNum) || milestoneResult;

    if (!result) {
      output({ found: false, phase_number: phaseNum }, raw, '');
      return;
    }

    if (result.error) {
      output(result, raw, '');
      return;
    }

    output(result, raw, result.section);
  } catch (e) {
    error('Failed to read ROADMAP.md: ' + e.message);
  }
}

function cmdRoadmapAnalyze(cwd, raw) {
  const roadmapPath = planningPaths(cwd).roadmap;

  if (!fs.existsSync(roadmapPath)) {
    output({ error: 'ROADMAP.md not found', milestones: [], phases: [], current_phase: null }, raw);
    return;
  }

  const rawContent = fs.readFileSync(roadmapPath, 'utf-8');
  const content = extractCurrentMilestone(rawContent, cwd);
  // Scan a fence-masked copy so fenced/quoted example headings cannot mint
  // phantom phases; body slicing below stays on the original `content` because
  // the mask preserves every character offset.
  const scanContent = maskFencedBlocks(content);
  const phasesDir = planningPaths(cwd).phases;

  // Extract all phase headings: ## Phase N: Name or ### Phase N: Name
  const phasePattern = /^[ \t]{0,3}#{2,4}\s*Phase\s+([A-Za-z]?\d+[A-Z]?(?:\.\d+)*)\s*:\s*([^\n]+)/gim;
  const phases = [];
  let match;

  // Build phase directory lookup once (O(1) readdir instead of O(N) per phase)
  const _phaseDirNames = (() => {
    try {
      return fs.readdirSync(phasesDir, { withFileTypes: true })
        .filter(e => e.isDirectory())
        .map(e => e.name);
    } catch { return []; }
  })();

  while ((match = phasePattern.exec(scanContent)) !== null) {
    const phaseNum = match[1];
    // #1580: skip Phase 0 / Phase 999 sentinels (placeholder/backlog), never real phases
    const major = parseInt(phaseNum, 10);
    if (major === 0 || major === 999) continue;
    const phaseName = match[2].replace(/\(INSERTED\)/i, '').trim();

    // Extract goal from the section
    const sectionStart = match.index;
    const restOfContent = content.slice(sectionStart);
    const nextHeader = restOfContent.match(/\n#{2,4}\s+Phase\s+[A-Za-z]?\d/i);
    const sectionEnd = nextHeader ? sectionStart + nextHeader.index : content.length;
    const section = content.slice(sectionStart, sectionEnd);

    const goal = extractPhaseFieldMultiline(section, 'Goal');

    const modeMatch = section.match(/\*\*Mode(?::\*\*|\*\*:)\s*([^\n]+)/i);
    const mode = modeMatch ? modeMatch[1].trim().toLowerCase() : null;

    const dependsMatch = section.match(/\*\*Depends on(?::\*\*|\*\*:)\s*([^\n]+)/i);
    const depends_on = dependsMatch ? dependsMatch[1].trim() : null;

    // Check completion on disk
    const normalized = normalizePhaseName(phaseNum);
    let diskStatus = 'no_directory';
    let planCount = 0;
    let summaryCount = 0;
    let hasContext = false;
    let hasResearch = false;

    try {
      const dirMatch = _phaseDirNames.find(d => phaseTokenMatches(d, normalized));

      if (dirMatch) {
        const counts = countPhasePlansAndSummaries(path.join(phasesDir, dirMatch));
        planCount = counts.planCount;
        summaryCount = counts.summaryCount;
        hasContext = counts.hasContext;
        hasResearch = counts.hasResearch;

        if (summaryCount >= planCount && planCount > 0) diskStatus = 'complete';
        else if (summaryCount > 0) diskStatus = 'partial';
        else if (planCount > 0) diskStatus = 'planned';
        else if (hasResearch) diskStatus = 'researched';
        else if (hasContext) diskStatus = 'discussed';
        else diskStatus = 'empty';
      }
    } catch { /* intentionally empty */ }

    // Check ROADMAP checkbox status.
    // #3537: padding-tolerant fragment — the heading discovered above may use
    // a different padding than the summary-bullet checkbox below it (mixed
    // padding inside one ROADMAP is legal and seen in real projects).
    // gsd-core #5063: anchor to each phase's own checklist line (line start,
    // label-first) so an earlier [x] row that merely mentions Phase N mid-line
    // cannot bind this phase's roadmap_complete.
    const checkboxPattern = new RegExp(`^[ \\t]*-\\s*\\[(x| )\\]\\s*(?:\\*\\*|__)?\\s*Phase\\s+${phaseMarkdownRegexSource(phaseNum)}[:\\s]`, 'im');
    const checkboxMatch = content.match(checkboxPattern);
    const roadmapComplete = checkboxMatch ? checkboxMatch[1] === 'x' : false;

    // If roadmap marks phase complete, trust that over disk file structure ONLY
    // for legacy phases with no PLAN/SUMMARY pairs on disk (completed before GSD
    // tracking or via external tools). When plans exist on disk, keep the
    // stricter status-aware disk_status: a single-plan phase whose only summary
    // is paused scans as 'planned', and a wrongly-ticked checkbox must not
    // re-promote it to complete.
    if (roadmapComplete && diskStatus !== 'complete' && planCount === 0) {
      diskStatus = 'complete';
    }

    phases.push({
      number: phaseNum,
      name: phaseName,
      goal,
      mode,
      depends_on,
      plan_count: planCount,
      summary_count: summaryCount,
      has_context: hasContext,
      has_research: hasResearch,
      disk_status: diskStatus,
      roadmap_complete: roadmapComplete,
    });
  }

  // Extract milestone info
  const milestones = [];
  const milestonePattern = /##\s*(.*v(\d+(?:\.\d+)+)[^(\n]*)/gi;
  let mMatch;
  while ((mMatch = milestonePattern.exec(content)) !== null) {
    milestones.push({
      heading: mMatch[1].trim(),
      version: 'v' + mMatch[2],
    });
  }

  // Find current and next phase
  const currentPhase = phases.find(p => p.disk_status === 'planned' || p.disk_status === 'partial') || null;
  const nextPhase = phases.find(p => p.disk_status === 'empty' || p.disk_status === 'no_directory' || p.disk_status === 'discussed' || p.disk_status === 'researched') || null;

  // Aggregated stats
  const totalPlans = phases.reduce((sum, p) => sum + p.plan_count, 0);
  const totalSummaries = phases.reduce((sum, p) => sum + p.summary_count, 0);
  const completedPhases = phases.filter(p => p.disk_status === 'complete').length;

  // Detect phases in summary list without detail sections (malformed ROADMAP)
  const checklistPattern = /^[ \t]*-\s*\[[ x]\]\s*\*\*Phase\s+([A-Za-z]?\d+[A-Z]?(?:\.\d+)*)/gim;
  const checklistPhases = new Set();
  let checklistMatch;
  while ((checklistMatch = checklistPattern.exec(scanContent)) !== null) {
    checklistPhases.add(checklistMatch[1]);
  }
  const detailPhases = new Set(phases.map(p => p.number));
  // #1580: sentinel phases (0/999) never need a detail section
  const missingDetails = [...checklistPhases].filter(p => {
    const major = parseInt(p, 10);
    return !detailPhases.has(p) && major !== 0 && major !== 999;
  });

  const result = {
    milestones,
    phases,
    phase_count: phases.length,
    completed_phases: completedPhases,
    total_plans: totalPlans,
    total_summaries: totalSummaries,
    progress_percent: totalPlans > 0 ? Math.min(100, Math.round((totalSummaries / totalPlans) * 100)) : 0,
    current_phase: currentPhase ? currentPhase.number : null,
    next_phase: nextPhase ? nextPhase.number : null,
    missing_phase_details: missingDetails.length > 0 ? missingDetails : null,
  };

  output(result, raw);
}

/**
 * Locate the Plans/Status/Completed columns of a progress table from its header
 * row, so a table that carries extra columns (Milestone, Requirements) or drops
 * one (no Completed) is still written correctly. Addressing these by position
 * is what made a 3 or 6 column table a silent no-op.
 *
 * `Plans Complete` also contains "complete", so the plans column is claimed
 * first and the completed column is taken from what is left.
 *
 * @param {string|null} header
 * @returns {{plans: number, status: number, completed: number}|null}
 */
function progressColumnMap(header) {
  const cells = splitTableRow(header || '').map((c) => c.trim().toLowerCase());
  if (cells.length === 0) return null;
  const plans = cells.findIndex((c) => c.includes('plan'));
  const status = cells.findIndex((c) => c.includes('status'));
  const completed = cells.findIndex((c, i) => i !== plans && /complet/.test(c));
  if (plans === -1 || status === -1) return null;
  return { plans, status, completed };
}

/**
 * Find the phase's row in a progress table by reading the table's header rather
 * than assuming where anything sits. Every markdown table in the document is
 * considered; one qualifies when its header has a Plans and a Status column,
 * and its row qualifies when the cell under the Phase column (the first column
 * when the header does not name one) addresses this phase.
 *
 * @returns {{line: number, columns: object}|{reason: string}}
 */
function findProgressRow(lines, phasePattern, phaseNum) {
  let sawTable = false;
  let i = 0;
  while (i < lines.length) {
    if (!/^[ \t]*\|/.test(lines[i])) { i++; continue; }
    const start = i;
    while (i < lines.length && /^[ \t]*\|/.test(lines[i])) i++;
    const columns = progressColumnMap(lines[start]);
    if (!columns) continue;
    sawTable = true;
    const headerCells = splitTableRow(lines[start]).map((c) => c.trim().toLowerCase());
    const phaseCol = Math.max(0, headerCells.findIndex((c) => c.includes('phase')));
    // start is the header, start + 1 the `|---|` separator.
    for (let r = start + 2; r < i; r++) {
      const cells = splitTableRow(lines[r]);
      if (cells.length <= phaseCol) continue;
      if (phaseCellMatches(cells[phaseCol], phasePattern)) return { line: r, columns };
    }
  }
  return {
    reason: sawTable
      ? `no progress table row addressing phase ${phaseNum}`
      : 'no progress table with Plans and Status columns found',
  };
}

function cmdRoadmapUpdatePlanProgress(cwd, phaseNum, raw) {
  if (!phaseNum) {
    error('phase number required for roadmap update-plan-progress');
  }

  const roadmapPath = planningPaths(cwd).roadmap;

  const phaseInfo = findPhaseInternal(cwd, phaseNum);
  if (!phaseInfo) {
    error(`Phase ${phaseNum} not found`);
  }

  const planCount = phaseInfo.plans.length;
  const phaseAbsDir = path.resolve(cwd, phaseInfo.directory);
  // Only summaries that pair with a real plan AND read as complete count toward
  // completion, so neither a stray remediation summary nor a plan paused at a
  // checkpoint can tick the phase checkbox.
  const summaryCount = countMatchedCompleteSummaries(phaseInfo.plans, phaseInfo.summaries, phaseAbsDir);

  if (planCount === 0) {
    output({ updated: false, reason: 'No plans found', plan_count: 0, summary_count: 0 }, raw, 'no plans');
    return;
  }

  const isComplete = summaryCount >= planCount;
  const status = isComplete ? 'Complete' : summaryCount > 0 ? 'In Progress' : 'Planned';
  const today = new Date().toISOString().split('T')[0];

  if (!fs.existsSync(roadmapPath)) {
    output({ updated: false, reason: 'ROADMAP.md not found', plan_count: planCount, summary_count: summaryCount }, raw, 'no roadmap');
    return;
  }

  // A missed edit is reported, not swallowed: a ROADMAP whose table has drifted
  // from the shape this writer expects used to tick the plan checkboxes, leave
  // the row untouched and still report success.
  let rowUpdated = false;
  let rowMissReason = null;

  // Wrap entire read-modify-write in lock to prevent concurrent corruption
  withPlanningLock(cwd, () => {
    let roadmapContent = fs.readFileSync(roadmapPath, 'utf-8');
    const phasePattern = phaseMarkdownRegexSource(phaseNum);

    // Progress table row: rewrite the Plans/Status/Completed cells, located by
    // the table's own header rather than by position, so a table with extra or
    // missing columns is written instead of silently skipped.
    const dateField = isComplete ? ` ${today} ` : '  ';
    const lines = roadmapContent.split('\n');
    const found = findProgressRow(lines, phasePattern, phaseNum);
    if (found.reason) {
      rowMissReason = found.reason;
    } else {
      const { columns } = found;
      const cells = splitTableRow(lines[found.line]);
      if (cells.length <= Math.max(columns.plans, columns.status)) {
        rowMissReason = 'progress table row has fewer cells than its header';
      } else {
        cells[columns.plans] = ` ${summaryCount}/${planCount} `;
        cells[columns.status] = ` ${status.padEnd(11)}`;
        if (columns.completed !== -1 && columns.completed < cells.length) {
          cells[columns.completed] = dateField;
        }
        lines[found.line] = '|' + cells.join('|') + '|';
        roadmapContent = lines.join('\n');
        // The row was found and now holds the right values. A re-run that
        // changes no bytes is still a hit, so idempotence is not a failure.
        rowUpdated = true;
      }
    }

    // Update plan count in phase detail section
    const planCountPattern = new RegExp(
      `(#{2,4}\\s*Phase\\s+${phasePattern}(?=[:\\s])[\\s\\S]*?\\*\\*Plans:\\*\\*\\s*)[^\\n]+`,
      'i'
    );
    const planCountText = isComplete
      ? `${summaryCount}/${planCount} plans complete`
      : `${summaryCount}/${planCount} plans executed`;
    roadmapContent = replaceInCurrentMilestone(roadmapContent, planCountPattern, `$1${planCountText}`);

    // If complete: check checkbox
    if (isComplete) {
      roadmapContent = replaceInCurrentMilestone(roadmapContent, phaseChecklistBullet(phasePattern), `$1x$2 (completed ${today})`);
    }

    // Mark completed plan checkboxes (e.g. "- [ ] 50-01-PLAN.md", "- [ ] 50-01:", or "- [ ] **50-01**").
    // A paused/partial summary must not tick its plan's checkbox.
    for (const summaryFile of phaseInfo.summaries) {
      if (!summaryFileIsComplete(resolveSummaryPath(phaseAbsDir, summaryFile))) continue;
      const planId = summaryFile.replace('-SUMMARY.md', '').replace('SUMMARY.md', '');
      if (!planId) continue;
      // A summary ticks a row only when it pairs with a live plan (#5542).
      if (!summaryPairsWithAnyPlan(phaseInfo.plans, summaryFile)) continue;
      roadmapContent = roadmapContent.replace(planRowPattern(planId), '$1x$2');
    }

    platformWriteSync(roadmapPath, roadmapContent);
  });
  if (!rowUpdated) {
    process.stderr.write(`BM: ROADMAP progress row for phase ${phaseNum} was not updated (${rowMissReason}).\n`);
  }
  output({
    updated: true,
    row_updated: rowUpdated,
    ...(rowUpdated ? {} : { reason: rowMissReason }),
    phase: phaseNum,
    plan_count: planCount,
    summary_count: summaryCount,
    status,
    complete: isComplete,
  }, raw, `${summaryCount}/${planCount} ${status}`);
}

/**
 * Annotate the ROADMAP.md plan list for a phase with wave dependency notes
 * and a cross-cutting constraints subsection derived from PLAN frontmatter.
 *
 * Wave dependency notes: "Wave 2 — blocked on Wave 1 completion" inserted as
 * bold headers before each wave group in the plan checklist.
 *
 * Cross-cutting constraints: must_haves.truths strings that appear in 2+ plans
 * are surfaced in a "Cross-cutting constraints" subsection below the plan list.
 *
 * The operation is idempotent: if wave headers already exist in the section
 * the function returns without modifying the file.
 */
function cmdRoadmapAnnotateDependencies(cwd, phaseNum, raw) {
  if (!phaseNum) {
    error('phase number required for roadmap annotate-dependencies');
  }

  const roadmapPath = planningPaths(cwd).roadmap;
  if (!fs.existsSync(roadmapPath)) {
    output({ updated: false, reason: 'ROADMAP.md not found' }, raw, 'no roadmap');
    return;
  }

  const phaseInfo = findPhaseInternal(cwd, phaseNum);
  if (!phaseInfo || phaseInfo.plans.length === 0) {
    output({ updated: false, reason: 'no plans found for phase', phase: phaseNum }, raw, 'no plans');
    return;
  }

  const { extractFrontmatter, parseMustHavesBlock } = require('./frontmatter.cjs');

  // Read each PLAN.md and extract wave + must_haves.truths
  const planData = [];
  for (const planFile of phaseInfo.plans) {
    const planPath = path.join(path.resolve(cwd, phaseInfo.directory), planFile);
    try {
      const content = fs.readFileSync(planPath, 'utf-8');
      const fm = extractFrontmatter(content);
      const wave = parseInt(fm.wave, 10) || 1;
      const planId = planFile.replace(/-PLAN\.md$/i, '').replace(/PLAN\.md$/i, '');
      const truths = parseMustHavesBlock(content, 'truths') || [];
      planData.push({ planFile, planId, wave, truths });
    } catch { /* skip unreadable plans */ }
  }

  if (planData.length === 0) {
    output({ updated: false, reason: 'could not read plan frontmatter' }, raw, 'no frontmatter');
    return;
  }

  // Group plans by wave (sorted)
  const waveGroups = new Map();
  for (const p of planData) {
    if (!waveGroups.has(p.wave)) waveGroups.set(p.wave, []);
    waveGroups.get(p.wave).push(p);
  }
  const waves = [...waveGroups.keys()].sort((a, b) => a - b);

  // Find cross-cutting truths: appear in 2+ plans (de-duplicated, case-insensitive).
  //
  // Issue #2770: must **coerce, not skip**. A previous guard
  // `if (typeof t !== 'string') continue` silently dropped numeric scalars
  // (YAML ints like `- 3`) and kv-shaped truths (`- title: X`), so the
  // cross-cutting analysis lost real constraints rather than crashing on
  // `t.trim()`. We coerce primitives via `String(t)` and extract a sensible
  // string field from object-shaped items produced by parseMustHavesBlock's
  // continuation-kv path (issue #2757 produces those shapes for nested keys).
  const truthCounts = new Map();
  for (const { truths } of planData) {
    const seen = new Set();
    for (const t of truths) {
      const text = coerceTruthToString(t);
      if (!text) continue;
      const trimmed = text.trim();
      const key = trimmed.toLowerCase();
      if (!key || seen.has(key)) continue;
      seen.add(key);
      if (!truthCounts.has(key)) truthCounts.set(key, { count: 0, text: trimmed });
      truthCounts.get(key).count++;
    }
  }
  const crossCuttingTruths = [...truthCounts.values()]
    .filter(v => v.count >= 2)
    .map(v => v.text);

  // Patch ROADMAP.md
  let updated = false;
  withPlanningLock(cwd, () => {
    let content = fs.readFileSync(roadmapPath, 'utf-8');

    // Find the phase section.
    // #3537: padding-tolerant fragment so the caller's resolved padded id
    // matches un-padded ROADMAP headings.
    const phaseEscaped = phaseMarkdownRegexSource(phaseNum);
    const phaseHeaderPattern = new RegExp(`(#{2,4}\\s*Phase\\s+${phaseEscaped}:[^\\n]*)`, 'i');
    const phaseMatch = content.match(phaseHeaderPattern);
    if (!phaseMatch) return;

    const phaseStart = phaseMatch.index;
    const restAfterHeader = content.slice(phaseStart);
    const nextPhaseOffset = restAfterHeader.slice(1).search(/\n#{2,4}\s+Phase\s+\d/i);
    const phaseEnd = nextPhaseOffset >= 0 ? phaseStart + 1 + nextPhaseOffset : content.length;
    const phaseSection = content.slice(phaseStart, phaseEnd);

    // Idempotency: skip if annotation markers already present
    if (
      /\*\*Wave\s+\d+/i.test(phaseSection) ||
      /\*\*Cross-cutting constraints:\*\*/i.test(phaseSection)
    ) return;

    // Find the Plans: section within the phase section
    const plansBlockMatch = phaseSection.match(/(Plans:\s*\n)((?:\s*-\s*\[[ x]\][^\n]*\n?)*)/i);
    if (!plansBlockMatch) return;

    const plansHeader = plansBlockMatch[1];
    const existingList = plansBlockMatch[2];
    const listLines = existingList.split('\n').filter(l => /^\s*-\s*\[/.test(l));

    if (listLines.length === 0) return;

    // Build wave-annotated plan list
    const linesByWave = new Map();
    for (const line of listLines) {
      // Match plan ID from line: "- [ ] 01-01-PLAN.md — ..." or "- [ ] 01-01: ..."
      const idMatch = line.match(/\[\s*[x ]\s*\]\s*([\w-]+?)(?:-PLAN\.md|\.md|:|\s—)/i);
      const planId = idMatch ? idMatch[1] : null;
      const planEntry = planId ? planData.find(p => p.planId === planId) : null;
      const wave = planEntry ? planEntry.wave : 1;
      if (!linesByWave.has(wave)) linesByWave.set(wave, []);
      linesByWave.get(wave).push(line);
    }

    const annotatedLines = [];
    const sortedWaves = [...linesByWave.keys()].sort((a, b) => a - b);
    for (let i = 0; i < sortedWaves.length; i++) {
      const w = sortedWaves[i];
      const waveLines = linesByWave.get(w);
      if (sortedWaves.length > 1) {
        const dep = i > 0 ? ` *(blocked on Wave ${sortedWaves[i - 1]} completion)*` : '';
        annotatedLines.push(`**Wave ${w}**${dep}`);
      }
      annotatedLines.push(...waveLines);
      if (i < sortedWaves.length - 1) annotatedLines.push('');
    }

    // Append cross-cutting constraints subsection if any found
    if (crossCuttingTruths.length > 0) {
      annotatedLines.push('');
      annotatedLines.push('**Cross-cutting constraints:**');
      for (const t of crossCuttingTruths) {
        annotatedLines.push(`- ${t}`);
      }
    }

    const newListBlock = annotatedLines.join('\n') + '\n';
    const newPhaseSection = phaseSection.replace(
      plansBlockMatch[0],
      plansHeader + newListBlock
    );

    const nextContent = content.slice(0, phaseStart) + newPhaseSection + content.slice(phaseEnd);
    if (nextContent === content) return;
    platformWriteSync(roadmapPath, nextContent);
    updated = true;
  });

  output({
    updated,
    phase: phaseNum,
    waves: waves.length,
    cross_cutting_constraints: crossCuttingTruths.length,
  }, raw, updated ? `annotated ${waves.length} wave(s), ${crossCuttingTruths.length} constraint(s)` : 'skipped (already annotated or no plan list)');
}

module.exports = {
  cmdRoadmapGetPhase,
  cmdRoadmapAnalyze,
  cmdRoadmapUpdatePlanProgress,
  cmdRoadmapAnnotateDependencies,
  extractPhaseFieldMultiline,
};

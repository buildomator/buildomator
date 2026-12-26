/**
 * roadmap.update-plan-progress — sync ROADMAP.md progress table + plan checkboxes
 * from on-disk PLAN/SUMMARY counts for a phase.
 *
 * Port of `cmdRoadmapUpdatePlanProgress` from get-shit-done/bin/lib/roadmap.cjs
 * (lines 257–354). Uses `findPhase` for disk stats and `readModifyWriteRoadmapMd`
 * for atomic writes (same pattern as `phase.complete`).
 */
import { findPhase } from './phase.js';
import { countMatchedCompleteSummaries, summaryFileIsComplete, resolveSummaryPath, summaryPairsWithAnyPlan } from './plan-scan.js';
import { readModifyWriteRoadmapMd, replaceInCurrentMilestone } from './phase-roadmap-mutation.js';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { escapeRegex, planningPaths, planRowPattern, phaseChecklistBullet, splitTableRow, findProgressRow } from './helpers.js';
import { GSDError, ErrorClassification } from '../errors.js';
function phaseMarkdownRegexSource(phaseNum) {
    const stripped = String(phaseNum).replace(/^[A-Z]{1,6}-(?=\d)/i, '');
    const match = stripped.match(/^0*(\d+)([A-Z])?((?:\.\d+)*)$/i);
    if (!match)
        return escapeRegex(phaseNum);
    const integer = match[1].replace(/^0+/, '') || '0';
    const letter = match[2] ? escapeRegex(match[2]) : '';
    const decimal = match[3] ? escapeRegex(match[3]) : '';
    return `0*${escapeRegex(integer)}${letter}${decimal}`;
}
export const roadmapUpdatePlanProgress = async (args, projectDir, workstream) => {
    // Support --phase <N> flag form in addition to positional (fixes #2796).
    // execute-phase.md:228 passes --phase so positional-only parsing silently
    // took the literal string "--phase" as the phase value.
    const phaseIdx = args.indexOf('--phase');
    let phaseNum;
    const phaseFlagValue = phaseIdx !== -1 ? args[phaseIdx + 1] : undefined;
    if (phaseIdx !== -1 &&
        phaseFlagValue !== undefined &&
        !String(phaseFlagValue).startsWith('--')) {
        phaseNum = String(phaseFlagValue);
    }
    else {
        // Positional: skip any leading flag tokens in case of mixed invocations.
        const positional = args.filter((a) => !String(a).startsWith('--'));
        phaseNum = positional[0] ? String(positional[0]) : '';
    }
    if (!phaseNum) {
        throw new GSDError('phase number required for roadmap update-plan-progress', ErrorClassification.Validation);
    }
    const phaseResult = await findPhase([phaseNum], projectDir, workstream);
    const info = phaseResult.data;
    if (!info.found) {
        throw new GSDError(`Phase ${phaseNum} not found`, ErrorClassification.Validation);
    }
    const planCount = info.plans.length;
    const phaseAbsDir = join(projectDir, info.directory);
    // Only summaries that pair with a real plan AND read as complete count toward
    // completion, so neither a stray remediation summary nor a plan paused at a
    // checkpoint can tick the phase checkbox.
    const summaryCount = countMatchedCompleteSummaries(info.plans, info.summaries, phaseAbsDir);
    if (planCount === 0) {
        return {
            data: {
                updated: false,
                reason: 'No plans found',
                plan_count: 0,
                summary_count: 0,
            },
        };
    }
    const isComplete = summaryCount >= planCount;
    const status = isComplete ? 'Complete' : summaryCount > 0 ? 'In Progress' : 'Planned';
    const today = new Date().toISOString().split('T')[0];
    const roadmapPath = planningPaths(projectDir, workstream).roadmap;
    if (!existsSync(roadmapPath)) {
        return {
            data: {
                updated: false,
                reason: 'ROADMAP.md not found',
                plan_count: planCount,
                summary_count: summaryCount,
            },
        };
    }
    // A missed edit is reported, not swallowed: a ROADMAP whose table has drifted
    // from the shape this writer expects used to tick the plan checkboxes, leave
    // the row untouched and still report success.
    let rowUpdated = false;
    let rowMissReason = null;
    await readModifyWriteRoadmapMd(projectDir, (roadmapContent) => {
        const phasePattern = phaseMarkdownRegexSource(phaseNum);
        // Progress table row: rewrite the Plans/Status/Completed cells, located by
        // the table's own header rather than by position, so a table with extra or
        // missing columns is written instead of silently skipped.
        const dateField = isComplete ? ` ${today} ` : '  ';
        const lines = roadmapContent.split('\n');
        const found = findProgressRow(lines, phasePattern, phaseNum);
        if ('reason' in found) {
            rowMissReason = found.reason;
        }
        else {
            const { columns } = found;
            const cells = splitTableRow(lines[found.line]);
            if (cells.length <= Math.max(columns.plans, columns.status)) {
                rowMissReason = 'progress table row has fewer cells than its header';
            }
            else {
                cells[columns.plans] = ` ${summaryCount}/${planCount} `;
                cells[columns.status] = ` ${status.padEnd(11)}`;
                if (columns.completed !== -1 && columns.completed < cells.length) {
                    cells[columns.completed] = dateField;
                }
                lines[found.line] = '|' + cells.join('|') + '|';
                roadmapContent = lines.join('\n');
                // A re-run that changes no bytes is still a hit, so idempotence is not
                // reported as a failure.
                rowUpdated = true;
            }
        }
        const planCountPattern = new RegExp(`(#{2,4}\\s*Phase\\s+${phasePattern}(?=[:\\s])(?:(?!\\n#{2,4})[\\s\\S])*?\\*\\*Plans:\\*\\*[ \\t]*)[^\\n]+`, 'i');
        const planCountText = isComplete
            ? `${summaryCount}/${planCount} plans complete`
            : `${summaryCount}/${planCount} plans executed`;
        roadmapContent = replaceInCurrentMilestone(roadmapContent, planCountPattern, `$1${planCountText}`);
        if (isComplete) {
            roadmapContent = replaceInCurrentMilestone(roadmapContent, phaseChecklistBullet(phasePattern), `$1x$2 (completed ${today})`);
        }
        const summaries = info.summaries;
        for (const summaryFile of summaries) {
            // A paused/partial summary must not tick its plan's checkbox.
            if (!summaryFileIsComplete(resolveSummaryPath(phaseAbsDir, summaryFile)))
                continue;
            const planId = summaryFile.replace('-SUMMARY.md', '').replace('SUMMARY.md', '');
            if (!planId)
                continue;
            // A summary ticks a row only when it pairs with a live plan (#5542).
            if (!summaryPairsWithAnyPlan(info.plans, summaryFile))
                continue;
            roadmapContent = roadmapContent.replace(planRowPattern(planId), '$1x$2');
        }
        return roadmapContent;
    }, workstream);
    return {
        data: {
            updated: true,
            row_updated: rowUpdated,
            ...(rowUpdated ? {} : { reason: rowMissReason }),
            phase: phaseNum,
            plan_count: planCount,
            summary_count: summaryCount,
            status,
            complete: isComplete,
        },
    };
};
//# sourceMappingURL=roadmap-update-plan-progress.js.map
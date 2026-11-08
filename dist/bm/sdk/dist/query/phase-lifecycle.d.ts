/**
 * Phase lifecycle handlers — add, insert, scaffold operations.
 *
 * Ported from get-shit-done/bin/lib/phase.cjs and commands.cjs.
 * Provides phaseAdd (append phase), phaseAddBatch (append multiple phases),
 * phaseInsert (decimal phase insertion), and phaseScaffold (template file/directory creation).
 *
 * Shared helpers replaceInCurrentMilestone and readModifyWriteRoadmapMd
 * are exported for use by downstream handlers (phaseComplete in Plan 03).
 *
 * @example
 * ```typescript
 * import { phaseAdd, phaseInsert, phaseScaffold } from './phase-lifecycle.js';
 *
 * await phaseAdd(['New Feature'], '/project');
 * await phaseInsert(['10', 'Urgent Fix'], '/project');
 * await phaseScaffold(['context', '9'], '/project');
 * ```
 */
import type { QueryHandler } from './utils.js';
import { readModifyWriteRoadmapMd, replaceInCurrentMilestone } from './phase-roadmap-mutation.js';
export { readModifyWriteRoadmapMd, replaceInCurrentMilestone };
/**
 * Query handler for phase.add.
 *
 * Port of cmdPhaseAdd from phase.cjs lines 312-392.
 * Creates a new phase directory with .gitkeep, appends a phase section
 * to ROADMAP.md before the last "---" separator.
 *
 * @param args - description (required), optional customId, optional --dry-run flag.
 *   Recognized flags: --dry-run (compute result without writing to disk).
 *   Any other --flag argument is rejected with a validation error.
 * @param projectDir - Project root directory
 * @returns QueryResult with { phase_number, padded, name, slug, directory, naming_mode }
 *   In --dry-run mode also includes { dry_run: true, roadmap_entry: string }
 */
export declare const phaseAdd: QueryHandler;
/**
 * Query handler for phase.add-batch.
 *
 * Port of cmdPhaseAddBatch from phase.cjs lines 411-478.
 * Appends multiple phases in one locked ROADMAP pass (sequential or custom naming).
 *
 * @param args - Either `--descriptions` followed by a JSON array string, or one description per arg (`--raw` ignored)
 */
export declare const phaseAddBatch: QueryHandler;
/**
 * Query handler for phase.insert.
 *
 * Port of cmdPhaseInsert from phase.cjs lines 394-492.
 * Creates a decimal phase directory after a target phase, inserting
 * the phase section in ROADMAP.md after the target.
 *
 * @param args - args[0]: afterPhase (required), args[1]: description (required)
 * @param projectDir - Project root directory
 * @returns QueryResult with { phase_number, after_phase, name, slug, directory }
 */
export declare const phaseInsert: QueryHandler;
export declare const phaseScaffold: QueryHandler;
/**
 * Query handler for phase.remove.
 *
 * Port of cmdPhaseRemove from phase.cjs lines 597-661.
 * Deletes phase directory, renumbers subsequent phases on disk,
 * updates ROADMAP.md (removes section + renumbers), and decrements
 * STATE.md total_phases count.
 *
 * @param args - args[0]: targetPhase (required), args[1]: '--force' (optional)
 * @param projectDir - Project root directory
 * @returns QueryResult with { removed, directory_deleted, renamed_directories, renamed_files, roadmap_updated, state_updated }
 */
export declare const phaseRemove: QueryHandler;
/**
 * A milestone token compared by identity, not spelling: `v1.1`, `V1.1` and
 * ` 1.1 ` name one milestone, and a hand-decorated Progress cell (`**v1.1**`,
 * `` `v1.1` ``, `v1.1 (current)`, `[v1.1](ROADMAP.md#v11)`) names its first
 * whitespace-separated token. Absent or blank values normalize to ''. (#5165)
 */
export declare function normalizeMilestoneToken(value: unknown): string;
interface ProgressTable {
    columns: string[];
    rows: Record<string, string>[];
}
/**
 * Find the phase Progress table in ROADMAP content: a pipe table whose header
 * names Phase, a Plans column, Status and Completed. Both the 4-column form
 * (Phase | Plans | Status | Completed) and the milestone-grouped 5-column form
 * (Phase | Milestone | Plans | Status | Completed) are recognized.
 */
export declare function locateProgressTable(content: string): ProgressTable | null;
/**
 * Derive completed_phases, total_phases and total_plans from the Progress
 * table. When the table carries a Milestone column and a milestone is named,
 * only that milestone's rows count; a named milestone that matches no row
 * yields nulls (nothing countable) rather than a foreign count. (#5165)
 */
export declare function deriveProgressFromRoadmap(scope: string, milestone?: string | null): {
    completedPhases: number | null;
    totalPhases: number | null;
    totalPlans: number | null;
};
/**
 * Is STATE.md already positioned PAST phase `phaseNum`? True when its current
 * phase (frontmatter `current_phase`, else the body `Current Phase` / `Phase`
 * field's leading phase token) compares greater than `phaseNum`. Re-completing
 * a phase STATE has already moved past must not rewind the position. An absent
 * or unparseable current phase is "not past". (#5165)
 */
export declare function isStatePastPhase(rawState: string, phaseNum: string): boolean;
/**
 * Query handler for phase.complete.
 *
 * Port of cmdPhaseComplete from phase.cjs lines 663-932.
 * Marks a phase as done — updates ROADMAP.md (checkbox, progress table,
 * plan count, plan checkboxes), REQUIREMENTS.md (requirement checkboxes,
 * traceability table), and STATE.md (current phase, status, progress,
 * performance metrics) atomically with per-file locks.
 *
 * @param args - args[0]: phaseNum (required)
 * @param projectDir - Project root directory
 * @returns QueryResult with completion details and warnings
 */
export declare const phaseComplete: QueryHandler;
/**
 * Query handler for phases.clear.
 *
 * Port of cmdPhasesClear from milestone.cjs lines 250-277.
 * Deletes all phase directories except 999.x backlog phases.
 * Requires --confirm flag to proceed.
 *
 * @param args - args[0]: '--confirm' to proceed (optional)
 * @param projectDir - Project root directory
 * @returns QueryResult with { cleared: count }
 */
export declare const phasesClear: QueryHandler;
/**
 * Query handler for phases.archive.
 *
 * Extracted from cmdMilestoneComplete, milestone.cjs lines 210-227.
 * Moves milestone phase directories to milestones/{version}-phases/.
 *
 * @param args - args[0]: version string (e.g., "v3.0")
 * @param projectDir - Project root directory
 * @returns QueryResult with { archived: count, version, archive_directory }
 */
export declare const phasesList: QueryHandler;
export declare const phaseNextDecimal: QueryHandler;
export declare const phasesArchive: QueryHandler;
/**
 * Query handler for `milestone.complete` — port of `cmdMilestoneComplete` from `milestone.cjs`.
 */
export declare const milestoneComplete: QueryHandler;
//# sourceMappingURL=phase-lifecycle.d.ts.map
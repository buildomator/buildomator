/**
 * Shared query helpers — cross-cutting utility functions used across query modules.
 *
 * Ported from get-shit-done/bin/lib/core.cjs and state.cjs.
 * Provides phase name normalization, path handling, regex escaping,
 * and STATE.md field extraction.
 *
 * @example
 * ```typescript
 * import { normalizePhaseName, planningPaths } from './helpers.js';
 *
 * normalizePhaseName('9');     // '09'
 * normalizePhaseName('CK-01'); // '01'
 *
 * const paths = planningPaths('/project');
 * // { planning: '/project/.planning', state: '/project/.planning/STATE.md', ... }
 * ```
 */
export { SUPPORTED_RUNTIMES, type Runtime } from '../model-catalog.js';
import { type Runtime } from '../model-catalog.js';
import { type PlanningPaths } from './workspace.js';
export { stateExtractField } from './state-document.js';
/**
 * Resolve the per-runtime config directory, mirroring
 * `bin/install.js:getGlobalDir()`. Agents live at `<configDir>/agents`.
 */
export declare function getRuntimeConfigDir(runtime: Runtime): string;
/**
 * Detect the invoking runtime using issue #2402 precedence:
 *   1. `GSD_RUNTIME` env var
 *   2. `config.runtime` field (from `.planning/config.json` when loaded)
 *   3. Fallback to `'claude'`
 *
 * Unknown values fall through to the next tier rather than throwing, so
 * stale env values don't hard-block workflows.
 */
export declare function detectRuntime(config?: {
    runtime?: unknown;
}): Runtime;
/**
 * Resolve the GSD agents directory for a given runtime.
 *
 * Precedence:
 *   1. `GSD_AGENTS_DIR` — explicit SDK override (wins over runtime selection)
 *   2. `<getRuntimeConfigDir(runtime)>/agents` — installer-parity default
 *
 * Defaults to Claude when no runtime is passed, matching prior behavior
 * (see `init-runner.ts`, which is Claude-only by design).
 */
export declare function resolveAgentsDir(runtime?: Runtime): string;
/**
 * Resolve the runtime-global skills base directory.
 *
 * Most runtimes store global skills under `<configDir>/skills`.
 * `cline` is rules-based and has no global skills directory.
 */
export declare function resolveGlobalSkillsBase(runtime: Runtime): string | null;
/**
 * Render a human-readable runtime-global skills base path.
 * Uses `~` when the path lives under the current home dir.
 * Returns a displayable string for unsupported runtimes (never null).
 */
export declare function renderGlobalSkillsBaseDisplayPath(runtime: Runtime): string;
/** Resolve one runtime-global skill directory, or `null` when unsupported. */
export declare function resolveGlobalSkillDir(runtime: Runtime, skillName: string): string | null;
/** Resolve the canonical SKILL.md path for one runtime-global skill. */
export declare function resolveGlobalSkillMarkdownPath(runtime: Runtime, skillName: string): string | null;
/**
 * Render a human-readable global skill path for warnings.
 * Uses `~` when the path lives under the current home dir.
 */
export declare function renderGlobalSkillDisplayPath(runtime: Runtime, skillName: string): string;
/** Paths to common .planning files. */
export type { PlanningPaths } from './workspace.js';
/**
 * Escape regex special characters in a string.
 *
 * @param value - String to escape
 * @returns String with regex special characters escaped
 */
export declare function escapeRegex(value: string): string;
/**
 * Normalize a phase identifier to a canonical form.
 *
 * Strips optional project code prefix (e.g., 'CK-01' -> '01'),
 * pads numeric part to 2 digits, preserves letter suffix and decimal parts.
 *
 * @param phase - Phase identifier string
 * @returns Normalized phase name
 */
export declare function normalizePhaseName(phase: string): string;
/**
 * Compare two phase directory names for sorting.
 *
 * Handles numeric, letter-suffixed, and decimal phases.
 * Falls back to string comparison for custom IDs.
 *
 * @param a - First phase directory name
 * @param b - Second phase directory name
 * @returns Negative if a < b, positive if a > b, 0 if equal
 */
export declare function comparePhaseNum(a: string, b: string): number;
/**
 * Blank out fenced code blocks so scanners cannot mint phantom matches from
 * example markdown. Every character inside a fence (and the fence lines
 * themselves) is replaced with a space, except newlines. The output has the
 * exact same length and every newline sits at the exact same offset as in the
 * input, so callers can keep slicing the ORIGINAL content at match indices
 * discovered on the masked copy.
 */
export declare function maskFencedBlocks(content: string): string;
/**
 * The checkbox-row regex for one plan id. By default it matches an UNCHECKED
 * row (the tick target); `anyState` matches either box state, for presence
 * detection; `anchored` pins the row to a line start. Group 1 is the opening
 * `- [`, group 2 the rest after the box, so a caller ticks with `$1x$2`.
 */
export declare function planRowPattern(planId: string, opts?: {
    anchored?: boolean;
    anyState?: boolean;
}): RegExp;
/**
 * The phase-checklist bullet grammar, defined once for the writer (#5545).
 * Line-anchored, horizontal whitespace only, and at most one optional `**` (or
 * `__`) before the label, so a bullet that merely MENTIONS "Phase N" is not the
 * phase's bullet and no `\s` can run past the line end (which used to land the
 * `(completed ...)` annotation on the NEXT line). The trailing lookahead only
 * peeks: the label must be followed by `:`, whitespace or end of line, so
 * `Phase 2.1` is not `Phase 2`. Group 1 is the opening `- [`, group 2 the rest
 * of the line after the box.
 */
export declare function phaseChecklistBullet(phaseSource: string, anyState?: boolean): RegExp;
/**
 * Does this single table cell address the given phase? Real roadmaps write the
 * cell as `5.`, `5`, `Phase 5` or `**5. Name**`, so it is matched by shape. The
 * trailing lookahead only peeks, so `5` never claims `5.1` or `50`.
 */
export declare function phaseCellMatches(cell: string, phaseSource: string): boolean;
/**
 * Cells of a markdown table row, without the empties that splitting on `|`
 * produces at each end. Interior whitespace is kept so a rewritten row keeps
 * the table's spacing.
 */
export declare function splitTableRow(row: string): string[];
/**
 * Locate the Plans/Status/Completed columns of a progress table from its header
 * row, so a table carrying extra columns or missing one is still written.
 * `Plans Complete` also contains "complete", so plans is claimed first.
 */
export declare function progressColumnMap(header: string | null): {
    plans: number;
    status: number;
    completed: number;
} | null;
/**
 * Find a phase's row in a progress table by reading the table's header rather
 * than assuming where anything sits. Addressing these cells by position is what
 * made a 3 or 6 column table a silent no-op in both engines.
 */
export declare function findProgressRow(lines: string[], phasePattern: string, phaseNum: string | number): {
    line: number;
    columns: {
        plans: number;
        status: number;
        completed: number;
    };
} | {
    reason: string;
};
/** A fence-masked view of some content, plus the inverse that puts the blocks back. */
export interface FenceMask {
    /** The content with every fenced block (delimiters and body) replaced by one placeholder line. */
    masked: string;
    /**
     * Put the fenced blocks back into `edited` (the masked text after an edit). Returns `null` when
     * a placeholder was lost or duplicated by the edit, so the caller can refuse to write.
     */
    restore(edited: string): string | null;
}
/**
 * Hide every fenced code block from a line-oriented edit (#5460). Writers that
 * locate a field with a `^Field:.*$`-style pattern match a fenced EXAMPLE of the
 * field as readily as the live line, so the example got the new value and the
 * live line stayed stale. Each block (fence lines included, same fence grammar
 * as maskFencedBlocks) is swapped for one placeholder line; `restore` splices the
 * blocks back byte for byte. An unterminated fence masks to the end of the
 * content. Content without a fence is returned as given.
 */
export declare function maskFences(content: string): FenceMask;
/**
 * Extract the phase token from a directory name.
 *
 * Supports: '01-name', '1009A-name', '999.6-name', 'CK-01-name', 'PROJ-42-name'.
 *
 * @param dirName - Directory name to extract token from
 * @returns The token portion (e.g. '01', '1009A', '999.6', 'PROJ-42')
 */
export declare function extractPhaseToken(dirName: string): string;
/**
 * Check if a directory name's phase token matches the normalized phase exactly.
 *
 * Case-insensitive comparison for the token portion.
 *
 * @param dirName - Directory name to check
 * @param normalized - Normalized phase name to match against
 * @returns True if the directory matches the phase
 */
export declare function phaseTokenMatches(dirName: string, normalized: string): boolean;
/**
 * Convert a path to POSIX format (forward slashes).
 *
 * @param p - Path to convert
 * @returns Path with all separators as forward slashes
 */
export declare function toPosixPath(p: string): string;
/**
 * Normalize markdown content for consistent formatting.
 *
 * Port of `normalizeMd` from core.cjs lines 434-529.
 * Applies: CRLF normalization, blank lines around headings/fences/lists,
 * blank line collapsing (3+ to 2), terminal newline.
 *
 * @param content - Markdown content to normalize
 * @returns Normalized markdown string
 */
export declare function normalizeMd(content: string): string;
/**
 * Get common .planning file paths for a project directory.
 *
 * When `workstream` is provided, all paths are rooted under
 * `.planning/workstreams/<workstream>` instead of `.planning`.
 * All paths returned in POSIX format.
 *
 * @param projectDir - Root project directory
 * @param workstream - Optional workstream name
 * @returns Object with paths to common .planning files
 */
export declare function planningPaths(projectDir: string, workstream?: string): PlanningPaths;
/**
 * Walk up from `startDir` to find the project root that owns `.planning/`.
 *
 * Ported from `get-shit-done/bin/lib/core.cjs:findProjectRoot` so that
 * `gsd-sdk query` resolves the same parent `.planning/` root as the legacy
 * `gsd-tools.cjs` CLI when invoked inside a `sub_repos`-listed child repo.
 *
 * Detection strategy (checked in order for each ancestor, up to
 * `FIND_PROJECT_ROOT_MAX_DEPTH` levels):
 *   1. `startDir` itself has `.planning/` — return it unchanged (#1362).
 *   2. Parent has `.planning/config.json` with `sub_repos` listing the
 *      immediate child segment of the starting directory.
 *   3. Parent has `.planning/config.json` with `multiRepo: true` (legacy).
 *   4. Parent has `.planning/` AND an ancestor of `startDir` (up to the
 *      candidate parent) contains `.git` (heuristic fallback), applied only
 *      when no nested `.git` sits between the start dir and the parent
 *      (a nested child repo boundary is never crossed by the heuristic).
 *
 * Returns `startDir` unchanged when no ancestor `.planning/` is found
 * (first-run or single-repo projects). Never walks above the user's home
 * directory.
 *
 * All filesystem errors are swallowed — a missing or unparseable
 * `config.json` falls back to the `.git` heuristic, and unreadable
 * directories terminate the walk at that level.
 */
export declare function findProjectRoot(startDir: string): string;
/**
 * Resolve a user-supplied path against the project and ensure it cannot escape
 * the real project root (prefix checks are insufficient; symlinks are handled
 * via realpath).
 *
 * @param projectDir - Project root directory
 * @param userPath - Relative or absolute path from user input
 * @returns Canonical resolved path within the project
 */
export declare function resolvePathUnderProject(projectDir: string, userPath: string): Promise<string>;
/** Port of `sanitizeForPrompt` from `security.cjs`. */
export declare function sanitizeForPrompt(text: string): string;
/** Port of `sanitizeForDisplay` from `security.cjs` (matches CLI JSON). */
export declare function sanitizeForDisplay(text: string): string;
//# sourceMappingURL=helpers.d.ts.map
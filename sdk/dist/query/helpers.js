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
import { join, dirname, relative, resolve, isAbsolute, normalize, parse as parsePath, sep as pathSep } from 'node:path';
import { realpath } from 'node:fs/promises';
import { existsSync, statSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { GSDError, ErrorClassification } from '../errors.js';
export { SUPPORTED_RUNTIMES } from '../model-catalog.js';
import { SUPPORTED_RUNTIMES } from '../model-catalog.js';
import { workspacePlanningPaths, resolveWorkspaceContext } from './workspace.js';
export { stateExtractField } from './state-document.js';
import { relPlanningPath, validateWorkstreamName } from '../workstream-utils.js';
// ─── Runtime-aware agents directory resolution ─────────────────────────────
function expandTilde(p) {
    return p.startsWith('~/') || p === '~' ? join(homedir(), p.slice(1)) : p;
}
/**
 * Resolve the per-runtime config directory, mirroring
 * `bin/install.js:getGlobalDir()`. Agents live at `<configDir>/agents`.
 */
export function getRuntimeConfigDir(runtime) {
    switch (runtime) {
        case 'claude':
            return process.env.CLAUDE_CONFIG_DIR
                ? expandTilde(process.env.CLAUDE_CONFIG_DIR)
                : join(homedir(), '.claude');
        case 'opencode':
            if (process.env.OPENCODE_CONFIG_DIR)
                return expandTilde(process.env.OPENCODE_CONFIG_DIR);
            if (process.env.OPENCODE_CONFIG)
                return dirname(expandTilde(process.env.OPENCODE_CONFIG));
            if (process.env.XDG_CONFIG_HOME)
                return join(expandTilde(process.env.XDG_CONFIG_HOME), 'opencode');
            return join(homedir(), '.config', 'opencode');
        case 'kilo':
            if (process.env.KILO_CONFIG_DIR)
                return expandTilde(process.env.KILO_CONFIG_DIR);
            if (process.env.KILO_CONFIG)
                return dirname(expandTilde(process.env.KILO_CONFIG));
            if (process.env.XDG_CONFIG_HOME)
                return join(expandTilde(process.env.XDG_CONFIG_HOME), 'kilo');
            return join(homedir(), '.config', 'kilo');
        case 'gemini':
            return process.env.GEMINI_CONFIG_DIR ? expandTilde(process.env.GEMINI_CONFIG_DIR) : join(homedir(), '.gemini');
        case 'codex':
            return process.env.CODEX_HOME ? expandTilde(process.env.CODEX_HOME) : join(homedir(), '.codex');
        case 'copilot':
            return process.env.COPILOT_CONFIG_DIR ? expandTilde(process.env.COPILOT_CONFIG_DIR) : join(homedir(), '.copilot');
        case 'antigravity':
            return process.env.ANTIGRAVITY_CONFIG_DIR ? expandTilde(process.env.ANTIGRAVITY_CONFIG_DIR) : join(homedir(), '.gemini', 'antigravity');
        case 'cursor':
            return process.env.CURSOR_CONFIG_DIR ? expandTilde(process.env.CURSOR_CONFIG_DIR) : join(homedir(), '.cursor');
        case 'windsurf':
            return process.env.WINDSURF_CONFIG_DIR ? expandTilde(process.env.WINDSURF_CONFIG_DIR) : join(homedir(), '.codeium', 'windsurf');
        case 'augment':
            return process.env.AUGMENT_CONFIG_DIR ? expandTilde(process.env.AUGMENT_CONFIG_DIR) : join(homedir(), '.augment');
        case 'trae':
            return process.env.TRAE_CONFIG_DIR ? expandTilde(process.env.TRAE_CONFIG_DIR) : join(homedir(), '.trae');
        case 'qwen':
            return process.env.QWEN_CONFIG_DIR ? expandTilde(process.env.QWEN_CONFIG_DIR) : join(homedir(), '.qwen');
        case 'codebuddy':
            return process.env.CODEBUDDY_CONFIG_DIR ? expandTilde(process.env.CODEBUDDY_CONFIG_DIR) : join(homedir(), '.codebuddy');
        case 'cline':
            return process.env.CLINE_CONFIG_DIR ? expandTilde(process.env.CLINE_CONFIG_DIR) : join(homedir(), '.cline');
        case 'hermes':
            return process.env.HERMES_HOME ? expandTilde(process.env.HERMES_HOME) : join(homedir(), '.hermes');
        default:
            throw new Error(`Unknown runtime: ${String(runtime)}`);
    }
}
/**
 * Detect the invoking runtime using issue #2402 precedence:
 *   1. `GSD_RUNTIME` env var
 *   2. `config.runtime` field (from `.planning/config.json` when loaded)
 *   3. Fallback to `'claude'`
 *
 * Unknown values fall through to the next tier rather than throwing, so
 * stale env values don't hard-block workflows.
 */
export function detectRuntime(config) {
    const envValue = process.env.GSD_RUNTIME;
    if (envValue && SUPPORTED_RUNTIMES.includes(envValue)) {
        return envValue;
    }
    const configValue = config?.runtime;
    if (typeof configValue === 'string' && SUPPORTED_RUNTIMES.includes(configValue)) {
        return configValue;
    }
    return 'claude';
}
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
export function resolveAgentsDir(runtime = 'claude') {
    if (process.env.GSD_AGENTS_DIR)
        return process.env.GSD_AGENTS_DIR;
    return join(getRuntimeConfigDir(runtime), 'agents');
}
/**
 * Resolve the runtime-global skills base directory.
 *
 * Most runtimes store global skills under `<configDir>/skills`.
 * `cline` is rules-based and has no global skills directory.
 */
export function resolveGlobalSkillsBase(runtime) {
    if (runtime === 'cline')
        return null;
    return join(getRuntimeConfigDir(runtime), 'skills');
}
/**
 * Render a human-readable runtime-global skills base path.
 * Uses `~` when the path lives under the current home dir.
 * Returns a displayable string for unsupported runtimes (never null).
 */
export function renderGlobalSkillsBaseDisplayPath(runtime) {
    const base = resolveGlobalSkillsBase(runtime);
    if (!base)
        return `(${runtime} does not use a skills directory)`;
    const home = homedir();
    const homeWithSep = home.endsWith(pathSep) ? home : `${home}${pathSep}`;
    return (base === home || base.startsWith(homeWithSep)) ? `~${base.slice(home.length)}` : base;
}
/** Resolve one runtime-global skill directory, or `null` when unsupported. */
export function resolveGlobalSkillDir(runtime, skillName) {
    const base = resolveGlobalSkillsBase(runtime);
    if (base === null)
        return null;
    const candidate = resolve(base, skillName);
    const rel = relative(base, candidate);
    if (!skillName || rel.startsWith('..') || isAbsolute(rel))
        return null;
    return candidate;
}
/** Resolve the canonical SKILL.md path for one runtime-global skill. */
export function resolveGlobalSkillMarkdownPath(runtime, skillName) {
    const dir = resolveGlobalSkillDir(runtime, skillName);
    if (dir === null)
        return null;
    return join(dir, 'SKILL.md');
}
/**
 * Render a human-readable global skill path for warnings.
 * Uses `~` when the path lives under the current home dir.
 */
export function renderGlobalSkillDisplayPath(runtime, skillName) {
    const dir = resolveGlobalSkillDir(runtime, skillName);
    if (!dir)
        return `(${runtime} does not use a skills directory)`;
    const home = homedir();
    const homeWithSep = home.endsWith(pathSep) ? home : `${home}${pathSep}`;
    return (dir === home || dir.startsWith(homeWithSep)) ? `~${dir.slice(home.length)}` : dir;
}
// ─── escapeRegex ────────────────────────────────────────────────────────────
/**
 * Escape regex special characters in a string.
 *
 * @param value - String to escape
 * @returns String with regex special characters escaped
 */
export function escapeRegex(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
// ─── normalizePhaseName ─────────────────────────────────────────────────────
/**
 * Normalize a phase identifier to a canonical form.
 *
 * Strips optional project code prefix (e.g., 'CK-01' -> '01'),
 * pads numeric part to 2 digits, preserves letter suffix and decimal parts.
 *
 * @param phase - Phase identifier string
 * @returns Normalized phase name
 */
export function normalizePhaseName(phase) {
    const str = String(phase);
    // Strip optional project_code prefix (e.g., 'CK-01' -> '01')
    const stripped = str.replace(/^[A-Z]{1,6}-(?=\d)/, '');
    // Standard numeric phases: 1, 01, 12A, 12.1
    const match = stripped.match(/^(\d+)([A-Z])?((?:\.\d+)*)/i);
    if (match) {
        const padded = match[1].padStart(2, '0');
        const letter = match[2] ? match[2].toUpperCase() : '';
        const decimal = match[3] || '';
        return padded + letter + decimal;
    }
    // Custom phase IDs (e.g. PROJ-42, AUTH-101): return as-is
    return str;
}
// ─── comparePhaseNum ────────────────────────────────────────────────────────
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
export function comparePhaseNum(a, b) {
    // Strip optional project_code prefix before comparing
    const sa = String(a).replace(/^[A-Z]{1,6}-/, '');
    const sb = String(b).replace(/^[A-Z]{1,6}-/, '');
    const pa = sa.match(/^(\d+)([A-Z])?((?:\.\d+)*)/i);
    const pb = sb.match(/^(\d+)([A-Z])?((?:\.\d+)*)/i);
    // If either is non-numeric (custom ID), fall back to string comparison
    if (!pa || !pb)
        return String(a).localeCompare(String(b));
    const intDiff = parseInt(pa[1], 10) - parseInt(pb[1], 10);
    if (intDiff !== 0)
        return intDiff;
    // No letter sorts before letter: 12 < 12A < 12B
    const la = (pa[2] || '').toUpperCase();
    const lb = (pb[2] || '').toUpperCase();
    if (la !== lb) {
        if (!la)
            return -1;
        if (!lb)
            return 1;
        return la < lb ? -1 : 1;
    }
    // Segment-by-segment decimal comparison: 12A < 12A.1 < 12A.1.2 < 12A.2
    const aDecParts = pa[3] ? pa[3].slice(1).split('.').map(p => parseInt(p, 10)) : [];
    const bDecParts = pb[3] ? pb[3].slice(1).split('.').map(p => parseInt(p, 10)) : [];
    const maxLen = Math.max(aDecParts.length, bDecParts.length);
    if (aDecParts.length === 0 && bDecParts.length > 0)
        return -1;
    if (bDecParts.length === 0 && aDecParts.length > 0)
        return 1;
    for (let i = 0; i < maxLen; i++) {
        const av = Number.isFinite(aDecParts[i]) ? aDecParts[i] : 0;
        const bv = Number.isFinite(bDecParts[i]) ? bDecParts[i] : 0;
        if (av !== bv)
            return av - bv;
    }
    return 0;
}
// ─── maskFencedBlocks ───────────────────────────────────────────────────────
/**
 * Blank out fenced code blocks so scanners cannot mint phantom matches from
 * example markdown. Every character inside a fence (and the fence lines
 * themselves) is replaced with a space, except newlines. The output has the
 * exact same length and every newline sits at the exact same offset as in the
 * input, so callers can keep slicing the ORIGINAL content at match indices
 * discovered on the masked copy.
 */
export function maskFencedBlocks(content) {
    const lines = String(content).split('\n');
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trimStart();
        const isFence = trimmed.startsWith('```') || trimmed.startsWith('~~~');
        if (isFence) {
            lines[i] = ' '.repeat(lines[i].length);
            inFence = !inFence;
            continue;
        }
        if (inFence) {
            lines[i] = ' '.repeat(lines[i].length);
        }
    }
    return lines.join('\n');
}
// ─── ROADMAP checkbox writer grammar ────────────────────────────────────────
// Ends a plan id inside a ROADMAP checkbox row, so `47-1` never matches the
// start of `47-10-PLAN.md`. The id ends at `.md` or at any character that is
// not a word character or a `.`/`-` followed by a digit: a dotted sub-id
// (`01-01.1`) or a longer numeric id (`05-01-02`) is a distinct plan, while
// sentence punctuation (`01-01. Setup`) and a slug (`05-01-scaffold`) still
// end the id. (#5542)
const PLAN_ID_ROW_BOUNDARY_SOURCE = '(?=\\.md|(?!\\w|[.-]\\d))';
/**
 * The checkbox-row regex for one plan id. By default it matches an UNCHECKED
 * row (the tick target); `anyState` matches either box state, for presence
 * detection; `anchored` pins the row to a line start. Group 1 is the opening
 * `- [`, group 2 the rest after the box, so a caller ticks with `$1x$2`.
 */
export function planRowPattern(planId, opts = {}) {
    const box = opts.anyState ? '[x ]' : ' ';
    const lead = opts.anchored ? '^(\\s*-\\s*\\[)' : '(-\\s*\\[)';
    return new RegExp(`${lead}${box}(\\]\\s*(?:\\*\\*)?${escapeRegex(planId)}${PLAN_ID_ROW_BOUNDARY_SOURCE}(?:\\*\\*)?)`, 'i');
}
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
export function phaseChecklistBullet(phaseSource, anyState = false) {
    return new RegExp(`^([ \\t]*-[ \\t]*\\[)${anyState ? '[ x]' : ' '}(\\][ \\t]*(?:\\*\\*|__)?[ \\t]*Phase[ \\t]+${phaseSource}(?=[:\\s]|$)[^\\n]*)`, 'im');
}
/**
 * Does this single table cell address the given phase? Real roadmaps write the
 * cell as `5.`, `5`, `Phase 5` or `**5. Name**`, so it is matched by shape. The
 * trailing lookahead only peeks, so `5` never claims `5.1` or `50`.
 */
export function phaseCellMatches(cell, phaseSource) {
    return new RegExp(`^[ \\t]*(?:\\*\\*|__)?[ \\t]*(?:Phase[ \\t]+)?${phaseSource}\\.?(?=[ \\t*_]|$)`, 'i').test(String(cell));
}
/**
 * Cells of a markdown table row, without the empties that splitting on `|`
 * produces at each end. Interior whitespace is kept so a rewritten row keeps
 * the table's spacing.
 */
export function splitTableRow(row) {
    const parts = String(row).split('|');
    if (parts.length < 3)
        return [];
    return parts.slice(1, -1);
}
/**
 * Locate the Plans/Status/Completed columns of a progress table from its header
 * row, so a table carrying extra columns or missing one is still written.
 * `Plans Complete` also contains "complete", so plans is claimed first.
 */
export function progressColumnMap(header) {
    const cells = splitTableRow(header || '').map((c) => c.trim().toLowerCase());
    if (cells.length === 0)
        return null;
    const plans = cells.findIndex((c) => c.includes('plan'));
    const status = cells.findIndex((c) => c.includes('status'));
    const completed = cells.findIndex((c, i) => i !== plans && /complet/.test(c));
    if (plans === -1 || status === -1)
        return null;
    return { plans, status, completed };
}
/**
 * Find a phase's row in a progress table by reading the table's header rather
 * than assuming where anything sits. Addressing these cells by position is what
 * made a 3 or 6 column table a silent no-op in both engines.
 */
export function findProgressRow(lines, phasePattern, phaseNum) {
    let sawTable = false;
    let i = 0;
    while (i < lines.length) {
        if (!/^[ \t]*\|/.test(lines[i])) {
            i++;
            continue;
        }
        const start = i;
        while (i < lines.length && /^[ \t]*\|/.test(lines[i]))
            i++;
        const columns = progressColumnMap(lines[start]);
        if (!columns)
            continue;
        sawTable = true;
        const headerCells = splitTableRow(lines[start]).map((c) => c.trim().toLowerCase());
        const phaseCol = Math.max(0, headerCells.findIndex((c) => c.includes('phase')));
        // start is the header, start + 1 the `|---|` separator.
        for (let r = start + 2; r < i; r++) {
            const cells = splitTableRow(lines[r]);
            if (cells.length <= phaseCol)
                continue;
            if (phaseCellMatches(cells[phaseCol], phasePattern))
                return { line: r, columns };
        }
    }
    return {
        reason: sawTable
            ? `no progress table row addressing phase ${phaseNum}`
            : 'no progress table with Plans and Status columns found',
    };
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
export function maskFences(content) {
    const identity = { masked: content, restore: (edited) => edited };
    if (typeof content !== 'string' || content.length === 0)
        return identity;
    const lines = content.split('\n');
    const isFence = (line) => {
        const t = line.trimStart();
        return t.startsWith('```') || t.startsWith('~~~');
    };
    let nonce = 0;
    while (content.includes(`<!-- gsd-masked-fence-${nonce}-`))
        nonce += 1;
    const placeholder = (i) => `<!-- gsd-masked-fence-${nonce}-${i} -->`;
    const kept = [];
    const originals = [];
    for (let i = 0; i < lines.length; i++) {
        if (!isFence(lines[i])) {
            kept.push(lines[i]);
            continue;
        }
        let end = i + 1;
        while (end < lines.length && !isFence(lines[end]))
            end++;
        if (end >= lines.length)
            end = lines.length - 1;
        originals.push(lines.slice(i, end + 1).join('\n'));
        kept.push(placeholder(originals.length - 1));
        i = end;
    }
    if (originals.length === 0)
        return identity;
    return {
        masked: kept.join('\n'),
        restore(edited) {
            if (typeof edited !== 'string')
                return null;
            let restored = edited;
            for (let i = 0; i < originals.length; i++) {
                const marker = placeholder(i);
                const at = restored.indexOf(marker);
                if (at === -1 || restored.indexOf(marker, at + marker.length) !== -1)
                    return null;
                restored = restored.slice(0, at) + originals[i] + restored.slice(at + marker.length);
            }
            return restored;
        },
    };
}
// ─── extractPhaseToken ──────────────────────────────────────────────────────
/**
 * Extract the phase token from a directory name.
 *
 * Supports: '01-name', '1009A-name', '999.6-name', 'CK-01-name', 'PROJ-42-name'.
 *
 * @param dirName - Directory name to extract token from
 * @returns The token portion (e.g. '01', '1009A', '999.6', 'PROJ-42')
 */
export function extractPhaseToken(dirName) {
    // Try project-code-prefixed numeric: CK-01-name -> CK-01
    const codePrefixed = dirName.match(/^([A-Z]{1,6}-\d+[A-Z]?(?:\.\d+)*)(?:-|$)/i);
    if (codePrefixed)
        return codePrefixed[1];
    // Try plain numeric: 01-name, 1009A-name, 999.6-name
    const numeric = dirName.match(/^(\d+[A-Z]?(?:\.\d+)*)(?:-|$)/i);
    if (numeric)
        return numeric[1];
    // Custom IDs: PROJ-42-name -> everything before the last segment that looks like a name
    const custom = dirName.match(/^([A-Z][A-Z0-9]*(?:-[A-Z0-9]+)*)(?:-[a-z]|$)/i);
    if (custom)
        return custom[1];
    return dirName;
}
// ─── phaseTokenMatches ──────────────────────────────────────────────────────
/**
 * Check if a directory name's phase token matches the normalized phase exactly.
 *
 * Case-insensitive comparison for the token portion.
 *
 * @param dirName - Directory name to check
 * @param normalized - Normalized phase name to match against
 * @returns True if the directory matches the phase
 */
export function phaseTokenMatches(dirName, normalized) {
    const token = extractPhaseToken(dirName);
    if (token.toUpperCase() === normalized.toUpperCase())
        return true;
    // Strip optional project_code prefix from dir and retry
    const stripped = dirName.replace(/^[A-Z]{1,6}-(?=\d)/i, '');
    if (stripped !== dirName) {
        const strippedToken = extractPhaseToken(stripped);
        if (strippedToken.toUpperCase() === normalized.toUpperCase())
            return true;
    }
    return false;
}
// ─── toPosixPath ────────────────────────────────────────────────────────────
/**
 * Convert a path to POSIX format (forward slashes).
 *
 * @param p - Path to convert
 * @returns Path with all separators as forward slashes
 */
export function toPosixPath(p) {
    return p.split('\\').join('/');
}
// ─── normalizeMd ───────────────────────────────────────────────────────────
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
export function normalizeMd(content) {
    if (!content || typeof content !== 'string')
        return content;
    // Normalize line endings to LF
    let text = content.replace(/\r\n/g, '\n');
    const lines = text.split('\n');
    const result = [];
    // Pre-compute fence state in a single O(n) pass
    const fenceRegex = /^```/;
    const insideFence = new Array(lines.length);
    let fenceOpen = false;
    for (let i = 0; i < lines.length; i++) {
        if (fenceRegex.test(lines[i].trimEnd())) {
            if (fenceOpen) {
                insideFence[i] = false;
                fenceOpen = false;
            }
            else {
                insideFence[i] = false;
                fenceOpen = true;
            }
        }
        else {
            insideFence[i] = fenceOpen;
        }
    }
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const prev = i > 0 ? lines[i - 1] : '';
        const prevTrimmed = prev.trimEnd();
        const trimmed = line.trimEnd();
        const isFenceLine = fenceRegex.test(trimmed);
        // MD022: Blank line before headings (skip first line and frontmatter delimiters)
        if (/^#{1,6}\s/.test(trimmed) && i > 0 && prevTrimmed !== '' && prevTrimmed !== '---') {
            result.push('');
        }
        // MD031: Blank line before fenced code blocks (opening fences only)
        if (isFenceLine && i > 0 && prevTrimmed !== '' && !insideFence[i] && (i === 0 || !insideFence[i - 1] || isFenceLine)) {
            if (i === 0 || !insideFence[i - 1]) {
                result.push('');
            }
        }
        // MD032: Blank line before lists
        if (/^(\s*[-*+]\s|\s*\d+\.\s)/.test(line) && i > 0 &&
            prevTrimmed !== '' && !/^(\s*[-*+]\s|\s*\d+\.\s)/.test(prev) &&
            prevTrimmed !== '---') {
            result.push('');
        }
        result.push(line);
        // MD022: Blank line after headings
        if (/^#{1,6}\s/.test(trimmed) && i < lines.length - 1) {
            const next = lines[i + 1];
            if (next !== undefined && next.trimEnd() !== '') {
                result.push('');
            }
        }
        // MD031: Blank line after closing fenced code blocks
        if (/^```\s*$/.test(trimmed) && i > 0 && insideFence[i - 1] && i < lines.length - 1) {
            const next = lines[i + 1];
            if (next !== undefined && next.trimEnd() !== '') {
                result.push('');
            }
        }
        // MD032: Blank line after last list item in a block
        if (/^(\s*[-*+]\s|\s*\d+\.\s)/.test(line) && i < lines.length - 1) {
            const next = lines[i + 1];
            if (next !== undefined && next.trimEnd() !== '' &&
                !/^(\s*[-*+]\s|\s*\d+\.\s)/.test(next) &&
                !/^\s/.test(next)) {
                result.push('');
            }
        }
    }
    text = result.join('\n');
    // MD012: Collapse 3+ consecutive blank lines to 2
    text = text.replace(/\n{3,}/g, '\n\n');
    // MD047: Ensure file ends with exactly one newline
    text = text.replace(/\n*$/, '\n');
    return text;
}
// ─── planningPaths ──────────────────────────────────────────────────────────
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
export function planningPaths(projectDir, workstream) {
    const envCtx = resolveWorkspaceContext();
    // Validate env workstream before use: invalid GSD_WORKSTREAM falls back to
    // root .planning/ (bug-2791 contract — invalid env must not crash or route
    // to a bad path; silent fallback to root preserves pre-#3269 behaviour).
    const validEnvWorkstream = envCtx.workstream && validateWorkstreamName(envCtx.workstream) ? envCtx.workstream : null;
    const effectiveWorkstream = workstream ?? validEnvWorkstream;
    // Use relPlanningPath(workstream) to scope the base path per workstream policy.
    const base = join(projectDir, relPlanningPath(effectiveWorkstream ?? undefined));
    // For env-sourced project scoping (no explicit workstream), delegate to workspace.
    if (!effectiveWorkstream && envCtx.project) {
        return workspacePlanningPaths(projectDir, { workstream: null, project: envCtx.project });
    }
    return {
        planning: toPosixPath(base),
        state: toPosixPath(join(base, 'STATE.md')),
        roadmap: toPosixPath(join(base, 'ROADMAP.md')),
        project: toPosixPath(join(base, 'PROJECT.md')),
        config: toPosixPath(join(base, 'config.json')),
        phases: toPosixPath(join(base, 'phases')),
        requirements: toPosixPath(join(base, 'REQUIREMENTS.md')),
    };
}
// ─── findProjectRoot (multi-repo .planning resolution) ─────────────────────
/**
 * Maximum number of parent directories to walk when searching for a
 * multi-repo `.planning/` root. Bounded to avoid scanning to the filesystem
 * root in pathological cases.
 */
const FIND_PROJECT_ROOT_MAX_DEPTH = 10;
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
export function findProjectRoot(startDir) {
    let resolvedStart;
    try {
        resolvedStart = resolve(startDir);
    }
    catch {
        return startDir;
    }
    const fsRoot = parsePath(resolvedStart).root;
    const home = homedir();
    // If startDir already contains .planning/, it IS the project root.
    try {
        const ownPlanning = join(resolvedStart, '.planning');
        if (existsSync(ownPlanning) && statSync(ownPlanning).isDirectory()) {
            return startDir;
        }
    }
    catch {
        // fall through
    }
    // Walk upward, mirroring isInsideGitRepo from the CJS reference.
    function isInsideGitRepo(candidateParent) {
        let d = resolvedStart;
        while (d !== fsRoot) {
            try {
                if (existsSync(join(d, '.git')))
                    return true;
            }
            catch {
                // ignore
            }
            if (d === candidateParent)
                break;
            const next = dirname(d);
            if (next === d)
                break;
            d = next;
        }
        return false;
    }
    // Return the nearest ancestor of `from` (inclusive) that has a `.git`,
    // stopping before `upTo` (exclusive). Pure filesystem walk, no git subprocess.
    // A `.git` at `upTo` itself does not count, so a co-located repo passes; a
    // `.git` strictly below `upTo` means the start dir sits inside a nested child
    // repo whose ancestor `.planning/` belongs to a different project.
    function nearestGitRoot(from, upTo) {
        let d = from;
        while (d !== fsRoot) {
            if (d === upTo)
                break;
            try {
                if (existsSync(join(d, '.git')))
                    return d;
            }
            catch {
                // ignore fs errors and keep walking
            }
            const next = dirname(d);
            if (next === d)
                break;
            d = next;
        }
        return null;
    }
    let dir = resolvedStart;
    let depth = 0;
    while (dir !== fsRoot && depth < FIND_PROJECT_ROOT_MAX_DEPTH) {
        const parent = dirname(dir);
        if (parent === dir)
            break;
        if (parent === home)
            break;
        const parentPlanning = join(parent, '.planning');
        let parentPlanningIsDir = false;
        try {
            parentPlanningIsDir = existsSync(parentPlanning) && statSync(parentPlanning).isDirectory();
        }
        catch {
            parentPlanningIsDir = false;
        }
        if (parentPlanningIsDir) {
            const configPath = join(parentPlanning, 'config.json');
            let matched = false;
            try {
                const raw = readFileSync(configPath, 'utf-8');
                const config = JSON.parse(raw);
                const subReposValue = config.sub_repos ?? (config.planning && config.planning.sub_repos);
                const subRepos = Array.isArray(subReposValue) ? subReposValue : [];
                if (subRepos.length > 0) {
                    const relPath = relative(parent, resolvedStart);
                    const topSegment = relPath.split(pathSep)[0];
                    if (subRepos.includes(topSegment)) {
                        return parent;
                    }
                }
                if (config.multiRepo === true && isInsideGitRepo(parent)) {
                    matched = true;
                }
            }
            catch {
                // config.json missing or unparseable — fall through to .git heuristic.
            }
            if (matched)
                return parent;
            // Heuristic: parent has .planning/ and we're inside a git repo.
            // The heuristic must not cross a nested child repo boundary: a .git
            // strictly below the candidate parent means the ancestor .planning
            // belongs to a different project, so keep walking upward instead.
            if (isInsideGitRepo(parent)) {
                if (nearestGitRoot(resolvedStart, parent) !== null) {
                    dir = parent;
                    depth += 1;
                    continue;
                }
                return parent;
            }
        }
        dir = parent;
        depth += 1;
    }
    return startDir;
}
// ─── resolvePathUnderProject ───────────────────────────────────────────────
/**
 * Resolve a user-supplied path against the project and ensure it cannot escape
 * the real project root (prefix checks are insufficient; symlinks are handled
 * via realpath).
 *
 * @param projectDir - Project root directory
 * @param userPath - Relative or absolute path from user input
 * @returns Canonical resolved path within the project
 */
export async function resolvePathUnderProject(projectDir, userPath) {
    const projectReal = await realpath(projectDir);
    const candidate = isAbsolute(userPath) ? normalize(userPath) : resolve(projectReal, userPath);
    let realCandidate;
    try {
        realCandidate = await realpath(candidate);
    }
    catch {
        realCandidate = candidate;
    }
    const rel = relative(projectReal, realCandidate);
    if (rel.startsWith('..') || (isAbsolute(rel) && rel.length > 0)) {
        throw new GSDError('path escapes project directory', ErrorClassification.Validation);
    }
    return realCandidate;
}
// ─── sanitizeForDisplay (security.cjs) ───────────────────────────────────────
/** Port of `sanitizeForPrompt` from `security.cjs`. */
export function sanitizeForPrompt(text) {
    let sanitized = text;
    sanitized = sanitized.replace(/[\u200B-\u200F\u2028-\u202F\uFEFF\u00AD]/g, '');
    sanitized = sanitized.replace(/<(\/?)(?:system|assistant|human)>/gi, (_, slash) => `＜${slash || ''}system-text＞`);
    sanitized = sanitized.replace(/\[(SYSTEM|INST)\]/gi, '[$1-TEXT]');
    sanitized = sanitized.replace(/<<\s*SYS\s*>>/gi, '«SYS-TEXT»');
    return sanitized;
}
/** Port of `sanitizeForDisplay` from `security.cjs` (matches CLI JSON). */
export function sanitizeForDisplay(text) {
    let sanitized = sanitizeForPrompt(text);
    const protocolLeakPatterns = [
        /^\s*(?:assistant|user|system)\s+to=[^:\s]+:[^\n]+$/i,
        /^\s*<\|(?:assistant|user|system)[^|]*\|>\s*$/i,
    ];
    sanitized = sanitized
        .split('\n')
        .filter(line => !protocolLeakPatterns.some(pattern => pattern.test(line)))
        .join('\n');
    return sanitized;
}
//# sourceMappingURL=helpers.js.map
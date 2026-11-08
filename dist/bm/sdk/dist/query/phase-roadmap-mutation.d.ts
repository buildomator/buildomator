/**
 * Replace a pattern only in the current milestone section of ROADMAP.md.
 *
 * Port of replaceInCurrentMilestone from core.cjs line 1197-1206.
 */
export declare function replaceInCurrentMilestone(content: string, pattern: string | RegExp, replacement: string): string;
/**
 * Atomic read-modify-write for ROADMAP.md.
 *
 * Holds a lockfile across the entire read -> transform -> write cycle.
 */
export declare function readModifyWriteRoadmapMd(projectDir: string, modifier: (content: string) => string | Promise<string>, workstream?: string): Promise<string>;
/**
 * Run `edit` over the ROADMAP with every shipped `<details>` block hidden and
 * restored byte for byte afterwards (#5543). For writers whose active milestone
 * could not be resolved: the first `Phase N` in document order must never be
 * the one inside a shipped block. If `edit` loses or duplicates a placeholder
 * the original content is returned. Nested blocks are not supported (the first
 * `</details>` closes a block).
 */
export declare function editOutsideShippedBlocks(content: string, edit: (outside: string) => string): string;
//# sourceMappingURL=phase-roadmap-mutation.d.ts.map
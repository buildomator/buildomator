import { readFile, writeFile } from 'node:fs/promises';
import { planningPaths } from './helpers.js';
import { acquireStateLock, releaseStateLock } from './state-mutation.js';

/**
 * Replace a pattern only in the current milestone section of ROADMAP.md.
 *
 * Port of replaceInCurrentMilestone from core.cjs line 1197-1206.
 */
export function replaceInCurrentMilestone(
  content: string,
  pattern: string | RegExp,
  replacement: string,
): string {
  const lastDetailsClose = content.lastIndexOf('</details>');
  if (lastDetailsClose === -1) {
    return content.replace(pattern, replacement);
  }
  const offset = lastDetailsClose + '</details>'.length;
  const before = content.slice(0, offset);
  const after = content.slice(offset);

  const replacedAfter = after.replace(pattern, replacement);
  if (replacedAfter !== after) {
    return before + replacedAfter;
  }

  const detailsBlockRe = /<details>[\s\S]*?<\/details>/gi;
  const spans: { start: number; end: number; text: string }[] = [];
  let m: RegExpExecArray | null;
  while ((m = detailsBlockRe.exec(content)) !== null) {
    spans.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
  }

  if (spans.length === 0) {
    return content.replace(pattern, replacement);
  }

  const lastSpan = spans[spans.length - 1];
  const updatedLastBlock = lastSpan.text.replace(pattern, replacement);
  return (
    content.slice(0, lastSpan.start) +
    updatedLastBlock +
    content.slice(lastSpan.end)
  );
}

/**
 * Atomic read-modify-write for ROADMAP.md.
 *
 * Holds a lockfile across the entire read -> transform -> write cycle.
 */
export async function readModifyWriteRoadmapMd(
  projectDir: string,
  modifier: (content: string) => string | Promise<string>,
  workstream?: string,
): Promise<string> {
  const roadmapPath = planningPaths(projectDir, workstream).roadmap;
  const lockPath = await acquireStateLock(roadmapPath);
  try {
    let content: string;
    try {
      content = await readFile(roadmapPath, 'utf-8');
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') {
        content = '';
      } else {
        throw err;
      }
    }
    const modified = await modifier(content);
    await writeFile(roadmapPath, modified, 'utf-8');
    return modified;
  } finally {
    await releaseStateLock(lockPath);
  }
}

/**
 * Run `edit` over the ROADMAP with every shipped `<details>` block hidden and
 * restored byte for byte afterwards (#5543). For writers whose active milestone
 * could not be resolved: the first `Phase N` in document order must never be
 * the one inside a shipped block. If `edit` loses or duplicates a placeholder
 * the original content is returned. Nested blocks are not supported (the first
 * `</details>` closes a block).
 */
export function editOutsideShippedBlocks(
  content: string,
  edit: (outside: string) => string,
): string {
  if (typeof content !== 'string' || content.length === 0) return content;
  const blocks: string[] = [];
  let nonce = 0;
  while (content.includes(`<!-- gsd-masked-details-${nonce}-`)) nonce += 1;
  const placeholder = (i: number): string => `<!-- gsd-masked-details-${nonce}-${i} -->`;
  const masked = content.replace(/<details>[\s\S]*?<\/details>/gi, (block) => {
    blocks.push(block);
    return placeholder(blocks.length - 1);
  });
  if (blocks.length === 0) return edit(content);
  const edited = edit(masked);
  if (typeof edited !== 'string') return content;
  let restored = edited;
  for (let i = 0; i < blocks.length; i++) {
    const marker = placeholder(i);
    const at = restored.indexOf(marker);
    if (at === -1 || restored.indexOf(marker, at + marker.length) !== -1) return content;
    restored = restored.slice(0, at) + blocks[i] + restored.slice(at + marker.length);
  }
  return restored;
}

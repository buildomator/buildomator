/**
 * Package-manager resolution for the build and test gates.
 *
 * The gates' "no configured command" fallback used to sniff package.json and go
 * straight to npm, so a pnpm, yarn or bun project ran `npm test` / `npm run
 * build`. The manager is decided here, once, and every gate asks for it by
 * script name (#5346). Twin of bin/lib/normalize-test-command.cjs.
 */

import { statSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import type { QueryHandler } from './utils.js';

type PackageManager = 'npm' | 'pnpm' | 'yarn' | 'bun';

const PACKAGE_MANAGERS: readonly PackageManager[] = ['npm', 'pnpm', 'yarn', 'bun'];

// Lockfile order only matters when a project somehow carries several; the
// `packageManager` field outranks all of them.
const LOCKFILE_MANAGERS: ReadonlyArray<readonly [string, PackageManager]> = [
  ['pnpm-lock.yaml', 'pnpm'],
  ['yarn.lock', 'yarn'],
  ['bun.lock', 'bun'],
  ['bun.lockb', 'bun'],
];

// The script name is spliced into a shell command by the caller, so it is
// restricted to a plain identifier. Anything else is refused (empty output).
const SCRIPT_NAME = /^[A-Za-z0-9_][A-Za-z0-9:_-]{0,63}$/;

// A package.json larger than this is not a real manifest, so it is not parsed.
const MAX_PACKAGE_JSON_BYTES = 1024 * 1024;

function packageManagerFromField(cwd: string): PackageManager | null {
  try {
    const pkgPath = join(cwd, 'package.json');
    const stat = statSync(pkgPath);
    if (!stat.isFile() || stat.size > MAX_PACKAGE_JSON_BYTES) return null;
    const pkg: unknown = JSON.parse(readFileSync(pkgPath, 'utf-8'));
    if (typeof pkg !== 'object' || pkg === null) return null;
    const field = (pkg as { packageManager?: unknown }).packageManager;
    if (typeof field !== 'string') return null;
    const name = field.split('@')[0] as PackageManager;
    return PACKAGE_MANAGERS.includes(name) ? name : null;
  } catch {
    return null;
  }
}

function detectPackageManager(cwd: string): PackageManager {
  const declared = packageManagerFromField(cwd);
  if (declared) return declared;
  for (const [lockfile, manager] of LOCKFILE_MANAGERS) {
    try {
      if (statSync(join(cwd, lockfile)).isFile()) return manager;
    } catch { /* absent: try the next lockfile */ }
  }
  return 'npm';
}

/**
 * Command that runs package script `script` with the project's package manager.
 * `test` uses the manager's short form where it has one; `bun test` is bun's own
 * runner, not the package script, so bun always goes through `bun run`.
 * Returns '' for a script name that is not a plain identifier.
 */
export function resolvePackageManagerCommand(script: string, cwd: string): string {
  if (typeof script !== 'string' || !SCRIPT_NAME.test(script)) return '';
  const manager = detectPackageManager(cwd);
  if (script === 'test' && manager !== 'bun') return `${manager} test`;
  return `${manager} run ${script}`;
}

/**
 * Query handler for resolve-package-manager: prints the bare command as text so
 * a shell caller can use it directly. `--cwd <dir>` names the directory the gate
 * runs from (a sub-package's own lockfile, not the workspace root's); without it
 * the project directory is used.
 */
export const resolvePackageManager: QueryHandler = async (args, projectDir) => {
  const rest = [...args];
  let dir = projectDir;
  const cwdIdx = rest.indexOf('--cwd');
  if (cwdIdx !== -1) {
    const value = rest[cwdIdx + 1];
    if (value) dir = resolve(value);
    rest.splice(cwdIdx, value ? 2 : 1);
  }
  return { data: resolvePackageManagerCommand(rest[0] ?? '', dir), format: 'text' };
};

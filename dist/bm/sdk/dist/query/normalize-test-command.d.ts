/**
 * Package-manager resolution for the build and test gates.
 *
 * The gates' "no configured command" fallback used to sniff package.json and go
 * straight to npm, so a pnpm, yarn or bun project ran `npm test` / `npm run
 * build`. The manager is decided here, once, and every gate asks for it by
 * script name (#5346). Twin of bin/lib/normalize-test-command.cjs.
 */
import type { QueryHandler } from './utils.js';
/**
 * Command that runs package script `script` with the project's package manager.
 * `test` uses the manager's short form where it has one; `bun test` is bun's own
 * runner, not the package script, so bun always goes through `bun run`.
 * Returns '' for a script name that is not a plain identifier.
 */
export declare function resolvePackageManagerCommand(script: string, cwd: string): string;
/**
 * Query handler for resolve-package-manager: prints the bare command as text so
 * a shell caller can use it directly. `--cwd <dir>` names the directory the gate
 * runs from (a sub-package's own lockfile, not the workspace root's); without it
 * the project directory is used.
 */
export declare const resolvePackageManager: QueryHandler;
//# sourceMappingURL=normalize-test-command.d.ts.map
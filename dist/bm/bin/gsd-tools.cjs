#!/usr/bin/env node

/**
 * gsd-tools.cjs -- compatibility alias for bm-tools.cjs
 *
 * The CLI is `bm-tools.cjs`. This alias stays because the name is baked into
 * places this repo does not control: the hook commands inside every installed
 * plugin cache (hooks/hooks.json embeds an inline resolver that probes other
 * cached versions for `bin/gsd-tools.cjs`), user scripts, and the SDK's path
 * resolution. Removing it would break hook dispatch on any machine that still
 * has an older version cached, so it is kept rather than retired.
 *
 * bm-tools.cjs is a pure CLI: it reads process.argv and calls main() on load,
 * exporting nothing. Requiring it here therefore runs it with this process's
 * argv untouched, so `node bin/gsd-tools.cjs <args>` and
 * `node bin/bm-tools.cjs <args>` behave identically, including the hook
 * dispatch form that splices the script path into argv[1] before requiring.
 */

require('./bm-tools.cjs');

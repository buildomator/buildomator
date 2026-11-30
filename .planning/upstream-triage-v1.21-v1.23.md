# Upstream triage: gsd-core v1.21.0, v1.22.0, v1.23.0

Baseline: our CHANGELOG `[Unreleased]` follows the gsd-core line to **v1.20.1**.
Live: **v1.23.0** (2026-11-23). 123 changelog items across three releases.
Triaged 2026-11-29, read-only. Tier A was ported on 2026-11-29 (quick 261129-sc6,
commits 2db5b16 through 3bf8a76). Tier B and Tier C are unported.

Method: items were extracted from the three release bodies, then classified against
a subsystem presence map built by grep over `bin/`, `sdk/src/`, `workflows/`, `agents/`.
Tier A items were reproduced here. Tier B items have the code path located but the
defect was not confirmed. Tier C is classified by subsystem absence, not item-by-item
code reading.

A note on the grep map: the first pass returned zero for every term because zsh
expanded the unquoted `--include=*.cjs` globs. The map below was rebuilt with the
flags quoted and a positive control (`execute-phase`, 78 files).

---

## Tier A: confirmed present here, reproduced

**All three are PORTED**, in quick task 261129-sc6 (commits 2db5b16 through 3bf8a76,
2026-11-29). Do not re-port them. The CHANGELOG provenance line was deliberately left
at v1.20.1, because taking three fixes does not complete v1.21 through v1.23.

### A1. `config-get --default` returns a JSON string, not the typed value

Upstream item 022 (v1.21.0, gsd-core #6029/#6077).

Reproduced against our own build:

```
$ node bin/gsd-tools.cjs config-get ship.pr_body_sections --default '[]'
"[]"
$ node bin/gsd-tools.cjs config-get workflow.post_planning_gaps --default true
"true"
$ node bin/gsd-tools.cjs config-get workflow.nyquist_validation --raw --default true
true
```

`--raw` is safe. Non-raw is not: `bin/lib/config.cjs` calls
`output(defaultValue, raw, String(defaultValue))` with the raw argv string.

Blast radius: 21 `--default` call sites in `workflows/`, of which **5 are non-raw and
therefore exposed**:

| File | Line | Default |
|---|---|---|
| `workflows/settings-integrations.md` | 70 | `false` |
| `workflows/plan-phase.md` | 1608 | `true` |
| `workflows/ship.md` | 156 | `'[]'` |
| `workflows/new-project.md` | 1321 | `true` |
| `workflows/new-ddd.md` | 150 | `true` |

This is not theoretical. It is the same class as the already-recorded live defect where
`check-auto-mode` evaluates `Boolean("false")` as true. A string `"false"` is truthy, and
`ship.pr_body_sections` hands a JSON string to something expecting an array.

### A2. The context monitor gives a subagent the parent session's context warning

Upstream item 115 (v1.23.0, #6360/#6365).

`hooks/gsd-context-monitor.js:43` reads `data.session_id` and derives every path from it.
`agent_id` appears nowhere in the file. In Claude Code a subagent's hook input carries the
parent's `session_id`, so the structural precondition for the upstream bug holds here:
a subagent reads the parent's usage, can be told `CONTEXT WARNING: Usage at N%` with the
parent's N, and can spend the parent's debounce. The upstream fix is an early return when
`agent_id` is present.

Not reproduced end to end (that needs a live subagent hook payload), but the code path is
ours and the guard is absent.

### A3. The plugin registers a context monitor with nothing feeding it

Upstream item 111 (v1.23.0, #6430/#6476), upstream's new health warning W032.

`hooks/hooks.json` registers `gsd-context-monitor.js`. The monitor's own header says
"The statusline hook writes metrics to /tmp/claude-ctx-{session_id}.json". The plugin ships
no `hooks/gsd-statusline.js`; the only copy on this machine is a user-level file at
`~/.claude/hooks/gsd-statusline.js`, wired through `settings.json`'s `statusLine`.

So a plugin-only install gets a monitor reading a file no one writes, and silently never
shows the context warnings. That matches the known pre-existing `context-monitor-hook-event`
red. Worth either a health check of our own or shipping the writer.

---

## Tier B: code path present, defect unverified

Each of these touches logic we carry. None was confirmed. Ordered by likely value.

**Cost and startup** (intersects the v5.2 "the cost is the call" finding: ~110ms per
`bm-sdk query`, almost all of it node start plus bundle parse)

- 043 (v1.22.0) Lazy module loading. Upstream loaded ~220 modules per call and moved to
  load-on-first-use. `bin/gsd-tools.cjs` has 30 top-level requires over 75 lib modules.
  Same shape, smaller scale.
- 086 (v1.23.0) Read the git layout from `.git`, `gitdir` and `commondir` instead of
  spawning `git rev-parse`, removing one process per call. Our `findProjectRoot`
  (`bin/lib/core.cjs:108`) already walks the filesystem, so the win here may be smaller
  than upstream's. Measure before porting.

**Config**

- 087 (v1.23.0) Per-key provenance and section barriers. We have `loadConfig` in both twins
  (`bin/lib/core.cjs:398`, `sdk/src/config.ts:140`). Lands on the config-gates workstream
  and the open WS-01 backlog item.
- 097 (v1.23.0) `~/.gsd/defaults.json` merging per key inside a project. Different shape
  here: our global layer lives in `bin/lib/config.cjs:147` in the init/choices assembly,
  and `loadConfig` has no global layer at all. Needs its own look rather than a port.

**STATE.md writers** (same lineage as issues #9 and #32 and the null-sentinel invariant)

- 055 (v1.22.0) `total_phases` inflated by a `### Phase N:` quoted in prose, a code span or
  a fence. `bin/lib/state.cjs:675`, `state-document.generated.cjs:216-225`.
- 068 (v1.22.0) `total_plans` zeroed when `.planning/phases/` exists but is empty, the shape
  a milestone close leaves.
- 092 (v1.23.0) `state begin-phase --plans N` silently dropping the count instead of
  refusing. `bin/lib/state-command-router.cjs:64`.
- 032 (v1.21.0) `state prune` losing entries when the second write fails.
- 093 (v1.23.0) plan-phase recording the phase name and plan count (each workflow fence is
  its own shell, so unset variables reached the writer).

**Roadmap and phase parsing**

- 113 (v1.23.0) A heading that only mentions a version claimed as that milestone's heading,
  overwriting the curated `milestone_name`.
- 078 (v1.22.0) A decimal phase written `02.1` in the heading and `2.1` in the table counted
  as two phases.
- 029 (v1.21.0) `(INSERTED)` leaking from the heading into `phase_name` and STATE.md.
- 016 (v1.21.0) `phase add` / `insert` writing against the wrong milestones when STATE names
  a milestone ROADMAP has no heading for.
- 030 (v1.21.0) `init --validate` missing a plan-count mismatch in the compound shape.
- 019 (v1.21.0) execute-phase marking a finished phase as executing on a no-dispatch resume.

**Robustness and paths**

- 009 (v1.21.0) The project-root walk and a symlinked `$HOME` in either spelling.
  `bin/lib/core.cjs:108-111`.
- 026, 038 (v1.21.0) A named pipe at a phase `SUMMARY` or at `config.json` hanging commands.
- 107 (v1.23.0) macOS case-insensitive volumes: compare with `realpathSync.native` on both
  sides. We are a macOS-primary project, so this one is worth a look.
- 008 (v1.21.0) `commit` refusing to write outside the checkout it runs in.
- 106 (v1.23.0) `--no-show-signature` on every parsed `git log` / `git show`.

**Model routing**

- 100 (v1.23.0) Budget `low` sending opus-tier agents to an opus model. We have a `budget`
  profile; our catalog has no `low` cell by that name, so check the equivalent.
- 042 (v1.22.0) `resolve_model_ids: "omit"` stripping profile routing.
- 062 (v1.22.0) Runtime identity list missing `pi`, `vscode`, `zcode`.
- 112 (v1.23.0) `init` and `agent-skills` crashing under a runtime id GSD cannot resolve.

**Other**

- 004, 005 (v1.21.0) `verify plan-structure` baselines and `--replay`. We carry
  plan-structure (12 files).
- 036 (v1.21.0) Gates accepting phase directories under a symlinked out-of-repo `.planning`.
- 060, 091 (v1.22.0, v1.23.0) `audit-uat` all-clear on a scan that read nothing, and naming
  the archived phases it scans.
- 105 (v1.23.0) A closed deferred item with a `### Resolution` heading read as many open items.
- 123 (v1.23.0) A `gaps_found` verification report whose covered files moved reading `stale`.
- 121 (v1.23.0) `pr-branch origin/main` handing `gh` the bare branch name.
- 024 (v1.21.0) Ghost REQ-ID warning. Needs its own look: our `requirements.mark-complete`
  is already a no-op because REQUIREMENTS.md here is prose with inline `(Delivered: ...)`
  rather than checkboxes.

---

## Tier C: not applicable, subsystem absent

Classified from the presence map. Zero hits in `bin/`, `sdk/src/`, `workflows/`, `agents/`:
`quick-batch`, `effort sync`, `worktree base-check`, `dispatch-isolation`, `secret-read`,
`beads`, `drift-guard`, `roadmap upgrade`, `project-context`, `tdd-red-evidence`,
`resolve-execution`, `executor_runtime`, `min_agent_sdk_version`, `fork-probe`, `unscoped`.

- **Community Capability Registry** (001, 002, 003). Our 31 `capabilit` hits are the SDK
  query registry, an unrelated internal concept. The registry itself is upstream-only.
- **Secret-read guard** (006, 104, and the 045 test fix). Absent. Our `hooks/gsd-read-guard.js`
  is an unrelated read-before-edit advisory for non-Claude models.
- **Cross-runtime execution** (013, 041, 082, 090, 122) and **dispatch isolation**
  (027, 031, 081, 116). Absent.
- **quick-batch** (040, 064, 075). Absent.
- **Codex / Cline / Windsurf / Copilot install and uninstall** (014, 018, 047, 049, 057,
  061, 076, 101, 102). Our tree carries those names only as runtime-identity and
  path-resolution strings in `runtime-homes.cjs`, `core.cjs`, `init.cjs` and
  `profile-output.cjs`. There is no installer writing `AGENTS.md`, hook registrations or
  agent TOML for them. Item 062 is the exception and sits in Tier B.
- **Milestone-prefixed phase ids** (033). That convention is not in our tree.
- **Upstream project plumbing** (025, 048, 051, 053, 058, 063, 074): GitHub release pages,
  branch-protection docs, the npm-audit gate, registry submission docs, CI timeout
  reporting, the shared test fixture.
- **Features we do not have**: 007 `project-context` verb, 017 fork-probe cache, 021
  `effort sync`, 046/059 graphify commit-hook wiring (we have graphify, but not that
  launcher shape), 050 capability loop points, 052 loop-hook skills, 054 git capability
  installs, 069 local reviewer lanes, 083 `review:pre`, 084 `deep_verify`, 085/094
  plan-review convergence, 088 `<automated>` command validation, 089 `worktree base-check`,
  095/117 the code-review disposition ledger, 096 Hermes dispatch (5 incidental hits only),
  098 shared requirement IDs across a parallel wave, 099 `roadmap upgrade` rollback,
  103/073 the debugger-spawn Bash guard, 108/109/110 the executor path guard and
  `--files` zsh portability, 118 the unscoped decline, 039 and 119 `tdd-red-evidence`,
  120 the model-profiles advisor docs.
- **Behavioral and prose changes to workflows we have diverged from**: 010, 011, 012, 015,
  020, 023, 028, 034, 035, 037, 044, 056, 065, 066, 067, 070, 071, 072, 077, 079, 080, 114.
  Several of these are worth reading when the owning workflow is next touched, but none is
  a drop-in port.

---

## Counts

| Tier | Items |
|---|---|
| A, confirmed here | 3 |
| B, candidate | 34 |
| C, not applicable | 86 |

## Recommendation

Port Tier A as one quick task. A1 is a one-line typing fix plus five call sites and it has a
confirmed live cousin already in the backlog. A2 is an early return. A3 is a decision about
whether the plugin should ship the statusline writer or warn that it is missing.

Tier B is a sync milestone, not a quick task, and the two cost items (043, 086) plus the
config item (087) overlap v5.3's own cost themes closely enough that they should be scoped
with it rather than beside it.

Tier C needs no action beyond recording the baseline so the next scan starts at v1.23.0.

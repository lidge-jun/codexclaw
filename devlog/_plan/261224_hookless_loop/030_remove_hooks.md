# 030 Remove every lifecycle hook

Phase wp3. Class C4, because it removes safety controls and changes the plugin manifest. Implements D1, D2, D8 and D9 from
[000](000_plan.md), and A9 and A10 from [002](002_architect_consultation.md). Line numbers refer to e8ce9d2f.
Paths are relative to `plugins/codexclaw/` unless they start with a repository folder. `pabcd` means
`components/pabcd-state`.

After this phase, Codex starts no codexclaw process for a command, prompt, session start, stop or subagent exit. It also
stops hashing the plugin folder, because that hash runs only before a registered plugin hook.

## Starting condition

wp2 must have landed. This phase deletes code that wp2 replaces.

| Needed from wp2 | Used here |
|---|---|
| Session resolution creates a missing IDLE state (A1) | Lets the SessionStart bootstrap go |
| `completion.ts` with no import from `goal-gate.ts` (A2) | Lets `goal-gate.ts` go |
| `recovery-card.ts` with no import from `hook.ts` (A3) | Lets `hook.ts` go. The card owns `stopNextCommand` and the plateau line |
| A command that records interview answers (A6) | Lets the PostToolUse capture go. Without it, I>P works only with `override:true` |
| Review rounds and worker counters no longer read by any gate (A7, A8), path helpers moved to `evidence-path.ts` | Lets their hook writers and `subagent-evidence.ts` go |

Check before starting. The only permitted importers of `hook.ts` and `goal-gate.ts` are files deleted below.

```bash
rg -n 'from "\./(hook|goal-gate|parse)\.ts"' plugins/codexclaw/components/pabcd-state/src
```

Hooks stay registered during wp2. [020](020_hookless_runtime.md) "Part 2: removal list for wp3" is therefore part of this phase and runs in
the same commit that deletes `hook.ts`.

## D1. The manifest value is `{}`

Checked in Codex at tag `rust-v0.180.0`, files `plugin-materialization/src/manifest.rs:150-158,407-437`,
`core-plugins/src/loader.rs:1194-1263` and `config/src/hook_config.rs:15-20`. No plugin was run for this check.

| Manifest value | Parsed as | Result for our `.codex-plugin/plugin.json` |
|---|---|---|
| `"hooks": {}` | Inline hook object with no events | Zero hooks. The loader skips the empty object and never looks for a default file |
| `"hooks": []` | Empty path list, then "no value" | Loads `hooks/hooks.json` if that file exists |
| field missing | "no value" | Loads `hooks/hooks.json` if that file exists |
| `null` | "no value" | Same as missing |

The fallback applies to the legacy manifest format, which is the one this plugin uses. The parser and loader at
`rust-v0.147.0`, the version pinned in `packed-install.yml:109`, treat `{}` the same way.

MODIFY `.codex-plugin/plugin.json`:

```diff
-  "hooks": [
-    "./hooks/session-start-ensuring-provider-bridge.json",
-    ... 30 more paths ...
-  ],
+  "hooks": {},
```

In the same file, remove `"Hooks"` and `"Context Injection"` from `interface.capabilities` (lines 66-72).

DELETE the whole `hooks/` folder, 34 files and 559 lines: 31 registered files and 3 in `hooks/_deprecated/`. With the folder
gone, a later mistake in the manifest value still has no default file to load.

## The 32 handlers

There are 31 files and 32 handlers, because `post-compact-injecting-bg-terminal-affordance.json` registers two.
Counts per event are SessionStart 9, PreToolUse 8, UserPromptSubmit 5, PostCompact 3, Stop 2, PostToolUse 2,
SubagentStop 2 and PermissionRequest 1.

| # | Event | File in `hooks/` | Outcome |
|---|---|---|---|
| 1 | SessionStart | `session-start-ensuring-provider-bridge` | On demand: `cxc provider` already prints the same status |
| 2 | SessionStart | `session-start-bootstrapping-pabcd-state` | Replaced by wp2 (D3) |
| 3 | SessionStart | `session-start-healing-declared-features` | Doctor: the `features` check already reports it and names the repair |
| 4 | SessionStart | `session-start-announcing-map-affordance` | Deleted. The repo-map skill describes `cxc map` |
| 5 | SessionStart | `session-start-advising-agent-thread-permissions` | Deleted |
| 6 | SessionStart | `session-start-announcing-subagent-fallback` | Moved to text in `delegation.md` |
| 7 | SessionStart | `session-start-injecting-recall-context` | On demand: `cxc chat search`, `cxc memory search`, `cxc memory status`. Index health is a doctor finding from wp1 |
| 8 | SessionStart | `session-start-detecting-managed-worktree` | Deleted. The worktree-guardian skill keeps the procedure |
| 9 | SessionStart | `session-start-adopting-background-completions` | On request only: `cxc bg drain --adopt` (amends A10) |
| 10 | UserPromptSubmit | `user-prompt-submit-checking-pabcd-trigger` | Deleted. Skill selection starts the workflow, the CLI moves phases |
| 11 | UserPromptSubmit | `user-prompt-submit-detecting-recall-intent` | Deleted. The recall skill description covers it |
| 12 | UserPromptSubmit | `user-prompt-submit-guiding-worktree-rename` | Deleted. Same skill as row 8 |
| 13 | UserPromptSubmit | `user-prompt-submit-delivering-background-completions` | Moved into `cxc bg drain` |
| 14 | UserPromptSubmit | second handler in `post-compact-injecting-bg-terminal-affordance` | Deleted |
| 15 | Stop | `stop-checking-pabcd-continuation` | Replaced by the native goal and the wp2 recovery card (D5) |
| 16 | Stop | `stop-waking-on-background-completion` | Moved into `cxc bg drain`. Nothing wakes the agent |
| 17 | PreToolUse | `pre-tool-use-guarding-goal-budget` | Deleted, see D9 |
| 18 | PreToolUse | `pre-tool-use-guarding-interview-in-goal` | Deleted, see D9 |
| 19 | PreToolUse | `pre-tool-use-guarding-goal-complete` | Replaced by `cxc loop finish` (D4) |
| 20 | PreToolUse | `pre-tool-use-attaching-skills` | Moved to packet rules in `delegation.md` (A9) |
| 21 | PreToolUse | `pre-tool-use-linting-apply-patch` | Deleted, see D9 |
| 22 | PreToolUse | `pre-tool-use-guarding-managed-worktree-deletion` | Deleted, see D9 |
| 23 | PreToolUse | `pre-tool-use-guarding-memory-write` | Deleted, see D9 |
| 24 | PreToolUse | `pre-tool-use-guarding-automation-ownership` | Deleted, see D9 |
| 25 | PermissionRequest | `permission-request-allowing-agent-thread` | Deleted, see D9 |
| 26 | PostToolUse | `post-tool-use-capturing-interview-answers` | Replaced by wp2 (A6) |
| 27 | PostToolUse | `post-tool-use-tracking-render-observations` | Deleted. Its only reader was the Stop advisory in row 15 |
| 28 | PostCompact | `post-compact-resetting-reinject-cursor` | Deleted. Nothing is injected, so there is no cursor |
| 29 | PostCompact | `post-compact-injecting-recall-context` | Deleted. It always printed nothing |
| 30 | PostCompact | first handler in `post-compact-injecting-bg-terminal-affordance` | Deleted |
| 31 | SubagentStop | `subagent-stop-verifying-evidence` | Retired (A8) |
| 32 | SubagentStop | `subagent-stop-observing-review` | Retired (A7) |

Rows 22 and 23 ran on every shell command. They account for 180 of the 229 logged timeouts.

## D2. Source files to delete

37 source files go and `spawn-attach-hook.ts` shrinks to a stub. Together they hold 12,187 lines today, including the files that 020 Part 2 hands over. Each has a compiled copy in `dist/` with the same line
count at e8ce9d2f. `npm run build` removes those copies, because it clears each `dist/` first.

| Component | Files (lines) |
|---|---|
| `pabcd-state/src` | `hook` 1924, `worktree-guard` 566, `shell-write-destinations` 558, `agent-thread-permissions` 405, `git-write-guard` 357, `goal-gate` 341, `render-observations` 332, `memory-write-gate` 318, `edit-shape` 228, `friction` 185, `interview-policy` 173, `comment-lint` 163, `parse` 163, `minds` 161, `automation-store` 129, `idle-edit` 111, `rules` 101, `automation-ownership-gate` 94, `transcript` 71, `friction-gate` 44. From 020 Part 2: `subagent-evidence` 559, `review-round` 397, `review-observer` 164, `evidence-cli` 135, `memory-cli` 94, `goal-active` 90 |
| `recall/src` | `hook` 772, `cwd-context` 245, `maintenance` 213 |
| `subagent-config/src` | `spawn-attach-hook` 1125 (stub remains, see below), `spawn-wrapper` 517, `final-gate-guard` 190, `dispatch-card` 59 |
| `cxc-ops/src` | `hook-trust` 477, `map-affordance` 241 |
| `config-guard/src` | `self-heal` 319 |
| `bg-wake/src` | `hook` 131, `removal` 35 |

`spawn-wrapper.ts` has no production importer, and its tests exercise the spawn hook. `goal-active.ts` goes once 020 Part 2 removes
`hasPendingInterviewWork`, its last caller. `cxc-resolve.ts` stays because `skill-search/src/preamble.ts:15` uses it.
`orchestrate-apply.ts` and `orchestrate-grammar.ts` stay because the CLI uses them.

### Handed over by 020 Part 2

020 owns the details, including the inert state fields, their writers and the interview capture functions. `review-round-cli.ts` is already gone
after wp2. `subagent-evidence.ts` is deleted whole, because `hasValidReceipt` and `hasSymlinkComponent` live in `evidence-path.ts` and
`source-receipt.ts` imports them from there. Old goalplans that contain `reviewRounds` must still load, so the types and reader in `goalplan.ts` stay.

### Old hook commands stay harmless for one release

A session that is open during an upgrade keeps its old hook list. The 31 old files call 8 entry files:

| Entry file | Today |
|---|---|
| `dist/cli.js` of `pabcd-state`, `cxc-ops`, `recall`, `config-guard`, `provider-bridge`, `bg-wake` | Stays as the normal CLI |
| `subagent-config/dist/fallback-dispatch-cli.js` | Stays for the JSON protocol |
| `subagent-config/dist/spawn-attach-hook.js` | Its logic is deleted. A stub stays |

All 8 files must exist. For the verb `hook` with any event, each exits 0, prints nothing and writes nothing. Without this, exit 2 from
`pabcd-state` would block commands and turns, plain usage text would be an invalid Stop answer, and the dispatch CLI would report an error.

In the 7 normal entries, this is the first statement of the direct-run path, before input is read or any lazy import runs:

```ts
// Remove in the release after the one that drops lifecycle hooks.
if (process.argv[2] === "hook") process.exit(0);
```

The whole new content of `spawn-attach-hook.ts`:

```ts
#!/usr/bin/env node
// Sessions opened before the upgrade may still run this file. Remove it one release later.
process.exit(0);
```

A stub is chosen because a deleted entry makes Node exit 1. Codex would let the spawn through but report a failed hook each time. Exiting
without reading input is safe, because Codex ignores a broken input pipe (`command_runner.rs` at `rust-v0.180.0`).

Limit: `codex plugin add` removes the old version folder. If the old session still points there, no stub can help, and it reports a missing
file until Codex restarts. The stubs cover a session whose path still resolves to the new files. They are not registered, so the zero-process
result for new sessions is unchanged.

## Source files to modify

**`pabcd/src/cli.ts` (558 lines).** Remove the imports at 23-55, `PABCD_DISABLED_EVENTS` (57), `readStdin` (84),
`oversizedHookOutput` (102), the `config` branch (230), the `evidence` and `memory` branches (286, 301) with their entries in both
dispatchers, and everything from 347 to the end of `main`. The `hook` verb is handled by the early exit above. Other unknown verbs used
to exit 0 silently. They now fail visibly:

```ts
// before (347)
if (kind !== "hook") {
  process.exit(0);
}
// after
process.stderr.write("pabcd-state: unknown command '" + (kind ?? "") + "'\n");
process.exit(2);
```

The `config` branch goes because `cxc config interview` stores a policy that only the prompt hook read. Remove its routes in
`bin/cxc.mjs:166-170` and `bin/codexclaw.mjs:479-486` of the repository root, and its line in `config-guard/src/cli.ts:30`.

**`pabcd/src/orchestrate-cli.ts`.** Remove the `resetRenderLedger` import (129) and calls (657, 1139).

**`pabcd/src/divergence.ts`.** Remove `discardStreak` (251), which only the Stop hook used. `checkObjectivePlateau` stays for the recovery card.

**`bg-wake/src/cli.ts` and `registry.ts`.** Replace the `hook` verb with the early exit, and remove `on`, `off`, `status` and `removal`. They control a wake
that no longer exists. Move `completionText` into `cli.ts`. Remove `disabledState`, `envDisabled`, `wakeSuppressed`,
`enabledAt` and `hasAnyTask` from the registry, and rename `selectWake` to `selectUndelivered`. `drain` becomes:

```ts
if (verb === "drain") {
  const identityCwd = flagValue(args, "--cwd") ?? cwd;
  const bound = resolveMutationSession({
    cwd: identityCwd, explicit: flagValue(args, "--session") ?? undefined, env: process.env,
    cwdGiven: flagValue(args, "--cwd") !== null, invokedFrom: cwd,
  });
  if (!bound.ok) return { out: "bg drain: " + bound.error, code: 1 };
  if (bound.sessionId === null) return { out: USAGE, code: 1 };
  const own = selectUndelivered(cwd, bound.sessionId);
  const taken = args.includes("--adopt")
    ? adopt(selectFromOthers(cwd, bound.sessionId).slice(0, DRAIN_BATCH_LIMIT - own.length), bound.sessionId)
    : [];
  const due = [...own, ...taken];
  markDelivered(due);
  // the --json and plain output follows, with the count of jobs left to other sessions
}
```

`resolveMutationSession` comes from wp2 and is imported from `../../pabcd-state/dist/session-resolve.js`, the same way `recall` imports
`cxc-ops`. It refuses a mismatching id, a corrupt state file and a subagent, and nothing is adopted or marked before it succeeds. Without
`--session` it uses `CODEX_THREAD_ID`. Job records stay with the directory where `bg run` was called, so `--cwd` names only the
directory that holds the session state, native or recovered (020). That keeps `drain` usable from a linked worktree. In native Codex, `drain` can create the missing IDLE state file.

By default `drain` returns only jobs of the calling session. A record does not tell whether its session is still alive, so finished
jobs of other sessions are only counted, with the exact command that takes them. `--adopt` takes them after the session's own jobs
and claims only what the call hands over. This amends A10 after the wp3 review: automatic adoption let one live session take the
result of another. With `--json` the count is `others` and the command is `adoptCommand`. A job started by a subagent belongs to the
subagent's id, so its parent also needs `--adopt`.

`completionText` marks adopted records with `(adopted)`. One call returns at most 5 records (`DRAIN_BATCH_LIMIT`), so the text
says to run `drain` again when more remain.

**`recall/src/cli.ts`.** Remove the hook import (31), the maintenance import (24), `lastMaintenance` output (331-347),
`runChatMaintain`, `scheduleRecallMaintenance`, `memoryPipelineNotice` (424), `indexStatusLine` (469), `runHook` (485) and the
`maintain` branch (531). Replace the `hook` branch (541) with the early exit. Drop `CODEXCLAW_RECALL_MAINTENANCE`. The size limit still holds, because every
refreshing search and `cxc chat index` enforces it during ingest. Keep the `recall_hit_counts` table unread. Dropping it
would change the schema that wp1 just isolated.

**`subagent-config/src/fallback-dispatch-cli.ts`.** Remove `DISPATCH_GUIDANCE`, `sessionFallbackNotice` and the session-start
branch (9-37). Only the JSON protocol remains.

**`subagent-config/src/fallback-dispatch.ts`.** Remove `managedSpawn` and `issueManagedSpawn` (236-267). Keep writing
`spawnIssued:false` and `toolUseId:null`, because 0.2.48 rejects a dispatch file without them (99-101).

**`subagent-config/src/capability-lock.ts:109`.** Remove the required `plugin_hooks` capability.

**`provider-bridge/src/cli.ts`.** Remove `runSessionStartHook` (70). Replace its branch (93) with the early exit.

**`config-guard`.** In `features.ts:15-20`, remove `"hooks"` from `DECLARED_FEATURES`. In `cli.ts`, replace the `hook` case (172) with the early exit
and remove the `clearSelfHealOptOut` call (201). In `deactivate.ts`, remove the opt-out write (27, 94-104). Correct the help text at
`cli.ts:34-35`. In `activate.ts:224`, keep the ownership record of a flag that is no longer declared, so `cxc disable` can still
revert the `hooks` flag that an older version turned on:

```ts
const flags: Record<string, FlagRecord> = {};
for (const [key, record] of Object.entries(priorManifest?.flags ?? {})) {
  if (!(DECLARED_FEATURES as readonly string[]).includes(key)) flags[key] = record;
}
for (const key of DECLARED_FEATURES) { /* unchanged */ }
```

**`cxc-ops/src/cli.ts`.** Replace the `hook` case (116) with the early exit. Remove the `hooks` case (96) and `resolvePluginKey` (62), whose only remaining use was the
trust check. Rename `parseHookOptions` to `parseDoctorOptions` and drop `--bootstrap-ok` and `--key`.
Remove `hooks` from `bin/cxc.mjs:44,91` and from the root `bin/codexclaw.mjs:274,490`.

**`cxc-ops/src/manifest-targets.ts:154-181`.** Replace the hook file loop with one rule. Build and doctor share it:

```ts
const hooks = manifest.hooks;
const none = typeof hooks === "object" && hooks !== null && !Array.isArray(hooks)
  && Object.keys(hooks).length === 0;
if (!none) {
  issues.push({ kind: "hook", message: 'plugin.json must declare "hooks": {} so that Codex loads no lifecycle hook' });
}
if (existsSync(join(pluginRoot, "hooks"))) {
  issues.push({ kind: "hook", message: "hooks/ must not exist in the payload" });
}
```

Then remove the unused hook types, `targetsInCommand` and `PLUGIN_ROOT_TARGET`.

**`cxc-ops/src/doctor.ts`.**

| Check | Today | After |
|---|---|---|
| `manifest` (337-344) | WARN when the hook count is 0 | PASS when the file parses. No hook count |
| `hooks` (from `manifestTargetChecks`) | Files and commands exist | PASS with "no lifecycle hooks registered", FAIL on the rule above |
| `hook-trust` (398, 540) | WARN when nothing can be hashed | Removed |
| `hook-execution` (399, 520) | WARN without a recent run | Removed, with `observationNow` and `observationMaxAgeMs` |
| `features` (183) | Requires `hooks` | Requires `multi_agent` and `goals`. `default_mode_request_user_input` stays optional |
| `install-root` (505) | "is running hooks from a path that no longer exists" | "is still using the removed folder" |

A healthy install must not get a WARN because it has no hooks. Users who upgrade keep old trust entries in `config.toml` under
`[hooks.state]`. They have no effect, and codexclaw does not edit them.

### Skill, agent and README text

Skills must not promise automatic behavior that is gone. Edit these files, and use the text scan in the ratchet to find the rest.

| File | Change |
|---|---|
| `skills/pabcd/references/delegation.md` | Rename "SessionStart dispatch card" to "Dispatch card" and update its links (167). Keep the resolver cell and alias table (133-141). Add the packet rules below. Remove the statement that SessionStart announces the protocol (near 284) |
| `agents/{executor,explorer,reviewer}.toml:13-15`, `agents/README.md:69,115` | "You are a leaf agent. Do not spawn agents." Remove the claim that a hook denies it or injects settings |
| `skills/worktree-guardian/SKILL.md:47-49,75-103` | Keep the never-list and procedures. Remove sections 5 and 6 and say that nothing blocks the command |
| `skills/loop/references/waiting.md` | Say to run `cxc bg drain` at the start of a goal turn, and keep the rule to read an automation's owner before changing it. wp2 removes the last paragraph |
| `skills/loop/references/{runtime-lifecycle,divergence-tiers}.md` | wp2 owns this text. Check that no Stop hook claim remains |
| `skills/{search,lunasearch}/references/subagent-attachment.md` | The dispatcher attaches skills. Nothing adds their text later |
| `skills/interview/references/mind-dispatch.md:21` | Remove automatic role settings. wp2 owns the other interview text |
| `skills/qa/references/{evidence-contract.md:35-41,scope-and-binding.md:20-23}`, `skills/skill-hub/references/catalog.md:15` | Remove hook claims, handed over by 020 |
| `skills/pabcd/references/dispatch-surfaces.md:108,121` | Remove guard and spawn hook claims |
| `skills/recall/references/index-and-injection.md`, `skills/repo-map/SKILL.md:121` | Remove automatic injection |
| `skills/dev/SKILL.md:132` | Keep DEV-SHELL-TEXT-01 as a writing rule |
| `README.md:76-84` and both translations | Remove "Agent-created thread approvals" |

Packet rules for `delegation.md` (A9):

1. Before a spawn, read the role's settings with `cxc subagents get <role>` or the `subagents_get` tool. Pass `model` and
   `reasoning_effort` yourself when they are set and the spawn is not a full-history fork. Put `promptOverride` at the top of
   the task.
2. Name the skills that the child must read and give the full `SKILL.md` path for each one. A mention in a V2 message is not expanded.
3. State the write scope, and add "You are a leaf. Do not spawn agents."
4. The child's report is unverified. The main agent opens the named evidence, reruns the decisive check, and names the child's evidence path
   in the C>D `did` (020, section 7).

## Build, CI and tooling consumers

| Consumer | Change |
|---|---|
| `scripts/build.mjs:103-109` | No logic change. It gets the new rule through `validateManifestTargets`. Update the comment |
| `scripts/gate.mjs:308-320,354` | Delete `checkCounts` and its entry. The inventory check covers it. Keep the false-claim patterns (150-166) |
| `scripts/inventory.mjs:85-101,191-205` | `collectHooks` calls `.map` on the manifest value and would crash on `{}`. Return `[]`, and report a violation if the value is not `{}` or `hooks/` exists. `inventory.json` keeps `"hooks": []` |
| `scripts/sync-readme-badges.mjs:32-37` | `.length` of `{}` is undefined. Use `Object.keys(manifest.hooks).length` |
| README badges | `inventory.mjs --write` sets them to 0 |
| `scripts/platform-smoke.mjs:76-85,108` | Remove `checkHookBench` |
| `scripts/{hook-bench,hook-bench-compare,hook-observation,probe-evidence,probe-recorder}.mjs` | DELETE, 5 files and 1,096 lines. They replay, record or verify hook runs |
| `pabcd/src/release-gate.ts:164,390` | Remove the `hook-benchmark` receipt. It is required from 1.0.0 and could never be produced |
| `pabcd/src/release-cli.ts`, `release.yml:169,225` | No change. `--hooks 0` is valid |
| `.github/workflows/packed-install.yml` | Remove both `hooks retrust` calls (157, 193). Check `["manifest", "hooks"]` at 166. Rename the step and the final message (201) |
| `ci.yml`, `wsl.yml` | No change. They call `platform-smoke.mjs` |
| `port-provenance.json:10,131,147-148,220-221` | Remove hook deltas and the names of deleted tests |
| `gui/src/server/middleware.ts:36-38` | Comment only. The GUI has no hook feature |
| `cxc-ops/src/scouting-bundle.ts:96` | No change. It reports 0 |
| `docs-site/`, `docs/`, `structure/` | Rewrite `docs-site/src/content/docs/reference/hooks.md` here with the D9 content below. The page stays and is the only public home of that table. wp6 verifies it and updates the other pages, which link to it |

## Tests

DELETE 55 files, 17,565 lines.

| Folder | Files |
|---|---|
| `pabcd-state/test` (24) | `agent-thread-permissions`, `automation-ownership-gate`, `cli-bounds`, `comment-lint`, `edit-shape`, `friction`, `git-write-guard`, `goal-gate`, `hook-continuation`, `hook`, `idle-edit`, `interview-policy`, `memory-write-gate`, `minds`, `parse`, `render-observations`, `rules`, `shell-write-destinations`, `transcript`, `worktree-guard-win`, `worktree-guard`, and from 020 Part 2 `goal-active`, `review-round`, `subagent-evidence` |
| `subagent-config/test` (9) | `explorer-role-routing`, `final-gate-guard`, `l1-injections`, `spawn-attach-hook`, `spawn-items-boundaries`, `spawn-items-managed`, `spawn-items-routing`, `spawn-wrapper`, `dispatch-card` |
| `cxc-ops/test` (4) | `compact-affordance`, `hook-observation`, `hook-trust`, `map-affordance` |
| `recall/test` (2) | `hook`, `cwd-context` |
| `bg-wake/test`, `config-guard/test` (2) | `hook`, `self-heal` |
| `test/` (14) | `hook-e2e`, 4 `hook-bench*` files, 4 `probe-*` files, 5 files in `probe-fixtures/` |

Before deleting, move the cases that 020 Part 2 names: plan cases from `goal-gate`, gate cases from `pr-record`, and four path cases from
`subagent-evidence`. Also confirm that wp2's tests cover two processes creating an IDLE state at once (`hook-e2e:352`).

MODIFY these files. Remove only the cases that call deleted code.

- `pabcd-state/test`: `attest-shape-hint`, `criterion-decision-link`, `crlf-inputs`, `interview-ledger`, `orchestrate-cli`,
  `plan-delta`, `pr-record`, `pr-record-install`, `release-gate`, `rescan-coordinator`, `reviewer-producer-contract`, `state-root`, `state`,
  `worktree-source-integration`. wp2 may already have changed some of them.
- `pabcd-state/test/help-verbs`: remove the `memory-cli.ts` import (140) and every `memory allow-write` case with its helpers (146-194).
  wp2 edits other lines of the same file.
- `recall/test`: `hit-count`, `index-budget`, `index-freshness`, `memory-status`, `round2`. In `maintenance`, keep the footprint cases and
  rename the file to `footprint.test.ts`.
- `cxc-ops/test`: `cxc-ops`, `doctor-features`, `fixtures`, `manifest-targets`.
- `config-guard/test`: `activate`, `features`, `soft-failure-visibility`, `deactivate-drift`. Add one case: a prior `hooks` record survives
  a second `enable`, and `disable` reverts it.
- `subagent-config/test`: `fallback-dispatch`, `fallback-dispatch-cli`, `capability-lock`.
- `bg-wake/test/cli`: remove the switch cases. Add adoption, more than 5 records, a mismatching session, a subagent session, a corrupt state
  file, no session, and a linked worktree with `--cwd`. The refusal cases assert that every job record is byte-identical.
- `test/`: `build`, `gate`, `inventory`, `manifest-policy`, `packaging` (123-124 expects `hook.js`), `payload-bin` (88-93 starts from the
  hook, use the first `cxc orchestrate P` instead), `skill-catalog` (63), `platform-smoke`.

### The ratchet: NEW `test/no-lifecycle-hooks.test.mjs`

The existing `test/*.test.mjs` pattern in `npm test` picks it up, so CI needs no new job.

| Case | Assertion |
|---|---|
| R1 | `manifest.hooks` deep-equals `{}` |
| R2 | `hooks/` does not exist, and no file named `hooks.json` exists in the payload |
| R3 | No file in `components/*/dist` or `scripts/` contains `hookSpecificOutput`, `permissionDecision` or `hook-observation` |
| R4 | `validateManifestTargets` on a temporary plugin reports a problem for `[]`, a missing field, a path list, an inline hook, and `{}` with a `hooks/` folder. It accepts only plain `{}` |
| R5 | Skills, agent files and component READMEs contain none of: `hooks retrust`, `config interview`, `memory allow-write`, `cxc bg on`, `cxc bg off`, `cxc bg status`, `cxc bg removal`, `CXC_BGWAKE`, `spawn-attach hook`, `WORKTREE-GUARD-0`, `SHELL-SUBST-01` |
| R6 | Each of the 8 old entry files exists. Run with `hook <event>` for every event it was registered with, with valid, empty and malformed input, it exits 0 with empty stdout and stderr, and the temporary home and project stay byte-identical. `pabcd-state hook stop` and `pabcd-state hook pre-tool-use-memory-write` are named cases. The event list is a fixture in the test, because `hooks/` is gone |

R1 and R2 give zero registrations. Zero registrations mean zero hook processes and zero folder hashes per command, because
Codex reaches both only through a registered handler (`command_runner.rs:239-240`). The live measurement below confirms it.

## Measuring before and after

Nothing here touches `~/.codex`. Everything lives in `~/.cache/codexclaw/scratch/hookless-measure/` and is deleted afterwards.
The scripts are not shipped. wp6 records the numbers.

1. Create two payloads. `before` is `git archive e8ce9d2f`, `after` is a copy of the built worktree.
2. Give each its own `CODEX_HOME`, `CODEXCLAW_HOME`, `HOME` and empty git project. Add the payload as a local marketplace and install it
   there with `codex plugin add codexclaw@codexclaw`. Before each run, stop if `CODEX_HOME` does not resolve inside the scratch folder.
3. Start a small local server that speaks the Responses API, and configure it as the model provider in both homes. It asks for 100
   shell calls of `/usr/bin/true`, one per response, and then ends. No account, network or model randomness is involved.
4. Count processes by setting `NODE_OPTIONS=--require <scratch>/log-node.cjs`. The preload appends the time, process id and arguments of
   every Node process to a file. Count the lines whose script path is inside the payload.
5. Measure latency at the server, from sending a call to receiving its output. Report the median, 95th percentile and load average.
6. Run `codex exec --dangerously-bypass-hook-trust --dangerously-bypass-approvals-and-sandbox` three times per payload, alternating between
   them. Bypassing trust is needed so that `before` really runs its hooks. It is acceptable because the only command is `/usr/bin/true`.

| Count | `before`, expected from the manifest | `after`, required |
|---|---|---|
| Hook processes per shell command | 2 | 0 |
| Hook processes per session start | 9 | 0 |
| Hook processes per prompt | 5 | 0 |
| Hook processes per normal stop | 2 | 0 |
| MCP server processes per session | 1 | 1 |

`before` is the positive control. If it does not show about 200 hook processes for 100 commands, the counter is broken and the run
does not count. The `after` median must not exceed the `before` median. Zero processes is the pass condition, and latency is reported.

## D9. Protections that end

This table goes into `docs-site/src/content/docs/reference/hooks.md` under the title "No lifecycle hooks". That page is its only public home.

| Protection that ends | What remains | Automatic block left |
|---|---|---|
| Memory-write blocking | Skill text says to write memory only on request. Optional profile below | None |
| Managed-worktree deletion blocking | Never-list in worktree-guardian. Codex itself refuses some `rm -f` forms when approval is `never` | Partial, from Codex |
| Git writes outside the bound worktree | wp2 checks the session and source binding when a phase changes | None at the time of the write |
| Risky shell substitution denial and advice | DEV-SHELL-TEXT-01 in the dev skill | None |
| Automation ownership | "Read the owner first" in `waiting.md` | None |
| Goal-budget denial | `durable-goalplan.md` says to create the goal without `token_budget` unless the user asked for one (wp2) | None |
| Interview denial during a goal | Interview and loop skill text | None from codexclaw |
| Goal completion denial | `cxc loop finish` and the `LOOP DONE` condition | None. `update_goal` can be called without it |
| Patch comment lint | Review and the repository's own lint | None |
| Subagent recursion denial | "You are a leaf" in the packet and agent files | Only the host's own limits |
| Automatic approval for agent-created threads | The user picks Full Access in the composer | Not applicable. `agentCreatedThreadAutoAllow` has no effect |
| Worker evidence checks | The main agent reruns the check through `cxc receipt test` and names the child's evidence path in the C>D `did` | The C>D receipt check. A skipped look at the child's work is not detected |
| Stop caps, 3 per phase and 24 per turn | Codex's own limits and LOOP-DOOM-01 | None from codexclaw. Turns without progress are not capped |
| Chat `orchestrate` command | The agent runs the CLI on the user's request and supplies the attestation | The normal phase checks. The ledger says `actor:"agent"` |
| Reviewer verdict tied to the plan digest | The A>B attestation carries the verdict | A>B refuses a declared fail. A verdict that was misreported or predates a plan edit is not detected |
| Interview answers captured by a hook | The agent records them with `cxc scan record --asked/--answer` | I>P needs a record. It does not prove that the user said it |
| Saved subagent settings applied to every spawn | The main agent reads them and passes model, effort and prompt | None. A forgotten setting means the child inherits the session's model |
| Denial of a spawn marked as the final gate when a test or QA receipt is missing or stale | The main agent checks the receipts before it dispatches the reviewer. `cxc loop finish` checks them again for a plan with `schemaVersion` 2 or later | None at the spawn. `cxc loop finish` refuses such a plan while a required receipt is missing or belongs to another source state |
| Denial of a managed dispatch that forks the full history or carries an invalid marker | `delegation.md` says to use a fresh context and the marker that `claim` returned | None at the spawn. `cxc subagents dispatch` still refuses a wrong attempt id and hands out each attempt once |

### Optional user protection

codexclaw does not install these. A plugin manifest cannot ship rules or permission profiles. The facts come from the
`nohooks` research answer (source reading at 0.180.0). The examples were not run, so the page must tell users to test them in a
disposable folder.

A permission profile is the stronger option. The operating system enforces it for child processes and `apply_patch`:

```toml
approval_policy = "never"
default_permissions = "almost-full"

[permissions.almost-full.filesystem]
":root" = "write"
"/Users/you/.codex/memories" = "read"
"/Users/you/.codex/worktrees/keep-this-one" = "read"
"/Users/you/.ssh" = "deny"

[permissions.almost-full.network]
enabled = true
```

- It is ignored when `sandbox_mode` is set anywhere, or with `--sandbox` or `--yolo`.
- With only `read` entries, an `allow` rule can remove the sandbox. At least one `deny` entry prevents that.
- It adds a sandbox wrapper process to each command and can break some tools. MCP servers and browsers are outside it.
- A `read` worktree also blocks normal work there. Use it for worktrees that must be kept.

A rule in `~/.codex/rules/` is cheaper and only catches simple mistakes:

```python
prefix_rule(
  pattern = ["git", "worktree", "remove"],
  decision = "forbidden",
  justification = "Ask before removing a worktree.",
)
```

- It compares literal leading words and does not understand paths.
- Redirections, variables, `sh -c` and input to an open shell can bypass it. `apply_patch` never consults it.
- One syntax error disables all user and project rules.

## Other disclosed losses

- Saved subagent settings include those from the GUI. Losing their automatic use is the most visible change for people who use mixed models.
- Skill text is no longer copied into V2 child messages.
- Recall context, the interview prompt and the worktree notice no longer appear on their own.
- A finished background job does not wake the agent. The result waits for `cxc bg drain`.
- A finished job whose session is gone is no longer adopted automatically. `drain` counts it and prints the command, and
  `drain --adopt` takes it. With `--adopt` a job of a live session can still be taken, and that session then no longer receives it.
- An optional feature flag is no longer switched on by itself after a marketplace install.
- An index that nobody searches is no longer trimmed in the background.
- `CODEXCLAW_PABCD=off`, `pabcd.enabled` and the interview policy have no effect, because they only switched hooks off. wp6 removes them
  from `docs-site/src/content/docs/guides/pabcd.md:66`.
- The render reminder, repeated-edit hint and idle-edit hint are gone.
- Sessions that are open during the upgrade keep their old hook list until Codex restarts. If the old version folder is gone, those hooks
  report a missing file. Otherwise they do nothing.

## Order of work

Steps 1 to 3 are one commit each. Build, tests and gate are green at every commit.

1. Add identity checks and adoption to `drain`, with its tests, and add the packet rules. Hooks, their handlers and their tests stay untouched,
   and `selectWake` keeps its name.
2. Remove the hooks in one commit: the manifest value, `hooks/`, all handlers and CLI branches, 020 Part 2, the validator, doctor, inventory,
   badges, scripts, smoke check and workflow, with every deleted or changed test. Add the ratchet with R1 to R4 and R6. This cannot be split, because
   `hook-e2e`, `build`, `inventory`, `manifest-policy`, `packaging`, `skill-catalog` and the probe tests read the hook files or the compiled handlers.
3. Correct skill, agent, README and `hooks.md` text. Add R5.
4. Measure. This changes no shipped file.

Run the full command block below before each of the three commits. The final search applies from step 2.

Steps 2 and 3 ship together. Reverting them restores the hooks, although Codex may ask the user to approve them again.

```bash
npm run build
node plugins/codexclaw/scripts/inventory.mjs --write
npm test
node plugins/codexclaw/scripts/inventory.mjs --write --tests <measured total>
npm run gate
node plugins/codexclaw/scripts/inventory.mjs --check
node plugins/codexclaw/scripts/check-prompt-architecture.mjs
npm run smoke
rg -n 'hookSpecificOutput|permissionDecision|hook-observation' plugins/codexclaw/components plugins/codexclaw/scripts
```

The final search must return nothing. The first `--write` comes before the tests, because the inventory and badge tests
read the generated files. The second one only updates the test badge to the total that `npm test` reported.

## Acceptance

| ID | Trigger | Observed result |
|---|---|---|
| H1 | `npm test` | R1 to R6 pass |
| H2 | In a temporary copy, set `hooks` to `[]` and run the validator | One hook issue that names `{}` |
| H3 | `cxc doctor --json` on a healthy fixture | `manifest` and `hooks` are PASS. `hook-trust` and `hook-execution` are absent |
| H4 | `codex features list` fixture with `hooks false` | `features` is not FAIL |
| H5 | A job finishes under live session A, B runs `cxc bg drain` in the same folder, then A does | B sees a count and the `--adopt` command and changes no record. A receives the job without `(adopted)` |
| H5a | A job finishes under session A, then `cxc bg drain --adopt` runs twice under B | The first call prints it with `(adopted)`, the second prints nothing new |
| H6 | `CODEX_THREAD_ID=A cxc bg drain --session B` | Exit 1, and no job record changes |
| H6a | `CODEX_THREAD_ID` is a child thread in the native database fixture, with and without the parent's id in `--session` | Exit 1 twice. No job is adopted or marked delivered, and the parent's state is unchanged |
| H6b | `drain` from a linked worktree, then again with `--cwd <native directory>` | Exit 1 that names the directory, then the job from the linked worktree is printed |
| H6c | A recovered loop whose existing work lives in non-native directory X, `drain --cwd X` | Exit 0, the job is printed once |
| H7 | `cxc hooks retrust` and `cxc config interview off` | Non-zero exit with a usage message |
| H8 | Prior install record owns `hooks`, then `enable` and `disable` run | `features disable hooks` is called once |
| H9 | Fresh payload with no state, then `cxc orchestrate P` | State is created and P is entered |
| H10 | The measurement above | `before` shows about 2 per command, `after` shows 0 |
| H12 | `node components/pabcd-state/dist/cli.js hook stop` and `... hook pre-tool-use-memory-write` with a real payload | Exit 0, no output, no file written |
| H11 | `packed-install` workflow | Install, doctor, downgrade, upgrade and remove pass without a trust step. NOT RUN until a push is authorized |

## Not verified yet

- The `{}` result comes from source reading. H10 is the first live check.
- The isolated run assumes that a local marketplace, a local Responses server and `NODE_OPTIONS` work together in `codex exec`. Codex may
  clear the environment for hooks. The positive control detects that, and the fallback is a `node` wrapper placed first in `PATH`.
- The effect of a read-only memories folder on Codex's own memory writer is unknown.
- `cxc subagents get` correctly ignores untrusted project settings (`store.ts:194`) but does not say so. `subagents_get` is described as
  showing source and scope. Whether it also shows the warning was not checked.

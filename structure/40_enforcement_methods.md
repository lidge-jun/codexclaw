---
created: 2026-06-30
updated: 2026-12-30
tags: [codexclaw, enforcement, sot, design]
aliases: [Enforcement Methods Catalog, codexclaw enforcement ladder, how to enforce]
---

# Enforcement Methods Catalog (SOT)

> `00_philosophy.md` §1 states the tension: a command can refuse, or prose can only suggest. This file says how
> strongly codexclaw can enforce an intent since it stopped registering lifecycle hooks on 2026-12-25. Use it to stop
> writing "enforced" where only guidance exists.

---

## The ladder

The tier numbers are older than the hook removal. Skills and plans cite them, so retired numbers are kept and never reused.

| Tier | Mechanism | Status | Can it block? | Limit |
| --- | --- | --- | --- | --- |
| E1 | Tool-call deny (`PreToolUse`) | RETIRED 2026-12-25 | No longer available | Ran a process for every matching tool call |
| E2 | Stop-continuation block | RETIRED 2026-12-25 | No longer available | Codex's native goal starts the next turn |
| E3 | Tool-input rewrite | RETIRED 2026-12-25 | No longer available | The main agent writes the full spawn packet |
| E4 | Injected directive | RETIRED 2026-12-25 | No | `cxc loop status` prints the position when it is run |
| E5 | Spawn packet written by the main agent | live | No | A skipped step is not detected |
| E6 | Frontmatter visibility (`allow_implicit_invocation: true`) | live | No | Each visible skill costs context |
| E7 | Skill and document prose | live | No | Guidance only |
| E8 | Command gate: `cxc orchestrate`, `cxc loop finish`, `cxc receipt test`, the build, tests and CI | live | Yes, when the command runs | Nothing forces an agent to run the command |

Claim "enforced" only for E8, and name the command. E5 to E7 are "guidance".

## What E8 covers

| Command | Refuses |
| --- | --- |
| `cxc orchestrate <phase>` | An illegal edge, a missing attestation, plan folder, research entry or audit verdict, a B without a source or plan change, a missing or stale test receipt for a bound session |
| `cxc loop finish` | Open cycles, unfinished work phases, criteria without evidence, unreadable state, a moved source |
| `cxc loop init` | Replacing open work without `--supersede` |
| Every PABCD verb that writes state | Another session's id, a subagent, an archived thread or corrupt state |
| `npm run gate`, `npm test`, CI `gates` job | Drift in status ledgers, inventory, eager prompt sizes (`<= 7,900B` per `SKILL.md`), single-link routing, orphan references, implicit trigger overlaps, duplicate rule IDs, false enforcement claims, shrink-only file/function/skill-script/unused-export baselines, promoted `/correct` fixtures, tracked non-Markdown `devlog/` artifacts & Markdown byte budget, and stale `dist/` |
| `cxc lint --files` / `--exports` / `--check` | Zero-dependency comment diet, 1-line pass-through wrappers, single-re-export shims, test slop, empty `catch`, `NODE_ENV==='test'` leaks, suppression-count growth, prod-only unused exports & import cycles, and shrink-only file/function/skill-script size ceilings (runs in standalone payloads without `node_modules`) |
| `cxc correct --check` | Any promoted `/correct` rule whose bad fixture misses an expected sub-rule or whose good fixture fails (supports downstream `.codexclaw/corrections/registry.json`) |
| `cxc orchestrate D` with a Git baseline | Missing test review, visual test additions, a declared fix over budget or unjustified excess test lines |
| `node .github/scripts/run-trusted-base-policy.mjs BASE HEAD` in PR & push CI | Executes trusted base-commit `check-diff.mjs` first (blocking self-grading weakenings), then HEAD `check-diff.mjs` for JS/TS slop regressions, suppression growth, shrink-only ceilings, and baseline anti-tamper (`size-ratchet-baseline.json` + `prompt-architecture-baseline.json`) |

Both use Git rename detection and the path rules in `pabcd-state/src/diff-gate.ts`.
Generated outputs, binaries and vendor files do not earn production credit. Review mixed files
and unconventional test locations manually. CI compares merge-base to head. Only the test growth
note skips PRs labelled `ci:train`. Warnings about size or ratio require review.

Known limits (Wording Downgrade):

- Static gates check syntax, structure, and size only; they cannot decide semantic comment value, whether a reviewer was independent, whether a lane genuinely read its sources, or whether a subtle behavioral bug was missed. Semantic judgment stays in independent C-Gate review.
- `update_goal` can be called without `cxc loop finish`.
- A direct edit of a state file bypasses local checks; baseline raises are caught by CI anti-tamper and PR review.

## Picking a tier

1. If a phase change or completion can carry the check, put it into the command (E8) with positive and negative tests.
2. If it is a property of the repository, use a test or the gate (E8).
3. If it concerns a child, put it into the packet the main agent writes (E5) and say that omission is not detected.
4. Otherwise write one sentence at its owner (E7) and call it guidance.

## Hard limits

- codexclaw cannot stop a shell command, an edit, a spawn or the end of a turn. The protections that ended and optional
  user settings are listed in `docs-site/src/content/docs/reference/hooks.md`.
- The manifest declares `"hooks": {}`. The build, `cxc doctor` and `inventory.mjs` refuse any other value, and
  `plugins/codexclaw/test/no-lifecycle-hooks.test.mjs` keeps it that way.
- Nothing observes that a skill or a reference file was read.
- codexclaw never writes the native goal. Only the main session calls `create_goal` and `update_goal`.

## History

Until 2026-12-25 E1 to E4 were live through up to 32 hook handlers. The reasons for the removal and the measurements are in
`devlog/_plan/261224_hookless_loop/000_plan.md`. The older mapping of register rows to tiers is in git history before
that date.

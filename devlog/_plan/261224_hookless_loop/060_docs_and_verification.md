# 060 Docs, inventory, final verification

Runs last. It changes no behaviour. It makes every public statement match the shipped plugin and collects the evidence for c-1 to c-7.

## File-change map

| Action | Path | Change |
|---|---|---|
| MODIFY | `README.md`, `README.ko.md`, `README.zh.md` | Remove hook counts, hook trust steps and automatic guards. Describe `$loop`, `cxc loop status`, `cxc loop finish`, research sizes. State that the architect is consulted only under the 040 conditions. |
| VERIFY | `docs-site/src/content/docs/reference/hooks.md` | wp3 rewrites it as the single public home of the ending-protections table. wp6 checks links and wording only. |
| MODIFY | `docs-site/src/content/docs/**` files returned by `rg -li hook docs-site/src` | Correct installation, first run, troubleshooting, plugin manifest, subagents, PABCD and commands pages. |
| MODIFY | `docs/security-hardening.md` | Ending protections, optional user rules and permission profile, each with known gaps from 030. |
| MODIFY | `docs/native-thin-harness.md`, `structure/*.md` returned by `rg -li hook structure docs` | Source-of-truth sync, including enforcement tiers. Historical entries stay dated. |
| MODIFY | `CHANGELOG.md` | One `[Unreleased]` entry, breaking changes first: hooks removed, protections ended, new P>A field, chat `orchestrate` command ended, saved subagent settings no longer applied automatically. |
| REGENERATE | `plugins/codexclaw/inventory.json`, README badges | `inventory.mjs --write --tests <N>`, with N taken from the final `npm test` output. |

No version bump and no release. The downstream `noslopdesign` repository is not touched. Its next sync needs the four links in its own `SKILL.md` removed first, which the final report must mention.

## Coordination decisions made by main

| Topic | Decision |
|---|---|
| Empty index with a read-only search (010 open question) | Fall back to the raw scan when the index holds no files and rollouts exist. Included in wp1 with a test, since silent "no hits" was the owner-visible failure. |
| Narrower architect rule (040) | Accepted. |
| Size of 001 | `deep`. |
| PABCD on/off switch (020) | Deleted in wp3, nothing reads it afterwards. |
| `goal-active.ts`, rest of `subagent-evidence.ts` | Deleted in wp3 when 020 Part 2 leaves no importer. |
| `spawn-wrapper.ts` | Deleted in wp3. 050 must not cite it as unchanged. |
| `waiting.md` last paragraph | wp2 rewrites it. wp3 only verifies that no hook claim remains. |
| Attest table in `recovery-card.ts` | wp2 creates it, wp4 adds `research`. |
| `catalog-discovery.yaml`, `catalog-configurator.md`, `visual-qa.md` | wp5 owns the design-related edits, after wp3 and wp4 have landed. |
| Saved subagent model settings | `subagents_get` stays. The delegation reference tells the main agent to read and pass them. |
| Background results from another live session | `drain` returns only the caller's jobs and counts the rest. `--adopt` takes them explicitly. |
| Extra ending protections named by 020 | Stop caps, chat `orchestrate` command, reviewer verdict tied to the plan digest, hook-captured answers. 030 carries the rows, wp6 the changelog. |

## Verification matrix

| Criterion | Evidence |
|---|---|
| c-1 | Built payload manifest, ratchet test, isolated-home run showing 0 codexclaw processes for a shell command and an edit, protection table |
| c-2 | Ratchet mutation tests that fail when a hook is added, before and after report from the 030 measurement |
| c-3 | CI fixture plus one local run of the real older build in a temporary home, doctor output for an empty index |
| c-4 | Gate fixtures for missing, skip, standard and deep, prompt-architecture check, one small-fix walk-through |
| c-5 | Byte counts, D11 test, blind comparison record with its limits |
| c-6 | End-to-end CLI test in a temporary home with a fixture thread database, from identity to `LOOP DONE`, plus restart from `loop status` only |
| c-7 | `npm run build`, `npm test`, `npm run gate`, prompt-architecture and inventory checks on the final commit, independent review verdict |

A live interactive Codex session with the new payload in the owner's real home is NOT RUN by design, because installation is out of scope. The isolated-home run covers the manifest and process claims.

## Accept criteria

1. `rg -n -i "hook" README*.md docs docs-site/src structure plugins/codexclaw/skills` returns only historical entries, framework terms such as React hooks, Git hooks, or statements that no lifecycle hook exists. Each remaining hit is reviewed.
2. The docs-site build and link check pass, or are reported NOT RUN with the reason.
3. All seven rows of the matrix have captured output under the bound evidence directory.


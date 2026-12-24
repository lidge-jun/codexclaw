# 001 Research synthesis

Dated 2026-12-24. Size: deep. Seven read-only research runs answered seven questions. This page keeps what changed a
decision, how strong the evidence is, and what speaks against the choice made. It also follows the record format that
[040](040_research_gate.md) introduces, so later cycles of this unit can name it in their P>A attestation.

## How to read the evidence

The research runs opened the pages themselves and marked each claim VERIFIED or REPORTED. For this synthesis, thirteen
of the heaviest sources were reopened on the same day and compared with the claims. They carry "rechecked" below. The others
rest on the research run alone. Raw answers are in `~/.cache/codexclaw/scratch/improve-20261224/*.json` on the owner's
Mac, outside the repository, so this page repeats every URL that a decision depends on.

| Strength | Meaning here |
|---|---|
| Strong | Product source code or a measurement with a published method |
| Medium | A vendor's own measurement, or a merged change with a stated reason |
| Weak | One user's report, a small sample, or an inference |

## Findings

### 1. Hook design (`hooks.json`)

- Codex verifies the whole plugin folder before each plugin hook and spends the hook's own timeout on it. Strong (S1, S2).
  One Windows report measured 2.5 s for codexclaw's 1,300 files.
- A timed-out hook lets the tool run by default. A protection carried by a slow hook is therefore absent when the
  machine is busy. Strong for the default, weak for the one published experiment (S3).
- Leaving out the manifest's hooks field makes Codex load `hooks/hooks.json`. An empty object prevents that. An empty array
  does not, because the parser turns it into "no declaration". Strong (S4, S5).
- The run itself recommended fewer hooks with a small native gate. It found no general move from hooks to skills.

### 2. Running without hooks (`nohooks.json`)

- A Codex plugin can ship skills, MCP servers, apps and hooks. It cannot ship command rules or permission profiles. Strong (S4).
- Command rules compare leading words. They cannot protect a directory tree, and several shell forms avoid them. Strong for
  the source, weak for the individual bypass reports (S6).
- A custom permission profile can keep named paths read-only while the rest of the disk stays writable. It is not available
  in true full access. Strong, not reproduced on this machine (S7).

### 3. Long-running loops (`loops.json`)

- Codex's native goal starts a new turn when the thread becomes idle and stores its state in SQLite. A Stop hook is not
  needed to keep going. Strong (S8).
- Combining a Stop hook with the native goal gives two owners for one loop. The nesting is an inference, and one report shows a goal
  turn starting after a hook asked to stop. Weak (S9).
- A phase gate can live in the command that changes the phase. Superpowers' `task-done` writes completion only after the test
  command succeeds. Strong as an existing design, with no measured effect (S10).
- Such a gate does nothing if the agent never calls it. oh-my-claudecode put the gate's output into the goal condition
  to remove a deadlock. Medium (S11).
- Compaction loses state. Reports include a cancelled pause that was applied again and a round limit that was forgotten. Weak each,
  consistent together (S12, S13).

### 4. Harness size (`harness.json`)

- For strong models a small harness scored higher and cost 45% less. For weaker models the vendor harness won. Strong (S14).
- The harness changes cost more than success. Turning on Codex subagents cost 3.0 times as much without a better success rate.
  Strong (S15).
- Mandatory delegation to a specialist raised cost by about 55%, and a "check again" ritual by about 23% with no gain.
  Medium, because this was a toy benchmark built by the vendor (S16).

### 5. Research before planning (`plan.json`)

- gstack sizes research as skip, standard or deep, with limits it calls caps and never targets. Standard allows 6
  sources and 10 calls, deep 12 and 20. It records which decisions changed and refuses a deep plan whose source table claims
  more than it shows. Strong that this exists, no measured effect on plan quality (S17).
- Compound Engineering has research agents write files and return a short gist. The main agent opens a file only when its
  gist can change a decision. Strong that this exists (S18).
- HumanLayer keeps the ticket away from code researchers, because a researcher who knows the desired feature returns opinions.
  Strong for the rule, weak for the effect (S19).
- "Research when unfamiliar" fails, because the model judges its own memory. The trigger has to be something observable.
  Medium, from a review of an open pull request (S20).
- Cheap subagents cost a coding benchmark about 4 points of pass rate while saving 32%. Larger split-up work
  kept its score with a mid-tier subagent. Medium (S21).

### 6. Design skills (`taste.json`)

- When the agent could capture and view its own screen, 12 of 12 results passed a blind human inspection. Rules, examples and checks
  alone passed 2 of 12. Strong for reproducing a target, and silent about originality (S22).
- Long fixed styles make different pages look alike, and models converge even without a skill. Medium (S23, S24).
- One concrete reference looks better than abstract rules. No large blind comparison was found. Weak (S25).

### 7. One fresh example (`trygoat.json`)

The run measured one site that the owner likes. Its strength comes from choosing the product's own event first, then
letting time, colour and copy follow it. This is one observation and an opinion, so only the process question goes into the plan. D11 keeps
the site itself out of every shipped skill.

## Lanes

All seven were `aside exec` runs on 2026-12-24. The ids come from their JSON files.

| Lane | Handle | Answer |
|---|---|---|
| Hook design | aside iSk8KXceRTGO9DHD | Use fewer hooks, keep a small native gate, and fail closed only where it matters |
| Protection without hooks | aside wc5VCZkzp3f3zpGP | Rules cannot protect a directory tree. A custom permission profile can, but not in true full access |
| Long-running loops | aside DQvc0Jj3vgYbGLgE | The native goal replaces a Stop hook, and one CLI command can gate each phase change |
| Harness size | aside jq8q5xr4lL0bNEEC | Less context helps strong models and hurts weaker ones. No evidence that hooks are disappearing |
| Research before planning | aside 9hKA8s1Fvs1WShlf | An observable trigger, a source limit, a file record and a tool that refuses weak evidence |
| Design skills | aside Q9etv3RJjC1XMXhO | A concrete reference plus a render-and-fix loop has better evidence than rule lists |
| One fresh example | aside h17o4gIHgVOSnTRX | Its strength comes from one product story that time, colour and copy all follow |

## Sources

| ID | Source | Opened | Supports |
|---|---|---|---|
| S1 | https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/hooks/src/engine/command_runner.rs | opened 2026-12-24, rechecked | Verification time is taken from the hook timeout |
| S2 | https://github.com/openai/codex/issues/64125 | opened 2026-12-24, rechecked | 2.464 s for 1,300 files on one Windows machine |
| S3 | https://github.com/openai/codex/issues/41979 | opened 2026-12-24 | The command ran after a hook timeout |
| S4 | https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/plugin-materialization/src/manifest.rs | opened 2026-12-24, rechecked | Manifest fields, empty object against empty array |
| S5 | https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/core-plugins/src/loader.rs | opened 2026-12-24, rechecked | Fallback to `hooks/hooks.json` |
| S6 | https://github.com/openai/codex/blob/rust-v0.180.0/codex-rs/execpolicy-rules/src/rule.rs and https://github.com/openai/codex/issues/68407 | opened 2026-12-24 | Prefix rules and their gaps |
| S7 | https://learn.chatgpt.com/docs/permissions | opened 2026-12-24 | Read-only paths in a custom profile |
| S8 | https://github.com/openai/codex/blob/main/codex-rs/ext/goal/src/extension.rs | opened 2026-12-24 | Native goal continuation |
| S9 | https://github.com/openai/codex/issues/52950 | opened 2026-12-24 | Stop hook and goal overlap |
| S10 | https://github.com/obra/superpowers/blob/main/skills/executing-plans/scripts/task-done | opened 2026-12-24 | Gate inside the command |
| S11 | https://github.com/Yeachan-Heo/oh-my-claudecode/pull/5569 | opened 2026-12-24 | Gate output in the goal condition |
| S12 | https://github.com/openai/codex/issues/60094 | opened 2026-12-24 | Old request applied again after compaction |
| S13 | https://github.com/obra/superpowers/issues/2481 | opened 2026-12-24 | Round limit lost in compaction |
| S14 | https://arxiv.org/abs/2612.02442 | opened 2026-12-24, rechecked (abstract) | Small harness, strong and weak models |
| S15 | https://arxiv.org/abs/2612.05657 | opened 2026-12-24, rechecked (abstract) | Harness and subagent cost |
| S16 | https://claude.dev/blog/unhobbling-agent-harnesses/ | opened 2026-12-24, rechecked | Cost of rituals and mandatory delegation |
| S17 | https://github.com/garrytan/gstack/blob/225af3000430af6e11444301a2f7144c9fbe424b/autoplan/DRIVER.md.tmpl | opened 2026-12-24, rechecked | Sizes, caps, changed decisions, refusal |
| S18 | https://github.com/EveryInc/compound-engineering-plugin/blob/6119fafcae8c4bf75147adbe12555d3b3efe707b/skills/ce-plan/references/research.md | opened 2026-12-24, rechecked | Files plus gist |
| S19 | https://github.com/humanlayer/humanlayer/blob/4537129dc271ad7544b63b9768af1a04ea33000c/apps/riptide-rpi-claude-plugin/skills/create-research/SKILL.md | opened 2026-12-24, rechecked | Ticket kept away from research |
| S20 | https://github.com/obra/superpowers/pull/2116 | opened 2026-12-24, rechecked | Observable trigger |
| S21 | https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence | opened 2026-12-24, rechecked | Cost and quality of cheap subagents |
| S22 | https://zettai.github.io/articles/specs-or-a-screenshot | opened 2026-12-24, rechecked (17 of 36 accepted, per-condition split from the run) | Capture and compare loop |
| S23 | https://spoko.space/blog/design-skills-for-ai-agents-tested | opened 2026-12-24 | One layout in six pages from a fixed style |
| S24 | https://skills.pub/en/blog/claude-code-design-skills-same-brief-tested | opened 2026-12-24 | 12 of 15 pages converged with and without skills |
| S25 | https://markwylde.com/blog/teaching-a-local-model-to-design/ | opened 2026-12-24 | References against public skills on a local model |

## Alternatives

- Merge 32 handlers into 8 and keep one native gate. This was the first plan. Finding 1 showed that the folder check would still run before every hook.
- Let hooks call the running MCP server. The folder check remains and the server becomes a new point of failure.
- Remove every hook and check at phase changes. Chosen.
- For research, a written instruction with no gate. Finding 5 shows agents skipping it, so P>A checks a record.
- For research, a separate CLI that counts every call, as gstack does. Rejected as ceremony, because it still cannot see unrecorded browsing.

## Decisions changed

| Decision | Before | After | Caused by |
|---|---|---|---|
| D1, D2 | 32 handlers merged into 8 | No hooks, declared as an empty object | Findings 1 and 3 |
| D4 | Completion guarded by a hook | `cxc loop finish` prints `LOOP DONE`, and the goal objective names that line | Finding 3 |
| D5 | Reminders injected after compaction | The loop reads a recovery card at each goal turn | Finding 3 |
| D7 | Plans could start from memory | Sized research with a record or a skip reason | Finding 5 |
| D8 | Notices in every session | Findings on demand | Finding 4 |
| D9 | Protection moved into plugin rules | Protections end, optional user-level settings are documented | Finding 2 |
| Architect consultation | Proposal and reflection for every plan | Only for contract, data format, security or ownership changes | Finding 4 |
| wp5 | More design rules | One chosen direction, then capture and critique | Findings 6 and 7 |

D3, D6 and D10 come from code reading and local evidence. External research did not change them.

## Counter-evidence

- Two of the seven runs recommended keeping a small set of hooks for dangerous actions and completion. Anthropic also recommends hooks for checks
  that must always run (https://claude.dev/blog/rethinking-claude-code-best-practices). The plan goes against this advice. Local counts support it,
  with 6 blocks in 63,852 commands and 187 timeouts in one day. The loss is real and D9 lists it.
- A clean comparison with and without hooks does not exist. The benefit of removal is expected from the timeouts and has not been measured.
- Finding 4 favours thin harnesses for strong models only. Users on weaker models may miss the removed reminders.
- One developer comparison found that written rules alone missed a failing install 3 of 3 times while a Git hook caught it
  (https://edgelog.dev/blog/harness-diet). This supports keeping the C>D receipt, which runs a real command.
- No source measured the effect of a research gate alone. A study of six popular skills found 18 of 24 combinations worse than no skill
  (https://relai.ai/blog/1-2m-github-stars-6-skills-most-made-claude-code-codex-and-antigravity-worse). It did not test planning skills.
  040 therefore keeps skip cheap and adds one attestation field.

## Not found

- An independent experiment on a research step before planning.
- Completion rates for native goal, Stop hook and external loop side by side.
- A blind study by several designers of the popular design skills.
- A reproduction on this machine of the permission profile. Phase 030 must describe it as documented and untested unless it runs the test.

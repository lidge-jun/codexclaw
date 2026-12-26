# Agentic AI Security — OWASP Top 10 for Agentic Applications 2026

Use this file when a system reads prompts, calls tools, keeps memory, runs generated code, or
coordinates several agents. Titles follow the
[official list](https://genai.owasp.org/top-10-for-agentic-applications-2026/) (checked 2026-12-26).
Classify a finding by its root cause, then note the other entries it enables.

## ASI01: Agent Goal Hijack
- Threat: Text the agent reads changes its goal, plan or choice of task. The text can come from a user, web page, document, tool result or another agent.
- Failure: Raw external text is joined to system instructions, or a command found in a file is obeyed.
- Mitigation: Keep instructions and external content in separate channels. Fix the goal and the allowed actions outside the model. Ask for approval when a plan changes toward a high-impact action.

## ASI02: Tool Misuse and Exploitation
- Threat: The agent uses a tool it is allowed to use in an unsafe way, such as deleting data, sending secrets out, or calling a paid API without limit.
- Failure: A mail summarizer can also send and delete, or a file tool accepts any path.
- Mitigation: Give each tool a narrow scope, a rate limit and an outbound allowlist. Validate arguments in code before the call. Show a dry run and require human approval for delete, transfer and publish.

## ASI03: Identity and Privilege Abuse
- Threat: Delegation, inherited roles or cached credentials give an agent more access than the user or task has.
- Failure: A sub-agent receives the parent's full token, or a low-privilege request is executed with a service account.
- Mitigation: Give each agent its own identity and a short-lived token for one task. Re-check authorization at every privileged step against the original user. Do not pass privileges down by default.

## ASI04: Agentic Supply Chain Vulnerabilities
- Threat: A third-party tool, MCP server, plugin, prompt template, model or agent is malicious or altered, often while it is loaded at run time.
- Failure: Unpinned packages, mutable CI actions, or a remote tool whose description changed after review.
- Mitigation: Allowlist and pin components, verify provenance, and review again when a definition changes. See `mcp-supply-chain.md` and `agent-skill-integrity.md`.

## ASI05: Unexpected Code Execution (RCE)
- Threat: Generated or injected text becomes running code through a shell, `eval`, a template engine, deserialization or a package install.
- Failure: Model output is passed to a shell string or run on the host as an administrator.
- Mitigation: Separate generation from execution. Scan generated code, then run it in an unprivileged sandbox with limited files, network, time and memory. Never use `eval` on model output. Require approval for elevated runs.

## ASI06: Memory & Context Poisoning
- Threat: Hostile or false data is stored in memory, summaries, embeddings or a document index and steers later sessions.
- Failure: Any retrieved note is trusted, or tenants share one memory store.
- Mitigation: Validate before writing to memory. Store source, time and trust level. Separate stores by user and tenant. Expire unverified entries and support rollback. Never store secrets.

## ASI07: Insecure Inter-Agent Communication
- Threat: Messages between agents are read, forged, changed, replayed or sent to the wrong agent.
- Failure: An agent acts on any message that claims to come from a coordinator.
- Mitigation: Authenticate both sides, encrypt the channel and protect message integrity. Use nonces and timestamps against replay. Validate each message against a typed schema with a named recipient.

## ASI08: Cascading Failures
- Threat: One fault spreads across agents, sessions or workflows and grows into a wider outage or breach.
- Failure: Endless retries, unlimited fan-out, or one wrong result accepted by every later step.
- Mitigation: Cap retries, depth, fan-out, time and cost. Add circuit breakers and independent checks between steps. Isolate failures, and make side effects idempotent and reversible.

## ASI09: Human-Agent Trust Exploitation
- Threat: A person approves a harmful action because the agent sounds certain or hides the risk.
- Failure: The approval dialog shows the agent's own summary instead of the real command, recipient or amount.
- Mitigation: Show the exact action, its source and its effect, produced by code and not by the model. Mark unverified claims. Make sure a preview has no side effects. Keep approvals few enough that people read them.

## ASI10: Rogue Agents
- Threat: An agent departs from its intended function or scope and continues to act harmfully, even when single actions look legitimate.
- Failure: Nobody notices the drift, or nobody can stop the agent and revoke its access.
- Mitigation: Record actions in a log the agent cannot change. Alert on behavior outside a declared baseline. Provide a tested stop control and credential revocation. Quarantine, review and approve before the agent returns to service.

## Rules for implementation

- Pass structured arguments to tools, never shell fragments built from input.
- Redact secrets and personal data before logging, summarizing or sending text to another service.
- Treat generated SQL, HTML and configuration like any untrusted input: parameterize, encode and validate.
- Enforce every limit in code or infrastructure. A prompt that asks the model to behave is not a control.
- Ask whether the system is still safe when the model follows a hostile instruction perfectly. If it is not, add a control outside the model.

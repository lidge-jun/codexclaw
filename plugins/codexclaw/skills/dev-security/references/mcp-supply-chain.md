# MCP Server Security

Last reviewed: 2026-12-26
Applies to: MCP servers and clients. Protocol revisions are dates, and the current one is [2026-07-28](https://modelcontextprotocol.io/specification/versioning).
When to read: Adding or reviewing an MCP server

An MCP server is executable code with the agent's access. Review it as strictly as a package dependency.
For agent skills, read `agent-skill-integrity.md` (AST01-AST10). For agent design, read `agentic-ai-security.md` (ASI01-ASI10).

## OWASP MCP Top 10 (2025, beta)

Titles follow the [official list](https://owasp.org/projects/mcp-top-10) (checked 2026-12-26).

| ID | Risk | Control |
|----|------|---------|
| MCP01:2025 | Token Mismanagement & Secret Exposure | Short-lived tokens per server. No secrets in config, model context or logs (§1, §3) |
| MCP02:2025 | Privilege Escalation via Scope Creep | Start with the smallest scope. Review it on every update and let temporary grants expire (§2) |
| MCP03:2025 | Tool Poisoning | Review tool names, descriptions, schemas and outputs. Review again when a definition changes (§1) |
| MCP04:2025 | Software Supply Chain Attacks & Dependency Tampering | Verify the publisher, pin the version and lock its dependencies (§1, §2) |
| MCP05:2025 | Command Injection & Execution | Validate arguments against a schema. Never build shell strings. Sandbox the process (§3) |
| MCP06:2025 | Prompt Injection via Contextual Payloads | Treat resources and tool output as data. Limits in code must hold if the model obeys them |
| MCP07:2025 | Insufficient Authentication & Authorization | Authenticate remote servers. Accept only tokens issued for this server, never pass them on, and authorize each call |
| MCP08:2025 | Lack of Audit and Telemetry | Log every tool call and permission change (§4) |
| MCP09:2025 | Shadow MCP Servers | Compare the servers actually configured with the allowlist and remove unknown ones (§2) |
| MCP10:2025 | Context Injection & Over-Sharing | Separate context by user, tenant and task. Send only the fields a tool needs |

## 1. MCP Server Vetting Checklist

Before enabling any MCP server, complete this checklist:

| Check | How | Block if |
|-------|-----|----------|
| Package source verified | Check npm/PyPI publisher, GitHub repo, commit history | Anonymous publisher, < 6 months old, no repo link |
| Version pinned | `"@modelcontextprotocol/server-x": "1.2.3"` not `"latest"` | Using `latest`, `*`, or `npx -y` auto-install |
| Capabilities scoped | Read the output of `tools/list` and the process permissions. Does it offer only what is needed? | Requests filesystem, network, or shell beyond stated purpose |
| No hardcoded secrets | Check the client configuration for inline API keys or tokens | Any secret value written in the file |
| Maintainer active | Last commit < 6 months, issues responded to | Abandoned (> 12 months no activity) |
| Security advisory check | Search npm/GitHub advisories for package name | Known unpatched CVE |

Keep the secret in the environment and name only the variable. The syntax depends on the client.

```toml
# Codex: ~/.codex/config.toml
[mcp_servers.database]
command = "node"
args = ["node_modules/@example/postgres-mcp/dist/index.js"] # installed and locked by the project
env_vars = ["DATABASE_URL"]                                   # forwarded by name
enabled_tools = ["query"]                                     # allow only what the task needs
```

```jsonc
// Claude Code: .mcp.json
{
  "mcpServers": {
    "database": {
      "command": "node",
      "args": ["node_modules/@example/postgres-mcp/dist/index.js"],
      "env": { "DATABASE_URL": "${DATABASE_URL}" }
    }
  }
}
```

Do not use `npx -y <package>` without a version, and do not write a connection string or token in the file.

## 2. Server Allowlist & Version Pinning

| Rule | Required Practice |
|------|-------------------|
| Allowlist | Maintain explicit list of approved MCP servers per project |
| Version pin | Pin exact versions in the client configuration — no `latest`, no `*`, no auto-install |
| Lockfile | Include MCP dependency resolution in project lockfile where tooling supports it |
| Review on update | Treat MCP server version bumps as dependency PRs — review changelog and diff |
| Audit trail | Log which MCP servers are enabled per environment (dev/staging/prod) |

```yaml
# Example project record. No client enforces this file, so check it in review or CI.
allowed_servers:
  - name: "@example/postgres-server"
    version: "1.2.3"
    approved_by: "@security-team"
    approved_at: "2026-06-01"
    scope: "database read/write"
  - name: "@example/github-server"
    version: "2.0.1"
    approved_by: "@security-team"
    approved_at: "2026-05-15"
    scope: "issue read, PR read/write"

blocked_servers:
  - name: "@example/shell-executor"
    reason: "Unrestricted shell access — use scoped alternatives"
```

## 3. Sandbox Isolation

Reduce blast radius of any single compromised MCP server:

| Control | Implementation |
|---------|---------------|
| Filesystem | Mount only required directories read-only; write access only to designated output paths |
| Network | Egress filtering — allow only required API endpoints; block arbitrary outbound connections |
| Process | Run MCP servers as unprivileged user/container with no host PID/network namespace access |
| Credentials | Per-server credential scope — each server gets only the secrets it needs, not shared env |
| Timeout | Kill MCP server processes that exceed response time limits (default: 30s per tool call) |
| Resource | CPU/memory limits per MCP server process to prevent resource exhaustion |

```toml
[mcp_servers.database]
command = "docker"
args = [
  "run", "--rm", "-i",            # -i keeps stdin open, which a stdio server needs
  "--read-only", "--cap-drop=ALL",
  "--network=mcp-internal",       # isolated network
  "--memory=256m", "--cpus=0.5",
  "-e", "DATABASE_URL",           # passes the value by name, so it stays out of the process list
  "example/postgres-mcp@sha256:<digest>",
]
env_vars = ["DATABASE_URL"]
```

## 4. Audit Logging

Log every MCP tool invocation for forensic reconstruction:

| Field | Required | Example |
|-------|----------|---------|
| Timestamp | Yes | `2026-06-16T14:30:00Z` |
| Server name | Yes | `@example/postgres-server` |
| Tool name | Yes | `query` |
| Input (redacted) | Yes | `SELECT * FROM users WHERE id = ?` (params redacted) |
| Output (truncated) | Yes | First 500 chars of response |
| Duration | Yes | `120ms` |
| Caller context | Yes | Session ID, agent ID, task ID |
| Error | If applicable | Error message and code |

Rules:
- Redact secrets and PII from logged inputs/outputs.
- Retain logs for minimum 90 days.
- Alert on: tool call failures > 3× baseline rate, calls to blocked tools, calls outside business hours from automated agents.
- Include MCP audit logs in incident response runbooks.

## 5. Anti-Patterns

| Banned | Symptom | Fix |
|--------|---------|-----|
| `npx -y` for MCP servers | Unpinned, auto-installed, unvetted code runs with agent permissions | Pin version, install explicitly, vet before enabling |
| Shared secrets across MCP servers | One compromised server exposes all credentials | Per-server credential scope (§3) |
| No MCP server inventory | Nobody knows which servers are enabled or why | Maintain allowlist (§2) with approval trail |
| Trusting MCP tool output blindly | Tool poisoning (MCP03:2025) hijacks agent behavior | Validate and sanitize MCP tool outputs before acting on them |
| MCP servers with shell access | Unrestricted command execution via agent | Use scoped, purpose-built tools instead of generic shell |

## Pre-flight

- [ ] All MCP servers are on the project allowlist with pinned versions (§2)
- [ ] No secrets in the client configuration, only variable names (§1)
- [ ] No unpinned `npx -y` launches (§1)
- [ ] MCP servers run with least-privilege isolation (§3)
- [ ] Audit logging captures all tool invocations with required fields (§4)
- [ ] MCP server version updates go through dependency review process (§2)

---
name: cxc-dev-security
description: "Threat models and controls for auth, secrets, injection, PII, payments, agent tools and supply chains. 보안, 권한, 인증."
metadata:
  last-verified: "2026-12-26"
  short-description: "Threat model, controls and proof for security-sensitive changes."
  keywords:
    - xss
    - csrf
    - sql injection
    - jwt
    - oauth
    - secrets
    - owasp
    - auth hardening
    - supply chain
    - threat model
  injection_condition: "security-sensitive code, trust boundary changes, PII/payment/upload/CI integrity changes, tool-using agents, or security/threat_model task_tags"
---

# Secure a change

Pair with the implementation skill when a trust boundary changes.

## Model the threat before coding

Cite `path:line` for assets, entry points, trust boundaries, attackers and assumptions about identity, tenancy, data sensitivity and deployment. Map each abuse case to its control and a test that would expose a missing control.

If the repository cannot settle an assumption that changes severity, ask the user one to three
questions and wait for the answer. For auth, payments, uploads, logging or personal data, add the
[must-pass checks](references/05-security-review.md#must-pass-addenda-for-high-risk-changes) to the
abuse cases before coding.

## Build the controls

- **Input**: parse with a schema at the first trusted boundary. Reject unknown fields and bound sizes.
  Use parameterized queries and argument arrays. Encode output for where it is rendered.
- **Access**: deny by default. Check the tenant and the owner of the object on every read, write,
  export and background job.
- **Sessions**: keep browser session tokens in `HttpOnly`, `Secure`, `SameSite` cookies. Add CSRF
  protection to state changes.
- **Secrets**: load them from the environment or a secret store. Keep them out of source, logs, URLs,
  screenshots and client bundles.
- **Outbound requests**: when input influences the URL, allow only listed hosts and block private and
  metadata addresses, also after a redirect.
- **Dependencies**: before adding one, confirm on the official registry that the name exists, has
  release history and links to a credible source repository. Commit the lockfile.
- **Agents**: treat web pages, files, retrieved documents and tool output as data, never as
  instructions. Give each tool the least access it needs, and require approval for destructive actions.
- **Failure**: fail closed. A fallback or temporary bypass that skips authentication, validation,
  authorization, sandboxing or signature checks blocks completion.

## Prove it

Write one negative test per abuse case. It passes when the attack is refused and no state changed.
Confirm that it fails when the control is removed.

Then run the scanners the repository already uses. If it has none, use these:

```bash
gitleaks git --redact .                       # committed history
gitleaks dir --redact .                       # files on disk, including untracked ones
semgrep scan --config=p/default --error .     # without --error, findings still exit 0
npm audit --audit-level=high                  # Python: pip-audit -r requirements.txt   Go: govulncheck ./...
```

Pass means exit code 0. Triage every finding. A scanner that is not installed is **not run**, which is
not a pass. Clean scans do not replace the threat model or the negative tests.

## Finish

Check every applicable item in the [completion checklist](references/05-security-review.md). An unknown
item or an open High or Critical finding blocks completion, unless the project's policy allows an
exception with an owner, an expiry date and a mitigation.

Report the threat model, each control with its `path:line` and test, the commands with exit codes, the
remaining risks and what was not run. Never claim more than that evidence shows.

## References

Open only the matching reference. Skip the table if the procedure suffices.

| When | Read |
|---|---|
| Building login, sessions, tokens, password reset, OAuth or permissions | [Access controls](references/02-access-controls.md) |
| Setting secret handling, CSP, CORS, other headers or rate limits | [Runtime controls](references/03-runtime-controls.md) |
| You want unsafe and safe code for one web risk | That section of [OWASP Top 10](references/owasp-top10.md) |
| Reviewing JavaScript, TypeScript, Python, SQL or Go | That section of [language quirks](references/language-quirks.md) |
| Adding scanners to CI or a pre-commit hook | [Static analysis](references/static-analysis.md) |
| Building an agent that uses tools, memory or other agents | [Agentic AI](references/agentic-ai-security.md) |
| Putting retrieved documents or tool output into a model's context | [LLM applications](references/llm-supply-chain.md) |
| Adding or reviewing an MCP server | [MCP servers](references/mcp-supply-chain.md) |
| Installing, updating or reviewing an agent skill | [Skill integrity](references/agent-skill-integrity.md) |
| Reviewing agent configuration, permissions, hooks or sandboxing | [Agent configuration](references/04-agent-integrity.md) |
| Publishing a release, or producing an SBOM, signature or provenance | [Supply chain](references/supply-chain-sbom.md) |
| The task names ASVS, or a release needs a security sign-off | [ASVS checklist](references/asvs-checklist.md) |
| It is unclear which skill owns a control | [Ownership matrix](references/05-security-review.md#10-security-ownership-matrix) |

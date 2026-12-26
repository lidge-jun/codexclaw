## 9. Pre-Flight Security Checklist

A security-sensitive change is complete only when every applicable item passes.

- [ ] Threat model names assets, attacker, trust boundary, and blast radius.
- [ ] All user input is validated at the first trusted boundary with unknown fields rejected.
- [ ] Authentication covers token TTL, cookie flags, reset flow, and revocation rules.
- [ ] Authorization is enforced per resource, not only per route.
- [ ] Queries, commands, templates, and serializers are protected from injection.
- [ ] Secrets are not committed, logged, embedded in screenshots, or exposed in client bundles.
- [ ] Security headers and CORS are explicit for the deployed environment.
- [ ] File upload, payment, logging, and PII changes pass the must-pass checks below.
- [ ] Rate limiting covers auth, public endpoints, and abuse-prone flows.
- [ ] Static analysis runs clean enough for the repository policy: Semgrep, CodeQL or equivalent, dependency audit, and secret scan.
- [ ] Error handling returns safe client messages and preserves structured server-side diagnostics.
- [ ] Applicable security requirements are mapped to the pinned ASVS version, requirement IDs, applicability decisions and evidence. The local checklist alone never certifies ASVS L1/L2 compliance.
- [ ] Agentic workflows resist goal hijack, tool misuse, privilege abuse, and unexpected code execution (`agentic-ai-security.md`).

### Must-Pass Addenda for High-Risk Changes

**Logging and PII**
- [ ] Raw email, phone number, access token, session cookie, recovery code, and payment data are redacted before logs and traces.
- [ ] Retention and deletion behavior are defined for the new data.

**File Uploads**
- [ ] Enforce file type, file size, storage path isolation, malware scanning policy, and download authorization.
- [ ] Validate server-side — the client-provided filename and MIME type are untrusted input.

**Payments**
- [ ] Idempotency, webhook signature verification, reconciliation, and failure-state handling are tested.
- [ ] Payment provider secrets stay out of logs, analytics, and client bundles.

If any item remains unknown, stop, investigate, and resolve the gap before proceeding.

## 10. Security Ownership Matrix

This matrix clarifies who defines, implements, and verifies each security control across the skill bundle:

| Control | Policy (this skill unless named) | Implementation Owner | Verification Owner |
|---------|-------------|---------------------|--------------------|
| Input validation schema | `02-access-controls.md` §1 | Domain skill (backend/frontend/data) | `dev-testing` |
| Auth flow (login, session, token) | `02-access-controls.md` §2 | `dev-backend` middleware | `dev-testing` |
| Authorization (RBAC/ABAC) | `02-access-controls.md` §3 | `dev-backend` service layer | `dev-testing` + `dev-code-reviewer` |
| Security headers (CSP, CORS, HSTS) | `03-runtime-controls.md` §5 | `dev-backend` middleware + `dev-design` compliance | `dev-testing` + static analysis |
| Rate limiting | `03-runtime-controls.md` §6 | `dev-backend` middleware | Load testing + monitoring |
| PII/data classification | `dev-security` + `dev-data` | `dev-data` pipeline + `dev-backend` API | `dev-testing` + audit logs |
| Secrets management | `03-runtime-controls.md` §4 | All skills (runtime env) | gitleaks + `dev-code-reviewer` |
| Dependency security | `04-agent-integrity.md` §7 | CI pipeline owner | `npm audit` / `pip-audit` in CI |
| Agentic AI safety | `agentic-ai-security.md` | Agent builder | Scenario testing (`dev-testing`) |

`dev-devops` owns credential delivery in CI, image scan gates, signing execution and release proof.

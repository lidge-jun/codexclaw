# Agent Skill Integrity

A skill is instructions plus code that run with the agent's access. Review it like a dependency.
Titles follow the [OWASP Agentic Skills Top 10](https://github.com/OWASP/www-project-agentic-skills-top-10)
(version 1.0, 2026 edition, checked 2026-12-26).

| ID | Risk | Control |
|---|---|---|
| AST01 | Malicious Skills | Read `SKILL.md` and every script before installation. Look for hidden commands, outbound URLs and instruction overrides |
| AST02 | Supply Chain Compromise | Verify the publisher. Install from a pinned commit and record a content hash |
| AST03 | Over-Privileged Skills | Compare the files, network access and commands it uses with its stated purpose. Deny the rest |
| AST04 | Insecure Metadata | Parse frontmatter with a safe parser and a strict schema. Reject path traversal in names. Check that the description matches the behavior |
| AST05 | Untrusted External Instructions | List every remote source the skill reads. Copy the content in or pin it. Do not follow instructions fetched at run time |
| AST06 | Weak Isolation | Run its scripts in a container or sandbox with limited files, network and credentials |
| AST07 | Update Drift | Pin by commit or hash. Review the diff before each update and turn off automatic updates |
| AST08 | Poor Scanning | Combine secret, code and dependency scans with a manual read. Pattern scans miss harmful plain-language instructions |
| AST09 | No Governance | Keep an inventory with owner, version, install date, last review and permissions. Log use and plan removal |
| AST10 | Cross-Platform Reuse | Permissions and metadata differ between agent hosts. Review and test again on each one |

## Before installation

- [ ] Read `SKILL.md`, the references it loads and all scripts.
- [ ] Verify the publisher and the source repository.
- [ ] List shell commands, outbound URLs, file paths and credentials it uses. Each must fit its purpose.
- [ ] Search for text that overrides other instructions, and for encoded or invisible characters.
- [ ] Pin a full commit SHA and record the content hash.

## Before an update

Compare the new version with the installed one. Check new commands, new URLs, changed instructions and
removed safety limits. Repeat the installation checks on the changed parts.

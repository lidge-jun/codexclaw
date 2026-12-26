# Security

## Supported version

Only the latest release gets fixes. `cxc --version` prints the version you run.

## Report a problem

Please do not open a public issue. Use GitHub's private form:
[Report a vulnerability](https://github.com/lidge-jun/codexclaw/security/advisories/new).

Include the version, your operating system, the steps to reproduce it and what an attacker gains.
Remove tokens and private paths from logs.

## In scope

- The `cxc` command-line tool and the files it writes.
- The local dashboard and the `cxc serve` API. Both are meant to be reachable only from your own machine.
- The Telegram and Discord bridge.

[docs/security-hardening.md](docs/security-hardening.md) describes the boundaries and the known gaps.
Skill text guides an agent and blocks nothing, so an agent that ignores a skill is an ordinary bug.

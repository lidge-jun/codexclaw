# Static Analysis and Security Tooling

Last reviewed: 2026-12-26

Security tooling belongs inside the development loop: write code, scan locally, fix findings, scan again, then let CI enforce the same baseline.

## Tool Matrix

| Tool | Primary Use | Best For |
| --- | --- | --- |
| Semgrep | Pattern-based SAST | Fast feedback and custom secure-coding rules |
| CodeQL | Semantic analysis | Data-flow issues and GitHub code scanning |
| `eslint-plugin-security` | JS and TS lint-time rules | Eval, regex, child process, object injection warnings |
| `npm audit` | Node dependency audit | Registry-known package vulnerabilities |
| `pip-audit` | Python dependency audit | Pinned dependency vulnerability checks |
| Bandit | Python code scanning | Deserialization, subprocess, weak crypto |
| gitleaks | Secret scanning | Keys, tokens, passwords in working tree and history |

## Semgrep

```bash
semgrep scan --config=p/default --error .
semgrep scan --config=p/owasp-top-ten --error .
semgrep scan --config=p/trailofbits --error .
```

Without `--error`, findings still exit 0 and a gate built on them never fails. `--config=auto` sends the
project URL to the Semgrep registry. Add `--metrics=off` to a named ruleset to stop usage reports.

Custom rule example:
```yaml
rules:
  - id: no-raw-query-unsafe
    message: Avoid unsafe raw SQL execution.
    languages: [javascript, typescript]
    severity: ERROR
    patterns:
      - pattern: $DB.$QUERY($SQL)
      - metavariable-regex:
          metavariable: $QUERY
          regex: '.*Unsafe$'
```

## CodeQL

Prefer GitHub's default setup. Use a workflow only when you need custom queries or build steps.

```yaml
name: codeql
on:
  pull_request:
  push:
    branches: [main]

jobs:
  analyze:
    runs-on: ubuntu-latest
    permissions:
      actions: read # private repositories only
      contents: read
      security-events: write
    strategy:
      matrix:
        include: # keep only the languages in the repository
          - { language: javascript-typescript, build-mode: none }
          - { language: python, build-mode: none }
          - { language: go, build-mode: autobuild }
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
      - uses: github/codeql-action/init@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7
        with:
          languages: ${{ matrix.language }}
          build-mode: ${{ matrix.build-mode }}
      - uses: github/codeql-action/analyze@536ab0cf61cdc964bbc218ac93b5274e7c297b2c # v4.39.7
```

## ESLint Security Plugin

```bash
npm install --save-dev eslint @eslint/js eslint-plugin-security
```

```js
// eslint.config.js in a CommonJS package. Use import and export default in an ES module package.
const js = require('@eslint/js');
const pluginSecurity = require('eslint-plugin-security');

module.exports = [
  js.configs.recommended,
  pluginSecurity.configs.recommended, // reports warnings
  { rules: { 'security/detect-eval-with-expression': 'error' } },
];
```

ESLint 10 no longer reads `.eslintrc` files.

## Dependency Audits

```bash
npm audit --audit-level=high
pip-audit -r requirements.txt   # or: pip-audit .   for pyproject.toml
govulncheck ./...
```

`pip-audit` without an argument audits the active Python environment, which may not be the project's.

Rules:
- Fail CI on high or critical findings unless an exception is documented.
- Prefer upgrades, pins, or package replacement over suppressing the alert.
- Re-run audits after dependency changes, not only before release.

## Bandit

```bash
bandit -q -r .
bandit -q -r app tests scripts
```

## Gitleaks

```bash
gitleaks git --redact .                         # committed history
gitleaks dir --redact .                         # files on disk
gitleaks git --pre-commit --staged --redact .   # staged changes, for hooks
```

These commands need v8.19 or newer. Older versions use `detect` and `protect`.

## Pre-commit Hook

Use a repo-local hook when pre-commit is not standardized. Leave slow scans to CI.

```bash
#!/usr/bin/env bash
set -euo pipefail

gitleaks git --pre-commit --staged --redact .
semgrep scan --config=p/default --error .
```

## GitHub Actions Security Pipeline

```yaml
name: security
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  scan:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0 # gitleaks needs the history
          persist-credentials: false
      - run: docker run --rm -v "$PWD:/repo" ghcr.io/gitleaks/gitleaks:v8.30.1 git --redact /repo
      - run: pipx run semgrep==1.190.0 scan --config=p/default --error .
      - run: npm audit --audit-level=high
        if: hashFiles('package-lock.json') != ''
      - run: pipx run pip-audit==2.10.1 -r requirements.txt
        if: hashFiles('requirements.txt') != ''
      - run: pipx run bandit==1.9.4 -q -r .
        if: hashFiles('requirements.txt', 'pyproject.toml') != ''
```

The versions were current on 2026-12-26. Look up newer ones before copying. Pin actions by commit SHA.

## Recommended Gate by Stack

- JavaScript and TypeScript: ESLint security plugin, Semgrep, `npm audit`, gitleaks.
- Python: Bandit, Semgrep, `pip-audit`, gitleaks.
- Go: `govulncheck`, Semgrep, gitleaks.
- Polyglot repositories: CodeQL plus the language-native tools above.

Use this file with `dev-testing` for blocking CI gates and with `dev-code-reviewer` for review-start criteria.

# Contributing

Pull requests target the `dev` integration branch. `main` moves by maintainer promotion and carries releases.

## Setup

Use Node.js 24, the version CI runs.

```bash
npm ci
npm run build   # after a change in a component's src/, commit the dist/ files too
npm test
npm run gate
```

Sign off each commit with `git commit -s`.
[Build & Test](https://lidge-jun.github.io/codexclaw/development/build-test/) has the details, and
[AGENTS.md](AGENTS.md) lists the traps of this repository.

## Checks

CI on a pull request runs the checks a reviewer needs. The slow installation lanes run when a change lands on an integration line.

| Check | Pull request | Push to `dev` / `main` |
|---|---|---|
| `ci` (aggregate of `test (ubuntu-latest, false)`, `test (macos-latest, false)`, four Windows shards) | yes | yes |
| `artifact (…)` / `install (…)` packed-install lifecycle | yes | yes |
| `enforce-target` | yes | — |
| `wsl (drvfs /mnt/c)`, `wsl (native ext4 ~)` | no (also `workflow_dispatch`) | yes |

`ci` fails when any leg fails, is cancelled or is skipped. The ubuntu lane runs the whole suite in one process and is where the tests badge total is measured. A badge that lags behind new tests only gets a notice with the exact `inventory.mjs --write --tests <n>` command, and the release gate requires the exact number. The Windows legs run `scripts/test.mjs --shard i/2`.

`enforce-target` fails when a pull request does not target `dev`, and its message says how to change that. The check starts again after you change the target branch.

GitHub does not start these checks while a pull request has a merge conflict. The type label is set automatically only for branches of this repository, so a maintainer sets it on a pull request from a fork.

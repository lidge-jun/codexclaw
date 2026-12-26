---
name: cxc-dev-scaffolding
description: "Use for project/module setup and docs. Triggers: scaffold, structure audit, architecture docs, API docs, monorepo setup, 스캐폴딩, 새 프로젝트, 새 기능, 구조 점검, 모듈 추가."
metadata:
  last-verified: "2026-12-26"
  short-description: "Set up projects and modules that follow the repository's own layout and build cleanly."
---
# Scaffolding

Create or audit the structure of a project, module or docs folder. To decide where a boundary belongs, use `dev-architecture`.

## Procedure

1. **Read what exists.** Find the repository root, then its README, `AGENTS.md`, manifest, build config and the two modules closest to what you will add. Their layout, names and test placement win over every default here.
2. **Choose the shape.**
   - New module: copy the structure of the closest module.
   - New project: use the official generator. Check its `--help` first.

     | Project | Command |
     |---|---|
     | Vite | `npm create vite@latest <name> -- --template react-ts` |
     | Next.js | `npx create-next-app@latest <name>` |
     | Python | `uv init --package <name>` |
     | Rust | `cargo new <name>` |
     | Go | `go mod init <module-path>` in a new folder |

   - No convention and no generator: use one folder per feature, with its code, tests and one public entry file together. Put code in `shared/` only when two features use it.
3. **List the files** you will create or change, one line of purpose each, before writing. Ask before adding docs or planning folders, `AGENTS.md` or extra tooling that nobody requested.
4. **Create them.** Never overwrite a file you have not read. Commit the lockfile. Put placeholders in `.env.example` and keep `.env` ignored.
5. **Verify.** For a runnable project, use its own commands to install, build, lint and test, then start it and request one page or run one command. For a module, run the affected checks. For docs, check links and commands. `git status --short` must match your list.

**Done** means every command that applies exits 0, at least one real test ran, and a second run of your scaffold step neither duplicates nor damages files. Report any step you could not run.

## References

Read a file only when its row applies.

| When | Read |
|---|---|
| Greenfield layout, stack choice or naming | [Layout](references/scaffold-layout.md) |
| Architecture docs, README, or where durable docs live | [Project docs](references/source-of-truth-layout.md) |
| The repository keeps plans under `devlog/_plan` | [Plan folders](references/implementation-log.md) |
| API docs, OpenAPI checks, client generation | [API docs](references/api-docs.md) |
| Turborepo or Nx | [Monorepo](references/monorepo-tooling.md) |
| Structure audit, or a scaffold others will rerun | [Audit and contract](references/scaffold-verification.md) |
| A change alters documented structure | [Docs sync](../pabcd/references/phase-check.md#check-phase) (SOT-SYNC-01) |

---
name: cxc-repo-map
description: "Use for repo structure and symbol maps. Triggers: repo map, codebase overview, architecture map, 와꾸."
metadata:
  last-verified: "2026-12-30"
  short-description: "One-shot map of files and the symbols they define, for unfamiliar code."
---

# Repo map

Print the files in a folder with the functions, classes and types each one defines. Use it once when entering unfamiliar code, to choose what to read. Use `rg` to find exact text and `cxc-ast-grep` to find code by syntax.

## Procedure

1. Map the smallest folder that covers the question.

   ```bash
   cxc map src/ --verbose
   cxc map src/ --budget 8192 --chat-files src/app.ts --mentioned-idents createOrder
   ```

   Without `cxc` on PATH, run `node "<pluginRoot>/bin/cxc.mjs" map` with the same arguments.

2. Check the result. Exit 0 prints the map, and `--verbose` reports `map: N files, N defs, N refs`. Exit 2 means no file could be parsed. Exit 3 means the Python packages are missing, and the message gives the install command.
3. Open the files it points to. The map is a reading guide. A missing symbol may have been cut by the budget or be in an unsupported language, so confirm with `rg`.

## Order and limits

- By default all files rank equally and appear in path order. `--chat-files` puts definitions in those files first, and `--mentioned-idents` lifts matching names. References between files do not affect the order: that needs numpy and scipy, which the pinned requirements leave out. `--chat-files` prints a warning about it, which you can ignore.
- `--budget` is in tokens and defaults to 4096. When it cuts the map, files late in path order are missing. Map a smaller folder or raise the budget.
- Put paths before `--chat-files` and `--mentioned-idents`, which take every value that follows.
- `dist`, `build`, `target`, `out` and `coverage` are skipped unless you name them as the path.
- TypeScript, JavaScript, Python and Rust are tested. Other languages may give partial results.

## Setup

The first run downloads packages through `uv`. Without `uv`, set `CODEXCLAW_PYTHON` to an interpreter that has them, or set `CODEXCLAW_MAP_BOOTSTRAP=1` once to let `cxc map` create a virtual environment.

Keep the pins `tree-sitter==0.25.1` and `tree-sitter-language-pack==0.9.0`. The script calls `Language.query()`, which tree-sitter 0.26 removed.

Parsed symbols are cached in `.codexclaw/cache/repomap` under the current folder. Set `CODEXCLAW_REPOMAP_CACHE` to put the cache elsewhere. It is safe to delete.

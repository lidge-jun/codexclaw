---
name: cxc-ast-grep
description: "Use for AST search and codemods. Triggers: ast-grep, sg, function/call/class/import, empty catch, missing await, YAML rules."
metadata:
  last-verified: "2026-12-30"
  short-description: "Search and rewrite code by syntax with ast-grep, with a preview before every write."
---

# ast-grep

Search or rewrite code by its syntax: every call to a function, every empty `catch`, a codemod across many files. Use `rg` for text, comments, filenames and simple names. Use `cxc map` for an overview of a repository.

`<SKILL_DIR>` is the folder that holds this file.

```bash
H="<SKILL_DIR>/scripts/ast_grep_helper.py"
python3 "$H" doctor                                                       # finds the ast-grep binary
python3 "$H" search 'console.log($$$ARGS)' src/ --lang ts
python3 "$H" replace 'console.log($$$ARGS)' 'logger.info($$$ARGS)' src/ --lang ts           # preview
python3 "$H" replace 'console.log($$$ARGS)' 'logger.info($$$ARGS)' src/ --lang ts --apply   # writes
python3 "$H" scan src/ --rule rule.yml                                    # YAML rule
```

If `doctor` finds no binary, `python3 "$H" install` puts a pinned copy in `~/.codexclaw/runtime`. It needs npm and network access, and changes nothing if ast-grep is already there.

## Procedure

1. **Write the pattern as real code** in the target language, in single quotes so the shell leaves `$` alone. `$X` matches one node. `$$$ARGS` matches zero or more. Reusing `$X` requires the same text in both places. Always pass `--lang`.
2. **Search and read the matches.** Is the count plausible? Open two or three.
3. **If nothing matches, suspect the pattern first.** Test it on a line you know should match.
   - The pattern must parse as one node: `try { $$$B } catch ($E) {}` works, `catch ($E) {}` does not.
   - A variable must be a whole token: `use$HOOK()` never matches `useState()`.
   - Regex does not work in patterns. Use a YAML rule with `regex` or `kind`.
4. **Preview the rewrite.** Read every distinct shape in the output.
5. **Apply** only after reading the full match list, starting from a clean or committed tree. Then read `git diff`, run the formatter and the affected tests, and repeat the search. Any match left must be intentional.

The helper rejects patterns that look like regex and exits 2. Valid code such as `$X[0]` can trigger this, so add `--force` when the pattern is right. Exit 3 means no binary, and 4 means ast-grep failed.

Limit files with `--globs '!**/*.test.ts'`, and get JSON from `search` with `--json-out`. `langs` lists the 28 languages.

## References

- [Patterns](references/patterns.md): tested TypeScript, Python and YAML examples. Read it for a YAML rule or when a pattern fails.
- [Install](references/install.md): lookup order and manual install. Read it when `install` fails.

---
name: cxc-qa
description: "Use for manual web, TUI, CLI, API and desktop QA. Triggers: smoke test, visual QA, screenshot check, CJK clipping, 수동 QA, 실제로 되는지 확인, 동작 확인, 직접 돌려봐."
metadata:
  last-verified: "2026-12-30"
  short-description: "Drive the built surface, save evidence, try bad input and clean up."
---

# Manual QA

Prove that a built surface works by using it. A passing test suite does not replace this, and this does not replace the suite. For automated tests use `dev-testing`.

## Procedure

1. **List the scenarios.** For each promised behaviour, write the exact action and the result you expect to see. Add the cases below that apply.
2. **Drive the real surface** and save what it returned.

   | Surface | Drive it with | Save |
   |---|---|---|
   | HTTP API | `curl -isS --max-time 20 <url>` | Status, headers, body |
   | CLI | `cmd >out.txt 2>err.txt; echo "exit=$?" >exit.txt` | All three files |
   | TUI | `tmux new-session -d -s qa-1 -x 80 -y 24 '<cmd>'`, then `tmux send-keys` | `tmux capture-pane -pt qa-1` |
   | Web | An available [browser tool](../dev/references/browser-routing.md) (QA-TOOL-LADDER-01): perform the action, then capture | Screenshot at a stated size, console errors |
   | Desktop | Computer use, with the app's approval | Screenshots and an action log |

   For a static web check without a browser tool, use `npx playwright screenshot --viewport-size=390,844 --wait-for-selector='<selector>' <url> out.png`. It proves rendering only.
3. **Try to break it.** Use empty input, malformed input, the largest allowed size, and the same action twice or at once. For web and TUI, add a narrow width and long Korean, Japanese or Chinese text. Mark a case NA only when it cannot apply, and give the reason.
4. **Open every artifact** and compare it with the expected result. View screenshots as images. If the code changed after a capture, capture again.
5. **Record a verdict** for each scenario: PASS with at least one non-empty artifact from this round, FAIL, or NA. A scenario that could not run is a FAIL that names the blocker. There is no partial or inferred pass.
6. **Clean up** every server, port, tmux session, tab and temporary folder you started, and show proof: `lsof -i :<port>` prints nothing, `tmux ls` no longer lists the session. If you started nothing, say so.

Save evidence under `<evidence root>/<session>/qa/<scenario>/` with the exact commands in `invocation.txt`. The [evidence contract](references/evidence-contract.md) defines the root, `verdict.json` and the validator. Read it before you write the first verdict. Remove tokens, cookies and personal data from every artifact.

Report one line per scenario: action, expected, observed, verdict, artifact path. Then list what you did not test.

## References

Read a file only when its row applies.

| When | Read |
|---|---|
| Any visual verdict: web, TUI or desktop | [Visual checks](references/visual-qa.md) |
| HTTP scenarios beyond one request | [HTTP](references/http-api-qa.md) |
| Terminal scenarios beyond one command | [CLI and TUI](references/cli-tui-qa.md) |
| Work class C3 or higher (defined in `dev`) with a visual surface, or dispatched QA workers | [Independent passes](references/adversarial-oracles.md) |
| Closing a PABCD check phase | [PABCD binding](references/scope-and-binding.md) |
| macOS panels and menu bar popups | [Native desktop](../dev-devops/references/native-desktop-acceptance.md) |
| macOS approval prompts | [approvals](../dev-devops/references/macos-system-approvals.md) |

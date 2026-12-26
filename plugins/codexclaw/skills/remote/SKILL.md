---
name: cxc-remote
description: "Use for Telegram/Discord bridge setup. Skip for changing the bridge's code. Triggers: remote, messenger, pairing, tokens, webhooks, 텔레그램 연결, 디스코드 연결, 메신저 연결, 봇 연결, 원격, 페어링."
metadata:
  last-verified: "2026-07-07"
  short-description: "Connect codexclaw to Telegram or Discord and prove that it answers."
---

# Connect Telegram or Discord

Make codexclaw reachable from a messenger. Run every step yourself and check its result. The user does only two things: create the bot and pair the chat. Changing how the bridge works is `cxc-dev` work.

The API is at `http://127.0.0.1:7717`. Every POST needs both headers, or it returns 403:

```sh
-H 'content-type: application/json' -H 'x-codexclaw-local: 1'
```

## Procedure

1. **Start the bridge.** `curl -s http://127.0.0.1:7717/api/health` must return `"ok":true`. If it does not, run one of these from the project folder:

   ```sh
   cxc serve --port 7717 --cwd "$PWD"      # foreground
   cxc service install --port 7717         # macOS background service for the current folder
   cxc service status
   ```

   Linux uses a systemd user unit and Windows uses Task Scheduler. The platform guides below have the steps.
2. **Get the token.** Guide the user through creating the bot: [Telegram](references/telegram.md) or [Discord](references/discord.md). Never print, log or commit the token.
3. **Create the agent.** `GET /api/agents` lists existing ones.
   - New: `POST /api/agents` with `{"name":"...","kind":"telegram","token":"..."}`. The kind can also be `discord`. 200 returns `username` and `botId`. 400 names the problem, often a bad token.
   - Existing: `POST /api/agents/update` with `{"id":<n>,"token":"..."}`.
   - Then `POST /api/agents/enable` with `{"id":<n>,"enabled":true}`.
4. **Pair the chat.** Note `allowlistCount` from `GET /api/agents/handshake/status?id=<n>`.
   - Telegram: `POST /api/agents/pairing-link` with `{"id":<n>,"seconds":600}`. Give the user the returned `url` to tap. It works once and expires after at most 3600 seconds.
   - Discord, or if the link fails: `POST /api/agents/handshake/open` with `{"id":<n>,"seconds":120}` (at most 600). The user sends `!cxc start` in a Discord channel the bot can read, or `/start` in Telegram.
   - Read the status again until `allowlistCount` has grown. If the time runs out, make a new link or window.
5. **Test it.** `POST /api/agents/test-send` with `{"id":<n>}` must reach the chat. Then the user sends `/status` (Telegram) or `!cxc status` (Discord). Setup is complete when the bot answers and `GET /api/bindings` lists the chat.

If a step fails, read [Troubleshooting](references/troubleshooting.md). A user who prefers clicking can use the **Agents** page at `http://127.0.0.1:7717`. Do not use `/api/connect/*`: it is the old interface, and its check stores the token.

// The payload registers no Codex lifecycle hook, and commands an older session still
// calls stay harmless. Codex starts hook processes and hashes the plugin folder only for
// a registered handler, so zero registrations mean zero cost per command.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validateManifestTargets } from "../components/cxc-ops/src/manifest-targets.ts";

const pluginRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function filesUnder(dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true, recursive: true })
    .filter((entry) => entry.isFile() && !entry.parentPath.includes("node_modules"))
    .map((entry) => join(entry.parentPath, entry.name))
    .sort();
}

test("R1: the manifest declares hooks as an empty object", () => {
  const manifest = JSON.parse(readFileSync(join(pluginRoot, ".codex-plugin", "plugin.json"), "utf8"));
  assert.deepEqual(manifest.hooks, {});
});

test("R2: the payload holds no hook declaration Codex could fall back to", () => {
  assert.equal(existsSync(join(pluginRoot, "hooks")), false);
  assert.deepEqual(filesUnder(pluginRoot).filter((file) => file.endsWith("hooks.json")), []);
});

test("R3: no shipped code answers a lifecycle hook", () => {
  const components = join(pluginRoot, "components");
  const shipped = [
    ...readdirSync(components).flatMap((name) => filesUnder(join(components, name, "dist"))),
    ...filesUnder(join(pluginRoot, "scripts")),
  ];
  assert.ok(shipped.length > 100, "the scan must see the compiled components");
  const hits = shipped.filter((file) => /hookSpecificOutput|permissionDecision|hook-observation/.test(readFileSync(file, "utf8")));
  assert.deepEqual(hits.map((file) => relative(pluginRoot, file)), []);
});

test("R4: the shared validator accepts only an empty object without a hooks folder", () => {
  const root = mkdtempSync(join(tmpdir(), "cxc-no-hooks-"));
  try {
    mkdirSync(join(root, ".codex-plugin"));
    const problems = (manifest) => {
      writeFileSync(join(root, ".codex-plugin", "plugin.json"), JSON.stringify(manifest));
      return validateManifestTargets(root).filter((issue) => issue.kind === "hook").length;
    };
    assert.equal(problems({ hooks: {} }), 0);
    assert.equal(problems({ hooks: [] }), 1);
    assert.equal(problems({}), 1);
    assert.equal(problems({ hooks: ["./hooks/a.json"] }), 1);
    assert.equal(problems({ hooks: { Stop: [{ hooks: [{ type: "command", command: "true" }] }] } }), 1);
    mkdirSync(join(root, "hooks"));
    assert.equal(problems({ hooks: {} }), 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("R5: skills, agent files and component READMEs promise no removed command or guard", () => {
  const stale = /hooks retrust|config interview|memory allow-write|cxc bg (on|off|status|removal)\b|CXC_BGWAKE|spawn-attach hook|WORKTREE-GUARD-0|SHELL-SUBST-01/;
  const components = join(pluginRoot, "components");
  const readmes = readdirSync(components).map((name) => join(components, name, "README.md")).filter((file) => existsSync(file));
  assert.ok(readmes.includes(join(components, "bg-wake", "README.md")), "the scan must see the component READMEs");
  const files = [...["skills", "agents"].flatMap((dir) => filesUnder(join(pluginRoot, dir))), ...readmes];
  assert.ok(files.length > 100, "the scan must see the skills");
  assert.deepEqual(files.filter((file) => stale.test(readFileSync(file, "utf8"))).map((file) => relative(pluginRoot, file)), []);
});

// Every command the 31 hook files of 0.2.48 registered. Remove with the early exits, one
// release after the hooks.
const OLD_COMMANDS = {
  "pabcd-state/dist/cli.js": ["session-start", "session-start-permission-advisory", "worktree-guard", "user-prompt-submit",
    "stop", "pre-tool-use", "pre-tool-use-edit", "worktree-guard-pretool", "pre-tool-use-memory-write",
    "pre-tool-use-automation-ownership", "permission-request", "post-tool-use", "post-tool-use-render-observation",
    "post-compact", "subagent-stop", "subagent-stop-review"],
  "cxc-ops/dist/cli.js": ["session-start", "post-compact", "user-prompt-submit"],
  "recall/dist/cli.js": ["session-start", "post-compact", "user-prompt-submit"],
  "config-guard/dist/cli.js": ["session-start"],
  "provider-bridge/dist/cli.js": ["session-start"],
  "bg-wake/dist/cli.js": ["session-start", "stop", "user-prompt-submit"],
  "subagent-config/dist/fallback-dispatch-cli.js": ["session-start"],
  "subagent-config/dist/spawn-attach-hook.js": ["pre-tool-use"],
};

for (const [entry, events] of Object.entries(OLD_COMMANDS)) {
  test("R6: an old session's " + entry + " hook command does nothing", () => {
    const root = mkdtempSync(join(tmpdir(), "cxc-old-hook-"));
    try {
      const [home, project] = ["home", "project"].map((name) => join(root, name));
      mkdirSync(home);
      mkdirSync(join(project, ".codexclaw", "sessions"), { recursive: true });
      writeFileSync(join(project, ".codexclaw", "sessions", "s.json"), '{"phase":"B","sessionId":"s"}');
      const snapshot = () => filesUnder(root).map((file) => [file, readFileSync(file, "utf8")]);
      const before = snapshot();
      const env = { ...process.env, HOME: home, USERPROFILE: home, CODEX_HOME: join(home, "codex"),
        CODEX_SQLITE_HOME: join(home, "codex"), CODEXCLAW_HOME: join(home, "cxc") };
      for (const event of events) {
        const payload = JSON.stringify({ session_id: "s", cwd: project, turn_id: "t", tool_name: "Bash", prompt: "orchestrate P",
          tool_input: { command: "rm -rf /nowhere/.codex/memories" }, stop_hook_active: false });
        for (const input of [payload, "", "{ not json"]) {
          const run = spawnSync(process.execPath, [join(pluginRoot, "components", entry), "hook", event], { cwd: project, env, input, encoding: "utf8" });
          assert.deepEqual([run.status, run.stdout, run.stderr], [0, "", ""], event + " with " + JSON.stringify(input.slice(0, 12)));
        }
      }
      assert.deepEqual(snapshot(), before);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });
}

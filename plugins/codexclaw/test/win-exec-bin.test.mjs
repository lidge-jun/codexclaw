/**
 * Spawn resolution contract for root bin/codexclaw.mjs (PATHEXT, ComSpec .cmd/.bat,
 * metacharacter escaping). Drives platform and env as parameters so every case runs identically on all OSes.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = resolve(here, "..", "..", "..");
const binUrl = pathToFileURL(join(repoRoot, "bin", "codexclaw.mjs")).href + "?win-exec";
const { commandInvocation, envValue, resolveWindowsCommand } = await import(binUrl);

function fakePathDir(t, names) {
  const dir = mkdtempSync(join(tmpdir(), "cxc-winexec-"));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  mkdirSync(dir, { recursive: true });
  for (const name of names) writeFileSync(join(dir, name), "");
  return dir;
}

test("direct-spawn resolution covers POSIX, .exe, PATHEXT default, misses, and path separators", (t) => {
  const exeDir = fakePathDir(t, ["gh.exe"]);
  const emptyDir = fakePathDir(t, []);
  const cases = [
    ["POSIX passthrough", "npm", ["run", "dev"], "linux", {}, "npm"],
    [".exe resolves directly", "gh", ["auth", "status"], "win32", { PATH: exeDir, PATHEXT: ".COM;.EXE;.BAT;.CMD", ComSpec: "C:\\Windows\\system32\\cmd.exe" }, join(exeDir, "gh.exe")],
    ["PATHEXT defaults when unset", "gh", [], "win32", { PATH: exeDir }, join(exeDir, "gh.exe")],
    ["unresolvable returns input", "definitely-not-installed", ["--version"], "win32", { PATH: emptyDir, PATHEXT: ".EXE" }, "definitely-not-installed"],
    ["path separator skips PATH", "C:\\tools\\gh.exe", [], "win32", { PATH: "C:\\bin" }, "C:\\tools\\gh.exe"],
  ];
  for (const [label, cmd, args, platform, env, wantFile] of cases) {
    const inv = commandInvocation(cmd, args, platform, env);
    assert.equal(inv.file.toLowerCase(), wantFile.toLowerCase(), label);
    assert.deepEqual(inv.args, args, label);
    assert.equal(inv.options.windowsVerbatimArguments, undefined, label);
  }
  assert.equal(resolveWindowsCommand("./local.exe", { PATH: "C:\\bin" }), "./local.exe");
});

test(".cmd routes through ComSpec with /d /s /c, verbatim args, and metacharacter escaping", (t) => {
  const dir = fakePathDir(t, ["npm.cmd"]);
  const cases = [
    ["basic .cmd route", ["run", "dev"], { PATH: dir, PATHEXT: ".COM;.EXE;.BAT;.CMD", ComSpec: "C:\\Windows\\system32\\cmd.exe" }, "C:\\Windows\\system32\\cmd.exe", (line) => assert.match(line, /npm\.cmd/i)],
    [
      "spaces and & are caret-escaped",
      ["run", "C:\\Program Files\\a&b"],
      { PATH: dir, PATHEXT: ".CMD", ComSpec: "cmd.exe" },
      "cmd.exe",
      (line) => {
        assert.ok(line.includes("^&"), `ampersand not escaped in: ${line}`);
        assert.ok(line.includes("Program^ Files"), `space not escaped in: ${line}`);
        assert.ok(!/(^|[^^])&/.test(line), "bare & would terminate cmd line early");
      },
    ],
  ];
  for (const [label, args, env, wantComSpec, checkLine] of cases) {
    const inv = commandInvocation("npm", args, "win32", env);
    assert.equal(inv.file, wantComSpec, label);
    assert.deepEqual(inv.args.slice(0, 3), ["/d", "/s", "/c"], label);
    assert.equal(inv.options.windowsVerbatimArguments, true, label);
    checkLine(inv.args[3]);
  }
});

test("envValue looks up keys case-insensitively and reports absent keys", () => {
  const cases = [
    [{ Path: "C:\\bin" }, "PATH", "C:\\bin"],
    [{ PATH: "C:\\bin" }, "PATH", "C:\\bin"],
    [{ ComSpec: "cmd.exe" }, "COMSPEC", "cmd.exe"],
    [{ Path: "C:\\bin" }, "PATHEXT", undefined],
  ];
  for (const [env, key, want] of cases) assert.equal(envValue(env, key), want);
});

test("cxc gui exits with a named reason, never a bare 1, when npm cannot be launched", () => {
  const res = spawnSync(process.execPath, [join(repoRoot, "bin", "codexclaw.mjs"), "gui"], {
    encoding: "utf8",
    env: { ...process.env, PATH: "", Path: "", PATHEXT: "" },
    timeout: 30_000,
  });
  const out = `${res.stdout ?? ""}${res.stderr ?? ""}`;
  assert.equal(res.status, 1);
  if (out.includes("dependencies not installed")) {
    assert.match(out, /plugins/, "the hint must name the real directory, not a relative POSIX path");
  } else {
    assert.match(out, /npm was not found on PATH|npm could not be launched/);
  }
});

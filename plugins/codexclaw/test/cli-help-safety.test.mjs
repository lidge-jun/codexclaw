/**
 * cli-help-safety.test.mjs: asking for help changes nothing, and a mistyped flag never runs
 * the command without it.
 *
 * `cxc reset --help` performed a reset and deleted a session file. This file runs every verb
 * of both dispatchers against a temporary home, project, Codex home and external state root,
 * and compares all files before and after. A new verb must get a row here.
 */
import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, cpSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, readlinkSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ROOT_BIN = resolve(here, "..", "..", "..", "bin", "codexclaw.mjs");
const PAYLOAD_BIN = resolve(here, "..", "bin", "cxc.mjs");
const posix = process.platform !== "win32";
const S = ["--session", "cli"];

/**
 * verb, its arguments, and options. mutates: the same command without help must change a file,
 * which proves that the comparison can see it. tail: a command after a bare --. rootOnly: not
 * in the payload. unknown: false when another program parses the flags. prepare: a command
 * that puts the project in a state where the row can act.
 */
const CASES = [
  ["enable", [], { mutates: posix }],
  ["disable", []],
  ["uninstall", []],
  ["status", []],
  ["config list", []],
  ["config get", ["memories.dedicated_tools"]],
  ["config set", ["memories.dedicated_tools", "false"], { mutates: posix, prepare: posix ? ["enable"] : undefined }],
  ["config unset", ["memories.dedicated_tools"], { prepare: posix ? ["enable"] : undefined }],
  ["doctor", []],
  ["doctor", ["--json"]],
  ["reset", [], { mutates: true }],
  ["reset", ["--state"], { mutates: true }],
  ["reset", ["--generated"], { mutates: true }],
  ["reset", ["--goalplans"], { mutates: true }],
  ["reset", ["--all"], { mutates: true }],
  ["session current", []],
  ["session bind", []],
  ["session source", ["/tmp"]],
  ["orchestrate I", S, { mutates: true }],
  ["orchestrate P", S],
  ["orchestrate A", S],
  ["orchestrate B", S],
  ["orchestrate C", S],
  ["orchestrate D", S],
  ["orchestrate reset", S, { mutates: true, prepare: ["orchestrate", "P", ...S] }],
  ["orchestrate status", S],
  ["freeze", S, { mutates: true }],
  ["metric record", [...S, "--name", "score", "--value", "1"], { mutates: true }],
  ["metric ingest", S, { mutates: true, input: "METRIC score=2\n" }],
  ["metric kind", ["maximize", ...S], { mutates: true }],
  ["metric show", S],
  ["divergence mode", ["on", ...S], { mutates: true }],
  ["divergence candidate add", [...S, "--kind", "add-1", "--title", "t", "--rationale", "r", "--source", "https://example.com"], { mutates: true }],
  ["divergence candidate list", S],
  ["loop init", ["--objective", "another plan"], { mutates: true }],
  ["loop show", S],
  ["loop validate", S],
  ["loop steer", [...S, "--batch-json", "{}"]],
  ["loop add-criterion", [...S, "--criterion", "second"], { mutates: true }],
  ["loop add-work-phase", [...S, "--id", "wp9", "--title", "nine"], { mutates: true }],
  ["loop ready", S],
  ["loop add-task", [...S, "--work-phase", "wp1", "--id", "t1", "--title", "one"]],
  ["loop complete-task", [...S, "--work-phase", "wp1", "--id", "t1", "--outcome", "done"]],
  ["loop meet-criterion", [...S, "--id", "c-1", "--evidence", "seen"]],
  ["loop ask", [...S, "--id", "d-1", "--question", "which?"], { mutates: true }],
  ["loop decide", [...S, "--id", "d-1", "--answer", "this"]],
  ["loop link-criterion", [...S, "--work-phase", "wp1", "--criterion", "c-1"]],
  ["loop cycle-work-phase", [...S, "--work-phase", "wp1"]],
  ["loop pr-record", [...S, "--pr", "1"]],
  ["loop finish", S],
  ["loop status", S],
  ["goalplan init", ["--objective", "another plan"], { mutates: true }],
  ["plan init", ["demo", "--phases", "2"], { mutates: true }],
  ["state path", []],
  ["state sync", [], { mutates: true, external: true }],
  ["state migrate", ["--apply"], { mutates: true, external: true }],
  ["devlog path", []],
  ["scan record", [...S, "--contradictions", "0"], { mutates: true }],
  ["receipt test", S, { tail: ["--", process.execPath, "-e", "0"] }],
  ["release init", ["--version", "9.9.9"], { mutates: true }],
  ["release receipt", ["--version", "1.0.0", "--name", "gate", "--evidence", "e"], { mutates: true }],
  ["release platform", ["--version", "1.0.0", "--platform", "macos"], { mutates: true }],
  ["release tests", ["--version", "1.0.0", "--pass", "1", "--fail", "0"], { mutates: true }],
  ["release inventory", ["--version", "1.0.0", "--hash", "sha256:" + "a".repeat(64), "--skills", "1", "--hooks", "0", "--published-tests", "1"], { mutates: true }],
  ["release verify", ["--version", "1.0.0", "--allow-deferred"], { mutates: true }],
  ["release classify", ["--version", "1.0.0"]],
  ["chat search", ["needle", "--scan"]],
  ["chat index", ["--rebuild"], { mutates: true }],
  ["memory search", ["needle", "--no-chat"]],
  ["memory status", []],
  ["memory requeue", ["--apply"]],
  ["memory prune", ["--apply"]],
  ["skill search", ["needle"]],
  ["skill show", ["needle"]],
  ["subagents list", []],
  ["subagents get", ["explorer"]],
  ["subagents set", ["explorer", "--effort", "low"], { mutates: true }],
  ["subagents reset", ["explorer"]],
  ["subagents register", ["executor"], { mutates: true }],
  ["subagents trust-token", []],
  ["subagents dispatch", []],
  ["serve", ["--port", "0"]],
  ["service install", ["--port", "7717"], { mutates: posix }],
  ["service uninstall", []],
  ["service status", []],
  ["provider", []],
  ["bg run", ["--note", "n"], { tail: ["--", process.execPath, "-e", "0"], mutates: true }],
  ["bg list", []],
  ["bg get", ["missing"]],
  ["bg cancel", ["missing"]],
  ["bg drain", [...S, "--adopt"], { mutates: true }],
  ["gui", [], { rootOnly: true }],
  ["map", ["."], { unknown: false }],
  ["lint", ["--check"]],
  ["correct", ["--check"]],
  ["pr-wait", ["123"]],
];

let base;
let template;
let serial = 0;

function environment(root, external = false) {
  const env = {};
  for (const [key, value] of Object.entries(process.env)) {
    if (!/^(CODEX|CXC|XDG_|GIT_|GITHUB_|UV_)/i.test(key) && !/^path$/i.test(key)) env[key] = value;
  }
  return {
    ...env,
    HOME: join(root, "home"),
    USERPROFILE: join(root, "home"),
    CODEX_HOME: join(root, "home", ".codex"),
    // The stand-ins come first, so no run reaches launchctl, codex, npm or uv.
    PATH: posix ? [join(root, "bin"), "/usr/bin", "/bin"].join(delimiter) : (process.env.PATH ?? process.env.Path),
    CALLS: join(root, "calls.txt"),
    GITHUB_SHA: "a".repeat(40),
    CODEXCLAW_MAP_BOOTSTRAP: "1",
    CODEXCLAW_STATE_MODE: external ? "external" : "repo",
    CODEXCLAW_STATE_ROOT: join(root, "base"),
  };
}

function git(cwd, ...args) {
  const r = spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", "-c", "commit.gpgsign=false", ...args], { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
}

function setup(root, args, input = "") {
  const r = spawnSync(process.execPath, [PAYLOAD_BIN, ...args], { cwd: join(root, "work"), env: environment(root), encoding: "utf8", input });
  assert.equal(r.status, 0, args.join(" ") + ": " + r.stdout + r.stderr);
  return r.stdout;
}

before(async () => {
  base = realpathSync(mkdtempSync(join(tmpdir(), "cxc-help-")));
  template = join(base, "template");
  const work = join(template, "work");
  for (const dir of ["home/.codex", "work/devlog/_plan/260101_old", "base", "bin"]) mkdirSync(join(template, dir), { recursive: true });
  writeFileSync(join(template, "home/.codex/config.toml"), "[features]\n");
  writeFileSync(join(work, "devlog/_plan/260101_old/000_plan.md"), "# old\n");
  if (posix) {
    for (const name of ["codex", "launchctl", "systemctl", "npm", "uv", "ocx", "gh", "python3"]) {
      const script = '#!/bin/sh\nfor a in "$@"; do [ "$a" = --help ] || [ "$a" = -h ] && { echo "usage: ' + name + '"; exit 0; }; done\necho "' + name + ' $*" >> "$CALLS"\n' + (name === "uv" ? "exit 1\n" : "");
      writeFileSync(join(template, "bin", name), script);
      chmodSync(join(template, "bin", name), 0o755);
    }
  }
  for (const dir of [work, join(template, "base")]) {
    git(dir, "init", "-q");
    git(dir, "config", "user.name", "t");
    git(dir, "config", "user.email", "t@example.com");
    git(dir, "config", "commit.gpgsign", "false");
    git(dir, "commit", "-q", "--allow-empty", "-m", "start");
  }
  git(work, "remote", "add", "origin", "https://github.com/acme/demo.git");
  writeFileSync(join(template, "base", "pending.md"), "not committed\n");
  setup(template, ["loop", "init", "--objective", "demo", "--criterion", "works", ...S]);
  setup(template, ["loop", "add-work-phase", ...S, "--id", "wp1", "--title", "one"]);
  setup(template, ["freeze", ...S]);
  setup(template, ["release", "init", "--version", "1.0.0"]);
  const id = setup(template, ["bg", "run", "--", process.execPath, "-e", "0"]).trim();
  for (let i = 0; i < 100 && / running/.test(setup(template, ["bg", "get", id])); i++) await new Promise((r) => setTimeout(r, 100));
  rmSync(join(template, "calls.txt"), { force: true });
});
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }));

function copy() {
  const root = join(base, "run-" + ++serial);
  cpSync(template, root, { recursive: true });
  // Background records name their directory, and a drain writes there.
  const inJson = (path) => JSON.stringify(path).slice(1, -1);
  for (const file of readdirSync(join(root, "work", ".codexclaw"), { recursive: true, withFileTypes: true })) {
    if (!file.isFile()) continue;
    const path = join(file.parentPath, file.name);
    const text = readFileSync(path, "utf8");
    if (text.includes(inJson(template))) writeFileSync(path, text.replaceAll(inJson(template), inJson(root)));
  }
  return root;
}

/** Every path below root with its type and content digest. */
function tree(root) {
  const out = {};
  const visit = (path) => {
    const stat = lstatSync(path);
    const name = relative(root, path);
    if (stat.isDirectory()) {
      out[name + "/"] = "directory";
      for (const child of readdirSync(path)) visit(join(path, child));
    } else if (stat.isSymbolicLink()) out[name] = "link " + readlinkSync(path);
    else out[name] = createHash("sha256").update(readFileSync(path)).digest("hex");
  };
  visit(root);
  return out;
}

function run(entry, args, root, options) {
  return new Promise((done) => {
    const child = spawn(process.execPath, [entry, ...args], { cwd: join(root, "work"), env: environment(root, options.external), stdio: ["pipe", "pipe", "pipe"], detached: posix });
    let out = "", err = "";
    // A verb that starts a server on --help never returns. Stop its whole group.
    const timer = setTimeout(() => { try { posix ? process.kill(-child.pid, "SIGKILL") : child.kill("SIGKILL"); } catch { /* gone */ } }, 20000);
    child.stdout.on("data", (d) => { out += d; });
    child.stderr.on("data", (d) => { err += d; });
    child.stdin.on("error", () => { /* the command did not read stdin */ });
    child.stdin.end(options.input ?? "");
    child.on("close", (code) => { clearTimeout(timer); done({ code, out, err }); });
  });
}

test("every verb of both dispatchers has a row", async () => {
  const { COMMAND_TABLE } = await import(pathToFileURL(PAYLOAD_BIN).href);
  const rootVerbs = [...readFileSync(ROOT_BIN, "utf8").matchAll(/^ {2}case "([a-z][a-z-]*)":/gm)].map((m) => m[1]);
  const covered = new Set(CASES.map(([verb]) => verb.split(" ")[0]));
  const missing = [...new Set([...Object.keys(COMMAND_TABLE), ...rootVerbs])].filter((v) => !covered.has(v) && v !== "help" && v !== "version");
  assert.deepEqual(missing, []);
});

for (const [label, entry] of [["codexclaw.mjs", ROOT_BIN], ["cxc.mjs", PAYLOAD_BIN]]) {
  test(label + ": help changes nothing and unknown flags are refused", { concurrency: 6 }, async (t) => {
    const rows = [];
    for (const [verb, rest, options = {}] of CASES) {
      if (options.rootOnly && entry === PAYLOAD_BIN) continue;
      rows.push(t.test([verb, ...rest].join(" ").slice(0, 60), async () => {
        const words = verb.split(" ");
        const tail = options.tail ?? [];
        const root = copy();
        if (options.prepare) setup(root, options.prepare);
        const start = tree(root);
        for (const args of [[...words, "--help", ...rest, ...tail], [...words, ...rest, "-h", ...tail], [words[0], "--help"]]) {
          const r = await run(entry, args, root, options);
          assert.deepEqual(tree(root), start, args.join(" ") + " changed files: " + r.out + r.err);
          assert.equal(r.code, 0, args.join(" ") + ": " + r.out + r.err);
          assert.match(r.out, /usage|cxc /i, args.join(" "));
        }
        if (options.unknown !== false) {
          for (const args of [[...words, ...rest, "--no-such-flag", ...tail], [...words, "--no-such-flag=1", ...rest, ...tail]]) {
            const r = await run(entry, args, root, options);
            assert.deepEqual(tree(root), start, args.join(" ") + " changed files: " + r.out + r.err);
            assert.notEqual(r.code, 0, args.join(" ") + " was accepted: " + r.out);
            assert.match(r.out + r.err, /--no-such-flag|usage/i, args.join(" "));
          }
        }
        if (options.mutates && entry === PAYLOAD_BIN) {
          const r = await run(entry, [...words, ...rest, ...tail], root, options);
          assert.notDeepEqual(tree(root), start, "the control run changed nothing: " + r.out + r.err);
        }
      }));
    }
    await Promise.all(rows);
  });
}

test("the payload answers help for the checkout-only command", async () => {
  const root = copy();
  const start = tree(root);
  const r = await run(PAYLOAD_BIN, ["gui", "--help"], root, {});
  assert.equal(r.code, 0);
  assert.match(r.out, /repo checkout only/);
  assert.deepEqual(tree(root), start);
});

test("the words after a bare -- belong to the command", async () => {
  const root = copy();
  const r = await run(PAYLOAD_BIN, ["bg", "run", "--", process.execPath, "-e", "0", "--", "--help", "--json"], root, {});
  assert.equal(r.code, 0, r.err);
  assert.doesNotMatch(r.out, /cxc bg run/);
  assert.doesNotMatch(r.out, /^\{/, "--json after -- is not a flag of bg run");
});

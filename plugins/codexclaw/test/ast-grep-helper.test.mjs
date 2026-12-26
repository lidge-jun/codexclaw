/**
 * ast-grep-helper.test.mjs: the install subcommand, language list and match positions of
 * skills/ast-grep/scripts/ast_grep_helper.py. Offline: a fake npm stands in for the network.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const skill = resolve(dirname(fileURLToPath(import.meta.url)), "..", "skills", "ast-grep");
const helper = join(skill, "scripts", "ast_grep_helper.py");
const python = spawnSync("python3", ["-c", "import sys; print(sys.executable)"], { encoding: "utf8" });
const interpreter = python.status === 0 ? python.stdout.trim() : null;
const skip = process.platform === "win32" ? "POSIX fixtures" : interpreter ? false : "python3 not available";

const FAKE_AST_GREP = "#!/bin/sh\necho 'ast-grep 9.9.9'\n";

/** Fake npm: record the arguments, then create the platform package like a real install. */
const fakeNpm = (log, binary) => `#!/bin/sh
printf '%s\n' "$@" > '${log}'
while [ "$1" != "--prefix" ]; do shift; done
prefix="$2"
for last in "$@"; do :; done
dir="$prefix/node_modules/${"$"}{last%@*}"
mkdir -p "$dir"
cat > "$dir/ast-grep" <<'BIN'
${binary}BIN
`;

function withHome(run) {
  const home = mkdtempSync(join(tmpdir(), "cxc-ast-grep-test-"));
  try {
    const bin = join(home, "bin");
    mkdirSync(bin);
    run({
      home,
      bin,
      script(name, body) {
        writeFileSync(join(bin, name), body);
        chmodSync(join(bin, name), 0o755);
      },
      // The Homebrew paths are absolute, so hide them: the host may have ast-grep there.
      // The fake binary has its own checksum unless a test keeps the recorded ones.
      helper(args, env = {}, binary = FAKE_AST_GREP) {
        const code = [
          "import sys",
          `sys.path.insert(0, ${JSON.stringify(dirname(helper))})`,
          "import ast_grep_helper as h",
          "h.homebrew_binary = lambda: None",
          "h.cached_binary = lambda: None",
          ...(binary === null ? [] : [`h.AST_GREP_SHA256 = dict.fromkeys(h.AST_GREP_SHA256, "${createHash("sha256").update(binary).digest("hex")}")`]),
          "sys.exit(h.main(sys.argv[1:]))",
        ].join("\n");
        return spawnSync(interpreter, ["-B", "-c", code, ...args], {
          encoding: "utf8",
          env: { HOME: home, PATH: `${bin}:/bin:/usr/bin`, ...env },
        });
      },
    });
  } finally {
    rmSync(home, { recursive: true, force: true });
  }
}

function runtimeFiles(home) {
  const root = join(home, ".codexclaw", "runtime", "ast-grep");
  return existsSync(root) ? readdirSync(root, { recursive: true }).map(String).filter((p) => /sg$/.test(p)) : [];
}

test("install fetches a pinned platform package, then resolves it and does nothing twice", { skip }, () => {
  withHome(({ home, bin, script, helper: run }) => {
    const log = join(home, "npm.log");
    script("npm", fakeNpm(log, FAKE_AST_GREP));

    const first = run(["install"]);
    assert.equal(first.status, 0, first.stderr);
    assert.equal(runtimeFiles(home).length, 1);
    const args = readFileSync(log, "utf8").trim().split("\n");
    assert.ok(args.includes("--ignore-scripts"), "package scripts must not run");
    assert.ok(!args.includes("-g") && !args.includes("--global"), "nothing may be installed globally");
    assert.match(args.at(-1), /^@ast-grep\/cli-[a-z0-9-]+@\d+\.\d+\.\d+$/);

    const doctor = run(["doctor"]);
    assert.equal(doctor.status, 0, doctor.stdout);
    assert.match(doctor.stdout, /ast-grep 9\.9\.9/);

    rmSync(log);
    rmSync(join(bin, "npm"));
    const second = run(["install"]);
    assert.equal(second.status, 0, second.stderr);
    assert.ok(!existsSync(log), "a second install must not call npm");
  });
});

test("install leaves nothing behind when the download fails or does not run", { skip }, () => {
  withHome(({ home, script, helper: run }) => {
    script("npm", "#!/bin/sh\necho 'network down' >&2\nexit 1\n");
    const failed = run(["install"]);
    assert.equal(failed.status, 3);
    assert.match(failed.stderr, /network down/);
    assert.match(failed.stderr, /npm install -g @ast-grep\/cli/);
    assert.deepEqual(runtimeFiles(home), []);

    script("npm", fakeNpm(join(home, "npm.log"), "#!/bin/sh\nexit 1\n"));
    const swapped = run(["install"], {}, null);
    assert.equal(swapped.status, 3);
    assert.match(swapped.stderr, /does not match the recorded checksum/);
    assert.deepEqual(runtimeFiles(home), []);

    const broken = run(["install"], {}, "#!/bin/sh\nexit 1\n");
    assert.equal(broken.status, 3);
    assert.deepEqual(runtimeFiles(home), []);
  });
});

test("without npm, install and search print commands and point at files that exist", { skip }, () => {
  withHome(({ helper: run }) => {
    // An empty PATH entry keeps a system npm out of the lookup.
    const env = { PATH: "/nonexistent" };
    const install = run(["install"], env);
    assert.equal(install.status, 3);
    assert.match(install.stderr, /npm not found/);

    const search = run(["search", "foo()", "--lang", "ts"], env);
    assert.equal(search.status, 3);
    const suggested = /Run: python3 (\S+) install/.exec(search.stderr);
    assert.ok(suggested, search.stderr);
    assert.ok(existsSync(suggested[1]), "the suggested script must exist");
  });
});

test("langs and --lang accept every documented language", { skip }, () => {
  withHome(({ helper: run }) => {
    const { stdout, status } = run(["langs"]);
    assert.equal(status, 0);
    assert.match(stdout, /languages \(28\)/);
    for (const lang of ["hcl", "markdown", "md", "zig"]) {
      assert.equal(run(["validate", "x", "--lang", lang]).status, 0, lang);
    }
  });
});

test("search reports positions counted from 1", { skip }, () => {
  withHome(({ script, helper: run }) => {
    const match = [{ file: "a.ts", text: "f()", range: { start: { line: 1, column: 0 } } }];
    script("ast-grep", `#!/bin/sh\necho '${JSON.stringify(match)}'\n`);
    const res = run(["search", "f()", "--lang", "ts"]);
    assert.equal(res.status, 0, res.stderr);
    assert.match(res.stdout, /a\.ts:2:1 /);
  });
});

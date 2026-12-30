import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { runReleaseCli, TRAIN_RECEIPTS } from "../src/release-cli.ts";
import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import {
  CANONICAL_RECEIPT_NAMES,
  RECEIPT_POLICY,
  validateCandidateManifest,
  isReleaseReady,
  MLB_1_0_RECEIPTS,
  CANDIDATE_SCHEMA_VERSION,
  type CandidateManifest,
} from "../src/release-gate.ts";

function makeManifest(overrides: Partial<CandidateManifest> = {}): CandidateManifest {
  return {
    schemaVersion: CANDIDATE_SCHEMA_VERSION,
    candidateSha: "abc123def456",
    version: "1.0.0",
    createdAt: "2026-08-15T00:00:00Z",
    // The full canonical set. wp7 made completeness a validation requirement, so a
    // fixture seeded from MLB receipts alone is no longer a valid manifest.
    receipts: CANONICAL_RECEIPT_NAMES.map((name) => ({
      name,
      source: RECEIPT_POLICY[name].requiredFrom ? "mlb" : "train",
      status: "present" as const,
      evidence: "receipt.json",
      capturedSha: "abc123def456",
      capturedAt: "2026-08-15T00:00:00Z",
      ...(RECEIPT_POLICY[name].requiredFrom ? { requiredFrom: RECEIPT_POLICY[name].requiredFrom } : {}),
    })),
    platforms: [
      { platform: "ubuntu", ciPassed: true, testedSha: "abc123def456" },
      { platform: "windows", ciPassed: true, testedSha: "abc123def456" },
    ],
    scorecard: {
      "codex-native-fit": { baseline: 80, target: 80 },
      "context-economy": { baseline: 75, target: 80 },
    },
    nonGoals: ["custom edit engine", "LSP/DAP runtime", "tmux scheduler"],
    inventoryHash: "sha256:" + "a".repeat(64),
    testSuite: { pass: 1639, fail: 0, measuredSha: "abc123def456" },
    publishedCounts: { tests: 1639, skills: 28, hooks: 21 },
    ...overrides,
  };
}

test("validateCandidateManifest: valid manifest returns no errors", () => {
  assert.deepEqual(validateCandidateManifest(makeManifest()), []);
});

test("validateCandidateManifest: null returns error", () => {
  assert.ok(validateCandidateManifest(null).length > 0);
});

test("validateCandidateManifest: missing candidateSha returns error", () => {
  assert.ok(validateCandidateManifest(makeManifest({ candidateSha: "" })).some(e => e.includes("candidateSha")));
});

test("validateCandidateManifest: wrong schemaVersion returns error", () => {
  assert.ok(validateCandidateManifest({ ...makeManifest(), schemaVersion: 99 }).some(e => e.includes("schemaVersion")));
});

test("isReleaseReady: all receipts present and 2 platforms -> ready", () => {
  const result = isReleaseReady(makeManifest());
  assert.equal(result.ready, true);
  assert.deepEqual(result.blockers, []);
});

test("isReleaseReady: deferred receipt includes reason", () => {
  const manifest = makeManifest();
  manifest.receipts[0].status = "deferred";
  manifest.receipts[0].deferredReason = "waiting for upstream";
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some(b => b.includes("deferred") && b.includes("upstream")));
});

test("isReleaseReady: no Ubuntu -> not ready", () => {
  const manifest = makeManifest({
    platforms: [
      { platform: "windows", ciPassed: true, testedSha: "abc123def456" },
      { platform: "macos", ciPassed: true, testedSha: "abc123def456" },
    ],
  });
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some(b => b.includes("Ubuntu")));
});

test("isReleaseReady: fewer than 2 platforms -> not ready", () => {
  const manifest = makeManifest({
    platforms: [{ platform: "ubuntu", ciPassed: true, testedSha: "abc123def456" }],
  });
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some(b => b.includes("fewer than 2")));
});

test("v2: a present receipt without capturedSha is invalid and blocks", () => {
  const manifest = makeManifest();
  delete manifest.receipts[0].capturedSha;
  assert.ok(
    validateCandidateManifest(manifest).some((e) => e.includes("requires capturedSha")),
  );
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some((b) => b.includes("carries no capturedSha")), result.blockers.join(" | "));
});

test("v2: a red suite blocks the release", () => {
  const manifest = makeManifest({ testSuite: { pass: 1600, fail: 3, measuredSha: "abc123def456" } });
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some((b) => b.includes("3 failure(s)")), result.blockers.join(" | "));
});

test("v2: a suite measured on another commit blocks", () => {
  const manifest = makeManifest({ testSuite: { pass: 1639, fail: 0, measuredSha: "other-sha" } });
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some((b) => b.includes("test suite measured on other-sha")), result.blockers.join(" | "));
});

test("v2: missing testSuite evidence blocks", () => {
  const manifest = makeManifest();
  delete manifest.testSuite;
  const result = isReleaseReady(manifest);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some((b) => b === "testSuite evidence missing"), result.blockers.join(" | "));
});

test("v2: a deferred receipt without a reason is invalid", () => {
  const manifest = makeManifest();
  manifest.receipts[0].status = "deferred";
  delete manifest.receipts[0].deferredReason;
  assert.ok(
    validateCandidateManifest(manifest).some((e) => e.includes("requires deferredReason")),
  );
});

test("v2: the published badge is compared against total tests, not passes", () => {
  // CI skips the repo-map live smoke, so `pass` is environment-dependent while the
  // badge counts TESTS. Comparing against pass made the gate refuse a correct
  // release on CI (run 31870411290: published 1659 vs pass 1658).
  const ciLike = makeManifest({
    testSuite: { pass: 1658, fail: 0, total: 1659, measuredSha: "abc123def456" },
    publishedCounts: { tests: 1659, skills: 28, hooks: 21 },
  });
  assert.equal(isReleaseReady(ciLike).ready, true, isReleaseReady(ciLike).blockers.join(" | "));

  const drifted = makeManifest({
    testSuite: { pass: 1658, fail: 0, total: 1700, measuredSha: "abc123def456" },
    publishedCounts: { tests: 1659, skills: 28, hooks: 21 },
  });
  const result = isReleaseReady(drifted);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some((b) => b.includes("reported 1700")), result.blockers.join(" | "));
});

import {
  compareCore,
  isPrerelease,
  isReceiptDue,
  parseVersion,
} from "../src/release-gate.ts";

/** A manifest whose receipts are the full canonical set: train present, MLB deferred. */
function scopedManifest(version: string): CandidateManifest {
  const receipts = CANONICAL_RECEIPT_NAMES.map((name) => {
    const requiredFrom = RECEIPT_POLICY[name].requiredFrom;
    return requiredFrom
      ? { name, source: "mlb", status: "deferred" as const, deferredReason: "not required for 0.2.x", requiredFrom }
      : {
          name,
          source: "train",
          status: "present" as const,
          evidence: "run://x",
          capturedSha: "abc123def456",
          capturedAt: "2026-08-15T00:00:00Z",
        };
  });
  return makeManifest({ version, receipts });
}

test("version parsing: core, prerelease, and build metadata", () => {
  assert.deepEqual(parseVersion("1.2.3"), { major: 1, minor: 2, patch: 3, prerelease: [] });
  assert.deepEqual(parseVersion("0.2.0-beta.1")?.prerelease, ["beta", "1"]);
  // build metadata never affects precedence and must be discarded
  assert.deepEqual(parseVersion("1.0.0+codex.20260815")?.prerelease, []);
  assert.equal(parseVersion("nonsense"), null);
  assert.equal(parseVersion(""), null);
});

test("prerelease detection ignores hyphens in build metadata", () => {
  // The workflow previously used `case $VERSION in *-*)`, which called this stable
  // version a prerelease.
  assert.equal(isPrerelease("1.0.0+build-with-hyphen"), false);
  assert.equal(isPrerelease("1.0.0-rc.1"), true);
  assert.equal(isPrerelease("0.2.0"), false);
});

test("core comparison is numeric, not lexical", () => {
  const c = (a: string, b: string) => compareCore(parseVersion(a)!, parseVersion(b)!);
  assert.ok(c("0.10.0", "0.9.0") > 0, "0.10.0 must sort above 0.9.0");
  assert.ok(c("0.2.0", "1.0.0") < 0);
  assert.equal(c("1.0.0+build", "1.0.0"), 0, "build metadata is ignored");
  // the load-bearing case: an rc of 1.0 is part of the 1.0 line
  assert.equal(c("1.0.0-rc.1", "1.0.0"), 0);
});

test("a 1.0-scoped receipt is not due before the 1.0 line", () => {
  const mlb = { name: "capability-lock", source: "#16", status: "deferred" as const, requiredFrom: "1.0.0" };
  assert.equal(isReceiptDue(mlb, "0.2.0"), false);
  assert.equal(isReceiptDue(mlb, "0.2.0-beta.1"), false);
  assert.equal(isReceiptDue(mlb, "0.10.0"), false);
});

test("a 1.0-scoped receipt IS due for the whole 1.0 line, prereleases included", () => {
  const mlb = { name: "capability-lock", source: "#16", status: "deferred" as const, requiredFrom: "1.0.0" };
  for (const v of ["1.0.0", "1.0.0-rc.1", "1.0.0-alpha", "1.0.0+build", "1.2.0", "2.0.0"]) {
    assert.equal(isReceiptDue(mlb, v), true, v + " must owe 1.0 evidence");
  }
});

test("train receipts are unscoped and always due", () => {
  const train = { name: "gate", source: "gate.mjs", status: "deferred" as const };
  assert.equal(isReceiptDue(train, "0.0.1"), true);
  assert.equal(isReceiptDue(train, "9.9.9"), true);
});

test("a malformed candidate version fails closed: everything is due", () => {
  const mlb = { name: "capability-lock", source: "#16", status: "deferred" as const, requiredFrom: "1.0.0" };
  assert.equal(isReceiptDue(mlb, "not-a-version"), true);
});

test("stable 0.2.0 verifies with 1.0-scoped receipts deferred, no flag needed", () => {
  const result = isReleaseReady(scopedManifest("0.2.0"));
  assert.equal(result.ready, true, result.blockers.join(" | "));
});

test("the same receipts block 1.0.0", () => {
  const result = isReleaseReady(scopedManifest("1.0.0"));
  assert.equal(result.ready, false);
  assert.equal(result.blockers.length, 8, result.blockers.join(" | "));
});

test("1.0.0-rc.1 blocks EVEN WITH allowDeferred", () => {
  // The whole point: classify() calls an rc a prerelease, and the workflow used to
  // hand prereleases --allow-deferred. If the flag could waive a due receipt, the
  // 1.0 line would ship without the evidence that defines it.
  const result = isReleaseReady(scopedManifest("1.0.0-rc.1"), { allowDeferred: true });
  assert.equal(result.ready, false);
  assert.equal(result.blockers.length, 8, result.blockers.join(" | "));
});

test("a due deferral blocks with and without allowDeferred", () => {
  const m = scopedManifest("0.2.0");
  const train = m.receipts.find((r) => r.name === "gate")!;
  train.status = "deferred";
  train.deferredReason = "skipping on purpose";
  delete train.capturedSha;
  delete train.capturedAt;
  for (const opts of [{}, { allowDeferred: true }]) {
    const result = isReleaseReady(m, opts);
    assert.equal(result.ready, false, JSON.stringify(opts));
    assert.ok(result.blockers.some((b) => b.startsWith("gate deferred")), result.blockers.join(" | "));
  }
});

test("an empty receipt array is rejected (previously verified ready:true)", () => {
  const m = makeManifest({ version: "1.0.0", receipts: [] });
  const errors = validateCandidateManifest(m);
  assert.ok(errors.length > 0, "receipts: [] must not validate");
  assert.ok(errors.some((e) => e.startsWith("missing required receipt:")), errors.join(" | "));
});

test("omitted, duplicated, and unknown receipts are rejected", () => {
  const base = scopedManifest("0.2.0");

  const omitted = makeManifest({ receipts: base.receipts.filter((r) => r.name !== "capability-lock") });
  assert.ok(validateCandidateManifest(omitted).some((e) => e.includes("missing required receipt: capability-lock")));

  const duplicated = makeManifest({ receipts: [...base.receipts, { ...base.receipts[0] }] });
  assert.ok(validateCandidateManifest(duplicated).some((e) => e.startsWith("duplicate receipt:")));

  const unknown = makeManifest({ receipts: [...base.receipts, { name: "invented", source: "x", status: "present" as const, capturedSha: "abc123def456", capturedAt: "t" }] });
  assert.ok(validateCandidateManifest(unknown).some((e) => e.includes("unknown receipt: invented")));
});

test("a forged requiredFrom is rejected against the canonical policy", () => {
  const m = scopedManifest("1.0.0");
  // A hand-written candidate tries to push its own evidence out of scope.
  m.receipts.find((r) => r.name === "capability-lock")!.requiredFrom = "9999.0.0";
  const errors = validateCandidateManifest(m);
  assert.ok(
    errors.some((e) => e.includes("capability-lock: requiredFrom must be 1.0.0, got 9999.0.0")),
    errors.join(" | "),
  );

  // ...and a train receipt cannot invent a scope for itself either.
  const m2 = scopedManifest("0.2.0");
  m2.receipts.find((r) => r.name === "gate")!.requiredFrom = "9999.0.0";
  assert.ok(validateCandidateManifest(m2).some((e) => e.includes("gate: requiredFrom must be unset")));
});

test("a missing receipt is never excused by scope", () => {
  const m = scopedManifest("0.2.0");
  const mlb = m.receipts.find((r) => r.name === "capability-lock")!;
  mlb.status = "missing";
  const result = isReleaseReady(m);
  assert.equal(result.ready, false);
  assert.ok(result.blockers.some((b) => b === "capability-lock is missing"), result.blockers.join(" | "));
});

test("an unparseable candidate version is a validation error", () => {
  const m = scopedManifest("0.2.0");
  m.version = "not-a-version";
  assert.ok(validateCandidateManifest(m).some((e) => e.startsWith("version is not valid semver")));
});

const SHA = "deadbeefcafe1234";
const HASH = "sha256:" + "a".repeat(64);

function scratch(t: TestContext): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-release-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  return cwd;
}

function candidatePath(cwd: string): string {
  return join(cwd, ".codexclaw", "release", "candidate-0.2.0-beta.1.json");
}

function read(cwd: string): CandidateManifest {
  return JSON.parse(readFileSync(candidatePath(cwd), "utf8")) as CandidateManifest;
}

function init(cwd: string): void {
  const r = runReleaseCli(["init", "--version", "0.2.0-beta.1", "--sha", SHA], cwd);
  assert.equal(r.code, 0, r.output);
}

/** Fill every train receipt plus tests/inventory/platforms on the candidate SHA. */
function complete(cwd: string): void {
  for (const r of TRAIN_RECEIPTS) {
    const res = runReleaseCli(
      ["receipt", "--name", r.name, "--evidence", "run://evidence/" + r.name, "--sha", SHA],
      cwd,
    );
    assert.equal(res.code, 0, res.output);
  }
  runReleaseCli(["tests", "--pass", "1639", "--fail", "0", "--sha", SHA], cwd);
  runReleaseCli(
    [
      "inventory",
      "--hash", HASH,
      "--skills", "28",
      "--hooks", "21",
      "--published-tests", "1639",
    ],
    cwd,
  );
  for (const [platform, run] of [["ubuntu", "111"], ["windows", "222"], ["macos", "333"]]) {
    runReleaseCli(["platform", "--platform", platform, "--sha", SHA, "--ci-run", run], cwd);
  }
}

test("init seeds both receipt sets: train receipts missing, MLB receipts deferred with reasons", (t) => {
  const cwd = scratch(t);
  init(cwd);
  const m = read(cwd);
  assert.equal(m.candidateSha, SHA);
  assert.equal(m.schemaVersion, 2);
  assert.equal(MLB_1_0_RECEIPTS.length, 8);
  assert.ok(MLB_1_0_RECEIPTS.every(r => r.status === "missing" && !/hook/.test(r.name)));
  assert.equal(m.receipts.length, TRAIN_RECEIPTS.length + MLB_1_0_RECEIPTS.length);
  for (const r of TRAIN_RECEIPTS) {
    assert.equal(m.receipts.find((x) => x.name === r.name)?.status, "missing");
  }
  for (const r of MLB_1_0_RECEIPTS) {
    const seeded = m.receipts.find((x) => x.name === r.name);
    assert.equal(seeded?.status, "deferred");
    assert.ok(seeded?.deferredReason, "a deferred receipt must carry a reason");
  }
});

test("a fresh candidate refuses; a completed 0.2.0 accepts with no flag at all", (t) => {
  const cwd = scratch(t);
  init(cwd);
  const fresh = runReleaseCli(["verify"], cwd);
  assert.equal(fresh.code, 1, "a fresh candidate must not verify");
  assert.match(fresh.output, /NOT READY/);

  complete(cwd);
  const stable = runReleaseCli(["verify"], cwd);
  assert.equal(stable.code, 0, stable.output);
  assert.match(stable.output, /READY/);

  // the flag is accepted and recorded, but changes nothing
  const withFlag = runReleaseCli(["verify", "--allow-deferred"], cwd);
  assert.equal(withFlag.code, 0, withFlag.output);
  assert.equal(read(cwd).allowedDeferred, true, "the request is recorded as provenance");
});

test("a 1.0.0 candidate is refused, and --allow-deferred does not rescue it", (t) => {
  const cwd = scratch(t);
  const r = runReleaseCli(["init", "--version", "1.0.0", "--sha", SHA], cwd);
  assert.equal(r.code, 0, r.output);
  for (const rc of TRAIN_RECEIPTS) {
    runReleaseCli(["receipt", "--version", "1.0.0", "--name", rc.name, "--evidence", "run://x", "--sha", SHA], cwd);
  }
  runReleaseCli(["tests", "--version", "1.0.0", "--pass", "1660", "--fail", "0", "--total", "1660", "--sha", SHA], cwd);
  runReleaseCli(["inventory", "--version", "1.0.0", "--hash", HASH, "--skills", "28", "--hooks", "21", "--published-tests", "1660"], cwd);
  for (const [p, run] of [["ubuntu", "1"], ["windows", "2"], ["macos", "3"]]) {
    runReleaseCli(["platform", "--version", "1.0.0", "--platform", p, "--sha", SHA, "--ci-run", run], cwd);
  }
  for (const args of [["verify", "--version", "1.0.0"], ["verify", "--version", "1.0.0", "--allow-deferred"]]) {
    const result = runReleaseCli(args, cwd);
    assert.equal(result.code, 1, args.join(" ") + " -> " + result.output);
    assert.match(result.output, /activation-baseline deferred/);
  }
});

test("classify shares one parser with the workflow", (t) => {
  const cwd = scratch(t);
  const cases: Array<[string, string]> = [
    ["0.2.0-beta.1", "prerelease"],
    ["0.2.0", "stable"],
    ["1.0.0", "stable"],
    // the substring test the workflow used called this a prerelease
    ["1.0.0+build-with-hyphen", "stable"],
    ["1.0.0-rc.1", "prerelease"],
  ];
  for (const [version, expected] of cases) {
    const r = runReleaseCli(["classify", "--version", version], cwd);
    assert.equal(r.code, 0, r.output);
    assert.equal(r.output, expected, version);
  }
  assert.equal(runReleaseCli(["classify", "--version", "nonsense"], cwd).code, 1);
});

for (const [command, reason] of [
  [["receipt", "--name", "build", "--status", "missing"], /build is missing/],
  [["platform", "--platform", "windows", "--sha", "0000000000"], /windows tested different SHA/],
  [["receipt", "--name", "gate", "--evidence", "run://old", "--sha", "9999999999"], /gate captured on 9999999999/],
  [["inventory", "--hash", HASH, "--skills", "28", "--hooks", "21", "--published-tests", "1213"],
    /published tests=1213 but the measured suite reported 1639/],
] as const) {
  test("release verification refuses " + command.join(" "), t => {
    const cwd = scratch(t);
    init(cwd);
    complete(cwd);
    const patch = runReleaseCli([...command], cwd);
    assert.equal(patch.code, 0, patch.output);
    const result = runReleaseCli(["verify", "--allow-deferred"], cwd);
    assert.equal(result.code, 1);
    assert.match(result.output, reason);
  });
}

test("an inventory hash differing from the checkout is refused", t => {
  const cwd = scratch(t);
  init(cwd);
  complete(cwd);
  const result = runReleaseCli(["verify", "--allow-deferred", "--actual-inventory-hash", "sha256:" + "b".repeat(64)], cwd);
  assert.equal(result.code, 1);
  assert.match(result.output, /inventory hash mismatch/);
});

test("candidate selection: zero, multiple, and conflicting selectors are explicit errors", (t) => {
  const cwd = scratch(t);
  const none = runReleaseCli(["verify"], cwd);
  assert.equal(none.code, 1);
  assert.match(none.output, /no candidate found/);

  init(cwd);
  const both = runReleaseCli(
    ["verify", "--version", "0.2.0-beta.1", "--candidate", candidatePath(cwd)],
    cwd,
  );
  assert.equal(both.code, 1);
  assert.match(both.output, /mutually exclusive/);

  runReleaseCli(["init", "--version", "0.3.0", "--sha", SHA], cwd);
  const ambiguous = runReleaseCli(["verify"], cwd);
  assert.equal(ambiguous.code, 1);
  assert.match(ambiguous.output, /multiple candidates/);

  const picked = runReleaseCli(["verify", "--version", "0.3.0"], cwd);
  assert.equal(picked.code, 1, "still not ready, but it resolved a single candidate");
  assert.match(picked.output, /NOT READY/);
});

test("receipt rejects an unknown name instead of inventing one", (t) => {
  const cwd = scratch(t);
  init(cwd);
  const r = runReleaseCli(["receipt", "--name", "not-a-receipt", "--evidence", "x", "--sha", SHA], cwd);
  assert.equal(r.code, 1);
  assert.match(r.output, /unknown receipt/);
});

test("verify --json reports blockers machine-readably", (t) => {
  const cwd = scratch(t);
  init(cwd);
  const r = runReleaseCli(["verify", "--json"], cwd);
  assert.equal(r.code, 1);
  const parsed = JSON.parse(r.output);
  assert.equal(parsed.ready, false);
  assert.equal(parsed.candidateSha, SHA);
  assert.ok(Array.isArray(parsed.blockers) && parsed.blockers.length > 0);
});

test("a corrupt candidate file is reported, not crashed on", (t) => {
  const cwd = scratch(t);
  init(cwd);
  writeFileSync(candidatePath(cwd), "{ not json");
  const r = runReleaseCli(["verify"], cwd);
  assert.equal(r.code, 1);
  assert.match(r.output, /not valid JSON/);
});

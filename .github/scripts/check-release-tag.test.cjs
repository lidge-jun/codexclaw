"use strict";

const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync, spawnSync } = require("node:child_process");
const { after, describe, it } = require("node:test");
const assert = require("node:assert/strict");

const SCRIPT = path.join(__dirname, "check-release-tag.cjs");
const root = fs.mkdtempSync(path.join(os.tmpdir(), "release-tag-"));
after(() => fs.rmSync(root, { recursive: true, force: true }));

const git = (cwd, ...args) => execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.test", "-c", "commit.gpgsign=false", "-c", "tag.gpgsign=false", ...args], { cwd, encoding: "utf8" }).trim();
const origin = path.join(root, "origin");
const clone = path.join(root, "clone");
fs.mkdirSync(origin);
git(origin, "init", "-q");
git(origin, "commit", "-q", "--allow-empty", "-m", "one");
const released = git(origin, "rev-parse", "HEAD");
git(origin, "commit", "-q", "--allow-empty", "-m", "two");
const other = git(origin, "rev-parse", "HEAD");
git(root, "clone", "-q", origin, clone);
// The clone never sees these tags, as when a tag appears or moves during the wait for CI.
git(origin, "tag", "v1.0.0", released);
git(origin, "tag", "-a", "v1.0.1", "-m", "annotated", released);
git(origin, "tag", "v1.0.2", other);
git(origin, "tag", "-a", "v1.0.3", "-m", "annotated", other);

const check = (event, tag, cwd = clone) => spawnSync(process.execPath, [SCRIPT, tag], { cwd, encoding: "utf8", env: { ...process.env, GITHUB_EVENT_NAME: event, GITHUB_SHA: released } });

describe("check-release-tag", () => {
  for (const [name, event, tag, ok] of [
    ["a tag push whose tag still points at the commit", "push", "v1.0.0", true],
    ["an annotated tag is compared by its commit", "push", "v1.0.1", true],
    ["a tag that moved during the run", "push", "v1.0.2", false],
    ["an annotated tag that moved during the run", "push", "v1.0.3", false],
    ["a tag deleted during the run", "push", "v9.0.0", false],
    ["a dispatch whose tag does not exist yet", "workflow_dispatch", "v9.0.0", true],
    ["a dispatch whose tag appeared on another commit", "workflow_dispatch", "v1.0.2", false],
    ["a dispatch whose tag appeared on the same commit", "workflow_dispatch", "v1.0.0", false],
  ]) {
    it(`${ok ? "accepts" : "refuses"} ${name}`, () => {
      const run = check(event, tag);
      assert.equal(run.status, ok ? 0 : 1, run.stdout + run.stderr);
      if (!ok) assert.match(run.stdout, /^::error::.*Nothing was published/m);
    });
  }

  it("refuses when the remote cannot be read", () => {
    const lost = path.join(root, "lost");
    fs.mkdirSync(lost);
    git(lost, "init", "-q");
    git(lost, "remote", "add", "origin", path.join(root, "nowhere"));
    const run = check("workflow_dispatch", "v9.0.0", lost);
    assert.equal(run.status, 1);
    assert.match(run.stdout, /::error::could not read/);
  });

  it("release.yml checks the tag in the publish step before it touches the release", () => {
    const release = fs.readFileSync(path.join(__dirname, "..", "workflows", "release.yml"), "utf8");
    const publish = release.slice(release.indexOf("- name: Publish the GitHub Release"), release.indexOf("- name: Verify the published release"));
    const at = publish.indexOf('node .github/scripts/check-release-tag.cjs "$tag"');
    assert.ok(at > 0, "the publish step runs the check");
    assert.ok(at < publish.indexOf("gh release"), "before any gh release command");
    assert.ok(publish.includes("set -euo pipefail"), "a refusal stops the step");
  });
});

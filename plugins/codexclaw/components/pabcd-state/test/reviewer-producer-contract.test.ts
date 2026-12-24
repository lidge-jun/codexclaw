import { test, type TestContext } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { validateAttest } from "../src/attest.ts";
import { inferRole } from "../../subagent-config/src/spawn-attach-hook.ts";
import { setRole, resolveSpawnConfig } from "../../subagent-config/src/store.ts";

function workspace(t: TestContext): string {
  const cwd = mkdtempSync(join(tmpdir(), "cxc-reviewer-contract-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  setRole(cwd, "explorer", { mode: "model", model: "explorer-only", effort: "low" });
  setRole(cwd, "reviewer", { mode: "model", model: "reviewer-only", effort: "high", promptOverride: "Audit the change." });
  return cwd;
}

function assertReviewerAdvice(cwd: string, emitted: string) {
  // Extract the producer's values, then execute the consumer instead of checking
  // whether particular prose survives an edit.
  const nativeType = /agent_type[: ]+[`"]?(reviewer)\b/.exec(emitted)?.[1];
  const legacyType = /agent_type[: ]+[`"]?(explorer)\b/.exec(emitted)?.[1];
  const roleHeader = /CXC-ROLE: (reviewer)\b/.exec(emitted)?.[0];
  assert.match(emitted, /omit agent_type/, "field-less hosts need an executable omission instruction");
  const packets: Array<[string | undefined, string]> = [[nativeType, "TASK: locate the owner"],
    [legacyType, `${roleHeader ?? ""}\nTASK: locate the owner`],
    [undefined, `${roleHeader ?? ""}\nTASK: locate the owner`]];
  for (const [agentType, packet] of packets) {
    const resolved = resolveSpawnConfig(cwd, inferRole(agentType, packet), { CODEXCLAW_HOME: join(cwd, "isolated-global") });
    assert.equal(resolved.model, "reviewer-only");
    assert.equal(resolved.effort, "high");
    assert.equal(resolved.promptOverride, "Audit the change.");
  }
  assert.equal(nativeType, "reviewer");
  assert.equal(legacyType, "explorer");
}

test("attestation recovery advice selects reviewer configuration on native and legacy hosts", t => {
  const cwd = workspace(t);
  const result = validateAttest("A", "B", { from: "A", to: "B", did: "Inspected the proposed patch." });
  assert.equal(result.ok, false);
  assertReviewerAdvice(cwd, result.reason ?? "");
});

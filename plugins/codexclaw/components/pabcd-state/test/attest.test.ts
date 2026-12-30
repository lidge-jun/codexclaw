import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAttest, coerceAttest, GATED_TRANSITIONS, hasFailVerdictTail } from "../src/attest.ts";
import { validateWorkPhaseBinding } from "../src/attest.ts";

test("all four forward edges are gated (L2 parity)", () => {
  assert.deepEqual([...GATED_TRANSITIONS].sort(), ["A>B", "B>C", "C>D", "P>A"]);
  // ungated transitions pass with no attestation
  assert.equal(validateAttest("IDLE", "P", null).ok, true);
  assert.equal(validateAttest("C", "B", null).ok, true); // backward rebuild
  assert.equal(validateAttest("C", "P", null).ok, true); // backward replan
  assert.equal(validateAttest("D", "IDLE", null).ok, true); // cycle close
});

test("P->A and B->C now require a non-empty, non-placeholder did (L2)", () => {
  assert.equal(validateAttest("P", "A", null).ok, false);
  assert.equal(validateAttest("P", "A", { from: "P", to: "A", did: "tbd" }).ok, false);
  assert.equal(validateAttest("P", "A", { from: "P", to: "A", did: "wrote the plan" }).ok, true);
  assert.equal(validateAttest("B", "C", null).ok, false);
  assert.equal(validateAttest("B", "C", { from: "B", to: "C", did: "built the feature" }).ok, true);
});

test("A->B requires a non-empty, non-placeholder did", () => {
  assert.equal(validateAttest("A", "B", null).ok, false);
  assert.equal(validateAttest("A", "B", { from: "A", to: "B", did: "" }).ok, false);
  assert.equal(validateAttest("A", "B", { from: "A", to: "B", did: "done" }).ok, false); // placeholder
});

test("WP3: A->B additionally requires auditOutput (reviewer verdict paste)", () => {
  // did alone no longer passes — the audit gate needs the reviewer verdict tail
  const noAudit = validateAttest("A", "B", { from: "A", to: "B", did: "audited the plan" });
  assert.equal(noAudit.ok, false);
  assert.equal(noAudit.reasons?.length, 2);
  assert.match(noAudit.reason ?? "", /auditOutput/);
  assert.match(noAudit.reason ?? "", /auditVerdict/);
  const noVerdict = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "reviewer: GO-WITH-FIXES; 2 blockers folded back",
  });
  assert.equal(noVerdict.ok, false);
  assert.match(noVerdict.reason ?? "", /auditVerdict/);
  assert.equal(
    validateAttest("A", "B", {
      from: "A",
      to: "B",
      did: "audited the plan",
      auditOutput: "reviewer: GO-WITH-FIXES; 2 blockers folded back",
      auditVerdict: "near-pass",
      auditResidual: "2 blockers folded back: (1) rollback gap -> plan amended, (2) phantom constant -> rebutted",
    }).ok,
    true,
  );
});

test("A->B auditVerdict=fail is rejected with re-audit guidance", () => {
  const r = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "VERDICT: FAIL",
    auditVerdict: "fail",
  });
  assert.equal(r.ok, false);
  assert.match(r.reason ?? "", /SAME reviewer/);
  assert.match(r.reason ?? "", /LOOP-REPAIR-01/);
});

test("A->B near-pass without auditResidual is rejected", () => {
  const r = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "VERDICT: GO-WITH-FIXES (blockers=1)",
    auditVerdict: "near-pass",
  });
  assert.equal(r.ok, false);
  assert.match(r.reason ?? "", /auditResidual/);
});

test("A->B pass with clean output advances", () => {
  const r = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "review complete\nVERDICT: PASS",
    auditVerdict: "pass",
  });
  assert.equal(r.ok, true);
});

test("A->B FAIL-tail contradiction is rejected", () => {
  const r = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "findings fixed\nVERDICT: FAIL",
    auditVerdict: "pass",
  });
  assert.equal(r.ok, false);
  assert.match(r.reason ?? "", /contradict/i);
});

test("A->B mid-text FAIL mention does not trip the tail", () => {
  const r = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "scanned for FAIL markers; none apply\nVERDICT: PASS",
    auditVerdict: "pass",
  });
  assert.equal(r.ok, true);
});

test("A->B earlier FAIL corrected by final PASS does not trip", () => {
  const r = validateAttest("A", "B", {
    from: "A",
    to: "B",
    did: "audited the plan",
    auditOutput: "VERDICT: FAIL\nround 2 after fixes:\nVERDICT: PASS",
    auditVerdict: "pass",
  });
  assert.equal(r.ok, true);
});

test("hasFailVerdictTail detects only the last verdict-shaped line in the final five lines", () => {
  assert.equal(hasFailVerdictTail("notes\nVERDICT: FAIL"), true);
  assert.equal(hasFailVerdictTail("scanned for FAIL markers; none apply\nVERDICT: PASS"), false);
  assert.equal(hasFailVerdictTail("notes\nverdict = fail"), true);
  assert.equal(hasFailVerdictTail("VERDICT: FAIL\n1\n2\n3\n4\n5"), false);
  assert.equal(hasFailVerdictTail("VERDICT: FAIL\nround 2 after fixes:\nVERDICT: PASS"), false);
});

test("A->B rejects mismatched from/to", () => {
  assert.equal(validateAttest("A", "B", { from: "C", to: "D", did: "x" }).ok, false);
});

test("C->D requires did + checkOutput + passing exitCode", () => {
  const base = { from: "C", to: "D", did: "ran npm test" } as const;
  assert.equal(validateAttest("C", "D", { ...base }).ok, false); // no checkOutput
  assert.equal(validateAttest("C", "D", { ...base, checkOutput: "77 pass", exitCode: 1 }).ok, false);
  assert.equal(validateAttest("C", "D", { ...base, checkOutput: "77 pass", exitCode: 0 }).ok, true);
  // Reversed on purpose (070): exitCode used to be optional, so "checkOutput: passed"
  // cleared this edge with nothing to say how the check ended. Omission is the defect.
  const noExit = validateAttest("C", "D", { ...base, checkOutput: "77 pass" });
  assert.equal(noExit.ok, false);
  assert.match(noExit.reason ?? "", /exitCode/);
});

test("coerceAttest validates shape", () => {
  assert.equal(coerceAttest(null), null);
  assert.equal(coerceAttest({ from: 1, to: "B", did: "x" }), null);
  const a = coerceAttest({ from: "A", to: "B", did: "  trimmed  ", exitCode: 0 });
  assert.equal(a?.did, "trimmed");
  assert.equal(a?.exitCode, 0);
});

test("260714 wp2: coerceAttest carries trimmed planUnit/planPaths (drops wrong types)", () => {
  const a = coerceAttest({
    from: "P",
    to: "A",
    did: "x",
    planUnit: "  devlog/_plan/260714_slug  ",
    planPaths: ["  devlog/_plan/260714_slug/010_x.md ", 42, ""],
  });
  assert.equal(a?.planUnit, "devlog/_plan/260714_slug");
  assert.deepEqual(a?.planPaths, ["devlog/_plan/260714_slug/010_x.md"]);
  const b = coerceAttest({ from: "P", to: "A", did: "x", planUnit: 7, planPaths: "not-an-array" });
  assert.equal(b?.planUnit, undefined);
  assert.equal(b?.planPaths, undefined);
});

test("coerceAttest trims and lower-cases research and drops wrong types", () => {
  const read = (research: unknown) => coerceAttest({ from: "P", to: "A", did: "x", research })?.research;
  assert.deepEqual(read({ size: " Standard ", record: " 001_research.md ", reason: 4, extra: true }), { size: "standard", record: "001_research.md" });
  assert.deepEqual(read({ size: 1, reason: " a pattern " }), { size: "", reason: "a pattern" });
  for (const wrong of ["skip", null, ["skip"], 7]) assert.equal(read(wrong), undefined);
});

test("260714 wp4: validateWorkPhaseBinding — null target ok; missing id fails; mismatch fails; match ok", () => {
  // no goalplan bound (or empty plan) → HITL unchanged
  assert.equal(validateWorkPhaseBinding(null, null).ok, true);
  assert.equal(validateWorkPhaseBinding({ from: "P", to: "A", did: "x" }, null).ok, true);
  // bound: bare attest / missing field names the requirement
  const missing = validateWorkPhaseBinding(null, "wp2");
  assert.equal(missing.ok, false);
  assert.match(missing.reason ?? "", /workPhaseId/);
  assert.match(missing.reason ?? "", /LOOP-UNIT-CHAIN-01/);
  // mismatch names both ids
  const mismatch = validateWorkPhaseBinding({ from: "B", to: "C", did: "x", workPhaseId: "wp9" }, "wp2");
  assert.equal(mismatch.ok, false);
  assert.match(mismatch.reason ?? "", /wp9/);
  assert.match(mismatch.reason ?? "", /wp2/);
  // match passes
  assert.equal(validateWorkPhaseBinding({ from: "B", to: "C", did: "x", workPhaseId: "wp2" }, "wp2").ok, true);
  // coercion carries the field
  assert.equal(coerceAttest({ from: "B", to: "C", did: "x", workPhaseId: " wp2 " })?.workPhaseId, "wp2");
});

test("WP3: coerceAttest carries trimmed audit fields (drops wrong types)", () => {
  const a = coerceAttest({
    from: "A",
    to: "B",
    did: "x",
    auditOutput: "  verdict tail  ",
    auditVerdict: " NEAR-PASS ",
    auditResidual: "  residuals folded  ",
    auditRounds: 2,
  });
  assert.equal(a?.auditOutput, "verdict tail");
  assert.equal(a?.auditVerdict, "near-pass");
  assert.equal(a?.auditResidual, "residuals folded");
  assert.equal(a?.auditRounds, 2);
  const b = coerceAttest({ from: "A", to: "B", did: "x", auditOutput: 42, auditRounds: "2" });
  assert.equal(b?.auditOutput, undefined);
  assert.equal(b?.auditRounds, undefined);
});

test("131: coerceAttest carries a typed override boolean (ignores non-boolean)", () => {
  const on = coerceAttest({ from: "I", to: "P", did: "accept", override: true });
  assert.equal(on?.override, true);
  const off = coerceAttest({ from: "I", to: "P", did: "x", override: "yes" });
  assert.equal(off?.override, undefined, "non-boolean override must be dropped");
  const none = coerceAttest({ from: "I", to: "P", did: "x" });
  assert.equal(none?.override, undefined);
});

test("attest rejects trivial research skip excuses and requires substantive audit evidence from C3 up", () => {
  for (const reason of ["x", "too busy", "skipped.", "no time", "too short"]) {
    const r = validateAttest("P", "A", { from: "P", to: "A", did: "wrote plan", research: { size: "skip", reason } });
    assert.equal(r.ok, false, `expected skip reason "${reason}" to fail`);
  }
  assert.equal(
    validateAttest("P", "A", { from: "P", to: "A", did: "wrote plan", research: { size: "skip", reason: "follows existing repo pattern in src/attest.ts" } }).ok,
    true,
  );

  for (const workClass of ["C3", "C4", "C5"]) {
    const bareAB = validateAttest("A", "B", { from: "A", to: "B", did: "audited", workClass, auditOutput: "VERDICT: PASS", auditVerdict: "pass" });
    assert.equal(bareAB.ok, false, `${workClass} A->B bare VERDICT: PASS must fail`);
    const richAB = validateAttest("A", "B", { from: "A", to: "B", did: "audited", workClass, auditOutput: "reviewer checked scope and callers; 0 blockers; VERDICT: PASS", auditVerdict: "pass" });
    assert.equal(richAB.ok, true, `${workClass} A->B rich auditOutput must pass`);

    const missingCD = validateAttest("C", "D", { from: "C", to: "D", did: "checked", workClass, checkOutput: "10 pass", exitCode: 0 });
    assert.equal(missingCD.ok, false, `${workClass} C->D without auditOutput must fail`);
    const bareCD = validateAttest("C", "D", { from: "C", to: "D", did: "checked", workClass, checkOutput: "10 pass", exitCode: 0, auditOutput: "VERDICT: PASS" });
    assert.equal(bareCD.ok, false, `${workClass} C->D bare VERDICT: PASS must fail`);
    const richCD = validateAttest("C", "D", { from: "C", to: "D", did: "checked", workClass, checkOutput: "10 pass", exitCode: 0, auditOutput: "C-Gate reviewer audited diff and negative paths: VERDICT: PASS" });
    assert.equal(richCD.ok, true, `${workClass} C->D rich auditOutput must pass`);
  }
  assert.equal(coerceAttest({ from: "A", to: "B", did: "x", workClass: " c4 " })?.workClass, "C4");
  assert.equal(coerceAttest({ from: "A", to: "B", did: "x", workClass: "   " })?.workClass, undefined);
  for (const invalid of ["C-3", "C9", "bogus"]) {
    const coerced = coerceAttest({ from: "P", to: "A", did: "wrote plan", workClass: invalid });
    assert.equal(coerced?.workClass, invalid.toUpperCase());
    const rejected = validateAttest("P", "A", coerced);
    assert.equal(rejected.ok, false, `invalid workClass "${invalid}" must fail closed`);
    assert.match(rejected.reason ?? "", /Invalid workClass/);
  }
  for (const [from, to] of [["P", "A"], ["B", "C"], ["C", "B"], ["A", "P"]] as const) {
    const lower = validateAttest(from, to, { from, to, did: "updated plan", workClass: " c2 " }, "C4");
    assert.equal(lower.ok, false, from + ">" + to);
    assert.match(lower.reason ?? "", /cannot downgrade workClass from C4 to C2/);
  }
  const inheritedAB = validateAttest("A", "B", { from: "A", to: "B", did: "audited", auditOutput: "VERDICT: PASS", auditVerdict: "pass" }, "C4");
  assert.equal(inheritedAB.ok, false, "inherited stateWorkClass C4 must reject bare VERDICT: PASS");
  assert.match(inheritedAB.reason ?? "", /for C4/);
  const inheritedCD = validateAttest("C", "D", { from: "C", to: "D", did: "checked", checkOutput: "10 pass", exitCode: 0 }, "C3");
  assert.equal(inheritedCD.ok, false, "inherited stateWorkClass C3 must require C-Gate auditOutput");
  assert.match(inheritedCD.reason ?? "", /for C3/);
});

test("#31: near-pass without residual batches the residual demand", () => {
  const r = validateAttest("A", "B", coerceAttest({
    from: "A", to: "B", did: "audited the plan", auditVerdict: "near-pass",
  }));
  assert.equal(r.ok, false);
  assert.match(r.reason ?? "", /auditOutput/);
  assert.match(r.reason ?? "", /auditResidual/);
  // the verdict IS valid, so its own missing-field reason must not appear
  assert.doesNotMatch(r.reason ?? "", /requires "auditVerdict"/);
});

test("#31: contradiction checks stay silent while fields are missing", () => {
  const missing = validateAttest("A", "B", coerceAttest({
    from: "A", to: "B", did: "audited the plan", auditVerdict: "fail",
  }));
  assert.equal(missing.ok, false);
  assert.doesNotMatch(missing.reason ?? "", /is blocked/);
  const complete = validateAttest("A", "B", coerceAttest({
    from: "A", to: "B", did: "audited the plan", auditVerdict: "fail", auditOutput: "VERDICT: PASS",
  }));
  assert.equal(complete.ok, false);
  assert.match(complete.reason ?? "", /is blocked/);
});
test("#31: C>D batches checkOutput + exitCode + testReceiptPath", () => {
  const bare = validateAttest("C", "D", coerceAttest({ from: "C", to: "D", did: "ran the suite" }));
  assert.equal(bare.ok, false);
  assert.equal(bare.reasons?.length, 3);
  assert.match(bare.reason ?? "", /checkOutput/);
  assert.match(bare.reason ?? "", /exitCode/);
  assert.match(bare.reason ?? "", /testReceiptPath/);
  // a COMPLETE attest whose check merely failed draws the exit reason alone
  const failing = validateAttest("C", "D", coerceAttest({
    from: "C", to: "D", did: "ran the suite", checkOutput: "3 failing", exitCode: 1,
  }));
  assert.equal(failing.ok, false);
  assert.equal(failing.reasons?.length, 1);
  assert.match(failing.reason ?? "", /exitCode 1/);
  assert.doesNotMatch(failing.reason ?? "", /testReceiptPath/);
});

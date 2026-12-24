/** The A>B refusal tells every host family how to dispatch a reviewer. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { validateAttest } from "../src/attest.ts";

test("attestation recovery advice names a reviewer dispatch for native, legacy and field-less hosts", () => {
  const result = validateAttest("A", "B", { from: "A", to: "B", did: "Inspected the proposed patch." });
  assert.equal(result.ok, false);
  const advice = result.reason ?? "";
  assert.match(advice, /agent_type[: ]+[`"]?reviewer\b/);
  assert.match(advice, /agent_type[: ]+[`"]?explorer\b/);
  assert.match(advice, /CXC-ROLE: reviewer\b/);
  assert.match(advice, /omit agent_type/, "field-less hosts need an executable omission instruction");
});

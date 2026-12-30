import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeSlug } from "./corr-001-good.ts";

test("strips trailing dots for Win32 path safety", () => {
  assert.equal(normalizeSlug("report..."), "report");
});

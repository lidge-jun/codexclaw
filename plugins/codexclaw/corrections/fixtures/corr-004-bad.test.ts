import { test } from "node:test";
import assert from "node:assert/strict";

declare const vi: { mock: (m: string) => void };
declare function sleep(ms: number): Promise<void>;

vi.mock("./internal-service.ts");

test.only("duplicate case 1", async () => {
  await sleep(50);
  assert.equal(1 + 1, 2);
});

test("duplicate case 2", async () => {
  await sleep(50);
  assert.equal(1 + 1, 2);
});

const path = "./view.css";
const css = await readFile(path, "utf8");
assert.ok(css.includes(".banner"));
assert.equal(Date.now(), 0);
expect(view).toHaveClass("banner");

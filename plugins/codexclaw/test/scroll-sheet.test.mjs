// scroll-sheet.test.mjs - the sheet of the whole scroll: how movement is named, the notes, the page it writes. No browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "dev-design", "scripts", "scroll-sheet.mjs");
const { lines, motion, sheet } = await import(pathToFileURL(script).href);
const at = (scroll, x, y, w = 0.4, more = {}) => ({ scroll, window: [1440, 900], inView: 1, element: 1, angle: 0, canvas: false, box: { x, y, w, h: 0.5 }, ...more });
const gone = (scroll) => ({ scroll, window: [1440, 900], inView: 0, box: null });

test("scroll-sheet: movement is named by what happens in the window", () => {
  const from = at(0, 0.7, 0.5);
  assert.equal(motion(from, at(450, 0.7, 0.5)), "held");
  assert.equal(motion(from, at(450, 0.7, 0.5, 0.5, { angle: 40 })), "held, turns", "the box of a turned thing is wider");
  assert.equal(motion(from, at(450, 0.7, 0)), "scrolls with the page");
  assert.equal(motion(from, at(450, 0.7, 0.3)), "partly held, partly scrolls");
  assert.equal(motion(from, at(450, 0.3, 0.5)), "travels");
  assert.equal(motion(from, at(450, 0.7, 0.5, 0.8)), "travels", "a change of size is one too");
  assert.equal(motion(from, at(450, 0.7, 0.5, 0.4, { element: 2 })), "another element", "a new picture in the same place is not the same subject");
  assert.equal(motion(from, gone(450)), "out of sight");
  assert.equal(motion(gone(0), at(450, 0.7, 0.5)), "comes in");
});

test("scroll-sheet: a slow turn shows, and so do several subjects at once", () => {
  const slow = lines(Array.from({ length: 6 }, (_, i) => at(i * 200, 0.7, 0.5, 0.4, { angle: i - 12 })));
  const ended = lines([at(0, 0.7, 0.5), at(200, 0.7, 0.5, 0.4, { angle: 30 }), at(400, 0.7, 0.5, 0.4, { angle: 30 })]);
  assert.match(ended[1], /held, turns/); assert.match(ended[2], /\| held \|/, "the turn is over");
  assert.match(slow[1], /\| held \|/); assert.match(slow[5], /held, turns/);
  assert.match(lines([at(0, 0.7, 0.5), at(200, 0.7, 0.5, 0.4, { inView: 3, canvas: true })])[1], /element 1, 3 in view, whole canvas$/);
  assert.match(lines([gone(0)])[0], /subject out of sight/);
});

test("scroll-sheet: the function for the page is complete in itself", () => {
  const out = spawnSync(process.execPath, [script, "--stop"], { encoding: "utf8" });
  assert.equal(out.status, 0);
  assert.equal(typeof new Function("return " + out.stdout)(), "function");
  assert.match(out.stdout, /^async function scrollStop\(/, "stop() is a function of the browser itself");
  assert.doesNotMatch(out.stdout, /iframe|motion\(|readFileSync/);
  assert.doesNotMatch(out.stdout, /setTimeout\(\w+,/, "the host's browser refuses a timer that is given a bare name");
});

test("scroll-sheet: writes one page from captures, and refuses what does not fit together", () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-scroll-")), run = (...a) => spawnSync(process.execPath, [script, ...a], { encoding: "utf8", timeout: 60000 }), out = join(dir, "sheet.html");
  try {
    mkdirSync(join(dir, "my shots")); const shots = [0, 1].map((i) => { const f = join(dir, "my shots", "p" + i + ".png"); writeFileSync(f, "x"); return f; });
    const notes = join(dir, "notes.json"); writeFileSync(notes, JSON.stringify([at(0, 0.7, 0.5)]));
    for (const wrong of [[], [out], [out, shots[0]], [out, shots[0], join(dir, "none.png")], [out, ...shots, "--column", "3"], [out, ...shots, "--columns", "0"], [out, ...shots, "--notes", notes], [out, ...shots, "--notes", shots[0]]]) assert.equal(run(...wrong).status, 3, wrong.join(" "));
    assert.ok(!existsSync(out), "nothing half written");
    writeFileSync(notes, JSON.stringify([at(0, 0.7, 0.5), at(450, 0.7, 0.5)]));
    const ok = run(out, ...shots, "--notes", notes);
    assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /2\. 450 px \| middle 70% 50%, size 40% x 50%, 0° \| held/);
    const html = readFileSync(out, "utf8");
    assert.equal(html.match(/<img /g).length, 2); assert.ok(html.includes('src="my%20shots/p1.png"'));
    assert.equal(run(out, ...shots).status, 0, "captures alone are enough");
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.ok(!sheet(['a"><b>.png', "c.png"], ["<i>"], 4).includes("<b>"));
});

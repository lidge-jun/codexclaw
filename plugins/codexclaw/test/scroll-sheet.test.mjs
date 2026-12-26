// scroll-sheet.test.mjs - the sheet of the whole scroll: how movement is named, the page it writes, the small server. No browser.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { request } from "node:http";

const script = join(dirname(fileURLToPath(import.meta.url)), "..", "skills", "dev-design", "scripts", "scroll-sheet.mjs");
const { motion, serve, sheet } = await import(pathToFileURL(script).href);
const at = (scroll, x, y, w = 0.4, more = {}) => ({ scroll, element: 0, angle: 0, box: { x, y, w, h: 0.5 }, ...more });

test("scroll-sheet: movement is named by what happens in the window", () => {
  assert.equal(motion(at(0, 0.7, 0.5), at(450, 0.7, 0.5), 900), "held");
  assert.equal(motion(at(0, 0.7, 0.5), at(450, 0.7, 0.5, 0.4, { angle: 40 }), 900), "held, turns");
  assert.equal(motion(at(0, 0.7, 0.5), at(450, 0.7, 0), 900), "scrolls with the page");
  assert.equal(motion(at(0, 0.7, 0.5), at(450, 0.3, 0.5), 900), "travels");
  assert.equal(motion(at(0, 0.7, 0.5), at(450, 0.7, 0.5, 0.8), 900), "travels", "a change of size is one too");
  assert.equal(motion(at(0, 0.7, 0.5), at(450, 0.7, 0.5, 0.4, { element: 1 }), 900), "another element", "a new picture in the same place is not the same subject");
  assert.equal(motion(at(0, 0.7, 0.5), { ...at(450, 0, 0), box: null }, 900), "out of sight");
  assert.equal(motion({ ...at(0, 0, 0), box: null }, at(450, 0.7, 0.5), 900), "comes in");
});

test("scroll-sheet: the page holds one frame per position, valid script, and an escaped name", () => {
  const html = sheet('a<b>".html', { at: 5, width: 390, height: 844, subject: ".x</script>" });
  assert.equal(html.match(/<iframe /g).length, 5);
  assert.ok(html.includes("width: 390px; height: 844px") && !html.includes("a<b>"));
  const code = html.match(/<script>([\s\S]*?)<\/script>/g);
  assert.equal(code.length, 1, "a selector cannot end the script");
  assert.doesNotThrow(() => new Function(code[0].replace(/<\/?script>/g, "")));
});

test("scroll-sheet: writes beside the page, refuses wrong options, and changes nothing else", () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-scroll-")), page = join(dir, "index.html"), run = (...a) => spawnSync(process.execPath, [script, ...a], { encoding: "utf8", timeout: 60000 });
  try {
    writeFileSync(page, "<h1>Kettle</h1>");
    for (const wrong of [[], [join(dir, "none.html")], [page, "--at", "1"], [page, "--at", "99"], [page, "--with", "390"], [page, "--width"]]) assert.equal(run(...wrong).status, 3, wrong.join(" "));
    const ok = run(page, "--width", "390", "--height", "844");
    assert.equal(ok.status, 0, ok.stderr);
    assert.ok(existsSync(join(dir, "index.sheet-390.html")));
    assert.equal(readFileSync(page, "utf8"), "<h1>Kettle</h1>");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("scroll-sheet: the server gives files of its folder only, on this machine", async () => {
  const dir = mkdtempSync(join(tmpdir(), "cxc-serve-")), inside = join(dir, "site");
  mkdirSync(inside); writeFileSync(join(inside, "index.html"), "page"); writeFileSync(join(dir, "secret.txt"), "secret");
  const server = await serve(inside, 0), { port, address } = server.address();
  const get = (path) => new Promise((ok, no) => request({ host: "127.0.0.1", port, path }, (r) => { let s = ""; r.on("data", (d) => (s += d)).on("end", () => ok([r.statusCode, s])); }).on("error", no).end());
  try {
    assert.equal(address, "127.0.0.1");
    assert.deepEqual(await get("/"), [200, "page"]);
    for (const path of ["/../secret.txt", "/%2e%2e/secret.txt", "/..%2fsecret.txt", "/none.html", "/%"]) { const [status, body] = await get(path); assert.equal(status, 404, path); assert.doesNotMatch(body, /secret/); }
  } finally { server.close(); rmSync(dir, { recursive: true, force: true }); }
});

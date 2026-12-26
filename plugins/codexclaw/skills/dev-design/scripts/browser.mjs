// browser.mjs - drives an installed Chrome, Edge or Chromium over the DevTools protocol.
// Zero dependencies. The protocol runs over a pipe, so no debugging port is opened and the browser
// exits when this process does. Exposes the small part of the Playwright page API that ui-lint uses.

import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, join } from "node:path";

const WIN = process.platform === "win32";
const PROFILE = "ui-lint-browser-";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Browser executables in the order they are tried. CHROME_PATH comes first when it is set. */
export function browserCandidates(env = process.env, platform = process.platform, home = homedir()) {
  const out = [env.CHROME_PATH];
  let cache;
  if (platform === "darwin") {
    for (const root of ["/Applications", join(home, "Applications")]) for (const n of ["Google Chrome", "Microsoft Edge", "Chromium"]) out.push(join(root, n + ".app", "Contents", "MacOS", n));
    cache = join(home, "Library", "Caches", "ms-playwright");
  } else if (platform === "win32") {
    for (const exe of [["Google", "Chrome", "Application", "chrome.exe"], ["Microsoft", "Edge", "Application", "msedge.exe"], ["Chromium", "Application", "chrome.exe"]])
      for (const root of [env.ProgramFiles, env["ProgramFiles(x86)"], env.LOCALAPPDATA]) if (root) out.push(join(root, ...exe));
    if (env.LOCALAPPDATA) cache = join(env.LOCALAPPDATA, "ms-playwright");
  } else {
    for (const n of ["google-chrome-stable", "google-chrome", "microsoft-edge-stable", "microsoft-edge", "chromium", "chromium-browser"])
      for (const dir of (env.PATH || "").split(delimiter)) if (dir) out.push(join(dir, n));
    cache = join(home, ".cache", "ms-playwright");
  }
  // Browsers that Playwright downloaded for another project.
  const inside = { darwin: ["Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing", "Chromium.app/Contents/MacOS/Chromium"], win32: ["chrome.exe"] }[platform] || ["chrome"];
  const list = (dir) => { try { return readdirSync(dir); } catch { return []; } };
  if (cache) for (const v of list(cache).filter((n) => /^chromium-\d+$/.test(n)).sort((a, b) => b.slice(9) - a.slice(9)))
    for (const sub of list(join(cache, v)).filter((n) => /^chrome-/.test(n))) for (const exe of inside) out.push(join(cache, v, sub, exe));
  return [...new Set(out.filter((p) => p && existsSync(p)))];
}

class Browser {
  constructor(exe) {
    this.profile = mkdtempSync(join(tmpdir(), PROFILE + process.pid + "-"));
    this.pending = new Map(); this.sessions = new Map(); this.id = 0; this.closed = false; this.stderr = "";
    this.cleanup = () => this.kill();
    this.onSignal = (sig) => { this.kill(); process.exit(sig === "SIGINT" ? 130 : 143); };
    process.on("exit", this.cleanup);
    for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(s, this.onSignal);
    this.proc = spawn(exe, ["--headless=new", "--remote-debugging-pipe", "--user-data-dir=" + this.profile, "--no-first-run", "--no-default-browser-check",
      "--disable-background-networking", "--disable-component-update", "--disable-default-apps", "--disable-extensions", "--disable-sync", "--disable-breakpad",
      "--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows", "--use-mock-keychain", "--password-store=basic",
      "--hide-scrollbars", "--mute-audio", "--force-color-profile=srgb", ...(process.env.CHROME_NO_SANDBOX === "1" ? ["--no-sandbox"] : []), "about:blank"],
    { stdio: ["ignore", "ignore", "pipe", "pipe", "pipe"], detached: !WIN, windowsHide: true });
    this.gone = new Promise((done) => {
      const end = (why) => { this.exited = true; for (const p of this.pending.values()) p.reject(new Error(why)); this.pending.clear(); done(); };
      this.proc.on("error", (e) => end(e.message));
      this.proc.on("exit", () => end("the browser exited" + (/sandbox/i.test(this.stderr) ? " because its sandbox is unavailable (set CHROME_NO_SANDBOX=1 if you trust the page)" : "")));
    });
    this.proc.stderr.on("data", (d) => { if (this.stderr.length < 20000) this.stderr += d; });
    this.proc.stdio[3].on("error", () => {}); this.proc.stdio[4].on("error", () => {});
    let chunks = [];
    this.proc.stdio[4].on("data", (d) => {
      for (let i; (i = d.indexOf(0)) >= 0; d = d.subarray(i + 1)) { this.receive(Buffer.concat([...chunks, d.subarray(0, i)]).toString()); chunks = []; }
      chunks.push(d);
    });
  }
  receive(raw) {
    const m = JSON.parse(raw);
    if (!m.id) return this.sessions.get(m.sessionId)?.(m.method, m.params);
    const p = this.pending.get(m.id); this.pending.delete(m.id);
    if (p) m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);
  }
  send(method, params = {}, sessionId, timeout = 30000) {
    if (this.exited || this.closed) return Promise.reject(new Error("the browser is closed"));
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      const timer = setTimeout(() => { this.pending.delete(id); reject(new Error(method + " timed out after " + timeout / 1000 + "s")); }, timeout);
      const end = (fn) => (v) => { clearTimeout(timer); fn(v); };
      this.pending.set(id, { resolve: end(resolve), reject: end(reject) });
      this.proc.stdio[3].write(JSON.stringify({ id, method, params, sessionId }) + "\0");
    });
  }
  async newContext(opts = {}) {
    const { browserContextId } = await this.send("Target.createBrowserContext", { disposeOnDetach: true });
    const close = () => this.send("Target.disposeBrowserContext", { browserContextId }, undefined, 5000).catch(() => {});
    return { close, newPage: async () => {
      const { targetId } = await this.send("Target.createTarget", { url: "about:blank", browserContextId });
      const { sessionId } = await this.send("Target.attachToTarget", { targetId, flatten: true });
      const page = new Page(this, sessionId, targetId, close);
      await page.setup(opts);
      return page;
    } };
  }
  async newPage(opts) { return (await this.newContext(opts)).newPage(); }
  /** Synchronous, so it also runs from exit and signal handlers. */
  kill() {
    if (this.closed) return;
    this.closed = true;
    process.off("exit", this.cleanup);
    for (const s of ["SIGINT", "SIGTERM", "SIGHUP"]) process.off(s, this.onSignal);
    if (this.proc?.pid) {
      if (WIN) spawnSync("taskkill", ["/pid", String(this.proc.pid), "/T", "/F"], { stdio: "ignore", windowsHide: true });
      else try { process.kill(-this.proc.pid, "SIGKILL"); } catch {}
    }
    try { rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 }); } catch {}
  }
  async close() {
    await Promise.race([this.send("Browser.close", {}, undefined, 3000).catch(() => {}).then(() => this.gone), sleep(3000)]);
    this.kill();
    if (existsSync(this.profile)) { await sleep(300); rmSync(this.profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); }
  }
}

class Page {
  constructor(browser, sessionId, frameId, close) {
    this.timeout = 30000; this.loads = 0; this.status = 0; this.at = { x: 0, y: 0 }; this.close = close;
    this.send = (method, params) => browser.send(method, params, sessionId, this.timeout);
    browser.sessions.set(sessionId, (method, p) => {
      if (method === "Page.lifecycleEvent" && p.name === "load" && p.frameId === frameId) this.loads++;
      else if (method === "Network.responseReceived" && p.type === "Document" && p.frameId === frameId) this.status = p.response.status;
      else if (method === "Page.javascriptDialogOpening") this.send("Page.handleJavaScriptDialog", { accept: true }).catch(() => {});
    });
    const mouse = (type, extra) => this.send("Input.dispatchMouseEvent", { type, ...this.at, ...extra });
    this.mouse = {
      move: (x, y) => { this.at = { x, y }; return mouse("mouseMoved"); },
      wheel: (deltaX, deltaY) => mouse("mouseWheel", { deltaX, deltaY }),
      click: async (x, y) => { await this.mouse.move(x, y); for (const t of ["mousePressed", "mouseReleased"]) await mouse(t, { button: "left", clickCount: 1 }); },
    };
  }
  async setup({ viewport, reducedMotion = "no-preference", javaScriptEnabled = true }) {
    await this.send("Page.enable"); await this.send("Network.enable");
    await this.send("Emulation.setFocusEmulationEnabled", { enabled: true });
    await this.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-color-scheme", value: "light" }, { name: "prefers-reduced-motion", value: reducedMotion }] });
    if (viewport) await this.send("Emulation.setDeviceMetricsOverride", { ...viewport, deviceScaleFactor: 1, mobile: false });
    if (!javaScriptEnabled) await this.send("Emulation.setScriptExecutionDisabled", { value: true });
    await this.send("Page.setLifecycleEventsEnabled", { enabled: true });
  }
  setDefaultTimeout(ms) { this.timeout = ms; }
  waitForTimeout(ms) { return sleep(ms); }
  async goto(url, { timeout = this.timeout } = {}) {
    const before = this.loads, end = Date.now() + timeout;
    const r = await this.send("Page.navigate", { url });
    if (r.errorText) throw new Error(r.errorText);
    while (this.loads === before) { if (Date.now() > end) throw new Error("page load timed out after " + timeout / 1000 + "s"); await sleep(20); }
    return { status: () => this.status };
  }
  async evaluate(fn, arg) {
    const expression = typeof fn === "function" ? "(" + fn + ")(" + (arg === undefined ? "" : JSON.stringify(arg)) + ")" : fn;
    const { result, exceptionDetails: e } = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    if (e) throw new Error(e.exception?.description || e.text);
    return result.value;
  }
  async hover(selector) {
    const at = await this.evaluate((sel) => {
      const el = document.querySelector(sel);
      el.scrollIntoView({ block: "center", behavior: "instant" });
      const r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      return el.contains(document.elementFromPoint(x, y)) ? { x, y } : null;
    }, selector);
    if (!at) throw new Error("the element is covered");
    await this.mouse.move(at.x, at.y);
  }
}

/** Profiles of runs that were killed before they could clean up. */
function sweep() {
  for (const n of readdirSync(tmpdir())) {
    const pid = n.startsWith(PROFILE) && +n.slice(PROFILE.length).split("-")[0];
    if (!pid) continue;
    try { process.kill(pid, 0); } catch (e) { if (e.code === "ESRCH") try { rmSync(join(tmpdir(), n), { recursive: true, force: true }); } catch {} }
  }
}

/** Start the first installed browser that answers. Returns {browser, name} or {error}. */
export async function launchInstalled(found = browserCandidates()) {
  // Without this folder macOS shows a "keychain not found" dialog for every start.
  if (process.platform === "darwin" && !existsSync(join(homedir(), "Library", "Keychains"))) return { error: "no browser started: this home folder has no login keychain" };
  let error = "no Chrome, Edge or Chromium found (install one, or set CHROME_PATH)";
  try { sweep(); } catch {}
  for (const exe of found) {
    const browser = new Browser(exe);
    try { return { browser, name: (await browser.send("Browser.getVersion", {}, undefined, 20000)).product }; }
    catch (e) { error = exe + ": " + e.message; browser.kill(); }
  }
  return { error };
}

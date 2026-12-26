#!/usr/bin/env node
// check.mjs — one command for the checks in this folder. Zero dependencies (Node 22+).
//
//   node check.mjs <page|dir|url>... [--facts brief.md] [--app] [--render] [--public] [--json]
//
// Runs ui-lint and copy-lint on the source. --app adds the color rules of working screens. --render also starts an installed Chrome, Edge or
// Chromium and checks every page in it. --public also runs seo-lint. Everything that was not checked is listed under NOT_RUN.
// Exit: 1 any FAIL, else 3 something could not run, else 2 any WARN, else 0.

import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { lintCopy } from "./copy-lint.mjs";
import { loadFacts } from "./figures.mjs";
import { lintFinish } from "./finish-lint.mjs";
import { lintRender, lintSources, readTargets, withoutRepeats } from "./ui-lint.mjs";

const RENDER_MAX = 20;
const stop = (why) => { process.stderr.write(why + "\n"); process.exit(3); };

const args = process.argv.slice(2), at = args.indexOf("--facts");
const factsFile = at < 0 ? null : args.splice(at, 2)[1] || stop("--facts needs a file");
const unknown = args.find((a) => a.startsWith("--") && !["--app", "--render", "--public", "--json"].includes(a));
const targets = args.filter((a) => !a.startsWith("--")), json = args.includes("--json"), isPublic = args.includes("--public"), app = args.includes("--app");
if (unknown || !targets.length) stop((unknown ? "unknown option " + unknown + "\n" : "") + "usage: check.mjs <page|dir|url>... [--facts brief.md] [--app] [--render] [--public] [--json]");

let facts = null, input;
try { if (factsFile) facts = loadFacts(factsFile); } catch (e) { stop("cannot read the fact list: " + e.message); }
try { input = await readTargets(targets); } catch (e) { stop(e.message); }
const pages = [...input.files.filter((f) => /\.html?$/i.test(f)).map((f) => ({ name: f, html: readFileSync(f, "utf8") })), ...input.urls.map((u) => ({ name: u.url, html: u.html }))];
const components = input.files.filter((f) => /\.(jsx|tsx|vue|svelte)$/i.test(f));
if (!pages.length && !input.files.length) stop("no page, stylesheet or component found");

const ran = [], notRun = [], skipped = [];
const findings = lintSources(input, { app });
ran.push(`ui-lint on ${input.files.length + input.urls.length} file(s)`);
const copy = pages.flatMap((p) => lintCopy(p.name, p.html, { facts }));
if (pages.length) ran.push(`copy-lint on ${pages.length} page(s)${facts ? `, figures compared with ${factsFile} (${facts.figures.length ? "listed is not the same as true" : "it holds no figures"})` : ""}`);

if (!app) for (const p of pages) {
  const r = lintFinish(p.name, p.html);
  copy.push(...r.findings); skipped.push(...r.notes.map((n) => n + (pages.length > 1 ? " (" + p.name + ")" : "")));
}
if (pages.length && !app) ran.push(`finish-lint on ${pages.length} page(s): typeface of a large headline, unused faces, thin pages`);

if (pages.length && args.includes("--render")) {
  const chosen = pages.slice(0, RENDER_MAX).map((p) => p.name);
  const r = await lintRender(chosen, { roots: targets.filter((t) => existsSync(t) && statSync(t).isDirectory()), app });
  findings.push(...withoutRepeats(findings, r.findings));
  // Copy that only exists after scripts ran
  for (const [name, tree] of r.trees) {
    const known = copy.filter((f) => f.file === name);
    copy.push(...lintCopy(name, "", { facts, tree }).filter((f) => !known.some((k) => k.id === f.id && (f.level !== "FAIL" || k.message === f.message))));
  }
  if (r.trees.size) ran.push(`render of ${r.trees.size} page(s) in ${r.name} at 390 and 1280 px, with reduced motion and with JavaScript off`);
  notRun.push(...(r.notRun ? ["render: " + r.notRun] : r.partial));
  if (pages.length > RENDER_MAX) notRun.push(`render of ${pages.length - RENDER_MAX} more page(s): the limit is ${RENDER_MAX} per run`);
} else if (pages.length) skipped.push("render: overflow, hidden text and contrast on hover. Look at the page in the host's browser, or add --render to start an installed one");
else notRun.push("render: no page given; pass the built page or its URL");
if (components.length) notRun.push(`copy in ${components.length} component file(s): only rendered pages show it`);
findings.push(...copy);

if (isPublic) {
  const seo = spawnSync(process.execPath, [fileURLToPath(new URL("seo-lint.mjs", import.meta.url)), ...targets, "--json"], { encoding: "utf8", timeout: 120000, maxBuffer: 1 << 26 });
  try {
    if (seo.status === 3) throw new Error(seo.stderr.trim() || "nothing to check");
    findings.push(...JSON.parse(seo.stdout).findings); ran.push("seo-lint");
  } catch (e) { notRun.push("seo-lint: " + (e instanceof SyntaxError ? "no readable result" : e.message)); }
} else skipped.push("seo-lint: add --public when search engines should index the page");
if (!app) skipped.push("color rules of working screens: add --app for an app, a dashboard or a tool");
if (!facts && copy.some((f) => /not checked against a fact list/.test(f.message))) skipped.push("proof figures and customer quotes: add --facts <file>");
skipped.push("no script checks visual quality, keyboard order, screen readers or real devices");

const count = (level) => findings.filter((f) => f.level === level).length;
const order = ["FAIL", "WARN", "INFO"];
findings.sort((a, b) => order.indexOf(a.level) - order.indexOf(b.level) || a.id.localeCompare(b.id) || a.file.localeCompare(b.file) || a.line - b.line);
let out;
if (json) out = JSON.stringify({ tool: "check", ran, notRun: [...notRun, ...skipped], findings }, null, 1) + "\n";
else {
  const lines = [`${count("FAIL")} FAIL, ${count("WARN")} WARN, ${count("INFO")} INFO`], shown = new Map();
  for (const f of findings.filter((f) => f.level !== "INFO")) {
    const key = f.level + f.id, n = (shown.get(key) || 0) + 1; shown.set(key, n);
    if (n <= 5) lines.push(`${f.level} ${f.id} ${f.file}${f.line ? ":" + f.line : ""} ${f.message}`);
    else if (n === 6) lines.push(`  ... ${findings.filter((x) => x.level + x.id === key).length - 5} more ${f.id} (--json lists all)`);
  }
  const info = [...new Set(findings.filter((f) => f.level === "INFO").map((f) => f.id))];
  if (info.length) lines.push("INFO " + info.join(", ") + " (--json shows them)");
  lines.push(...ran.map((r) => "RAN " + r), ...[...notRun, ...skipped].map((r) => "NOT_RUN " + r));
  out = lines.join("\n") + "\n";
}
process.exitCode = count("FAIL") ? 1 : notRun.length ? 3 : count("WARN") ? 2 : 0;
process.stdout.write(out);

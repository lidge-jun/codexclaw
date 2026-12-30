import { posix } from "node:path";
import { findMatching, lex } from "./lint-lexer.mjs";

const caller = /^gui\/vite\.config\.ts$|^(?:\.\.\/){2}(?:\.github\/scripts|bin)\/[^/]+\.mjs$/;
const extensions = [".ts", ".tsx", ".js", ".jsx", ".mjs", ".cjs", ".mts", ".cts"];

function production(path) {
  return (caller.test(path) || /^(?:components\/[^/]+\/src|gui\/src|bin|scripts|skills)\/.+\.[cm]?[jt]sx?$/i.test(path)) &&
    !/(?:^|\/)(?:node_modules|dist|fixtures|tests?|__tests__|e2e|\.git)\/|(?:[._-](?:tests?|spec|e2e)|\.d)\.[^.]+$/.test(path);
}

function targetOf(files, requested) {
  const rel = requested.replace(/^(components\/[^/]+)\/dist\//, "$1/src/");
  if (files.has(rel)) return rel;
  const stem = rel.replace(/\.[cm]?jsx?$/, "");
  for (const base of [stem, stem + "/index"]) {
    for (const ext of extensions) if (files.has(base + ext)) return base + ext;
  }
}

function namespaceUses(tokens, binding) {
  const members = new Set();
  const alias = tokens[binding].value;
  for (let i = 0; i < tokens.length; i++) {
    if (i === binding || tokens[i].value !== alias) continue;
    const op = tokens[i + 1]?.value;
    const prev = tokens[i - 1]?.value;
    if ([".", "?."].includes(prev) || (op === ":" && ["{", ","].includes(prev))) continue;
    const key = tokens[i + 2];
    if ([".", "?."].includes(op) && key?.type === "ident") members.add(key.value);
    else if (op === "[" && key?.type === "string" && tokens[i + 3]?.value === "]") members.add(key.value.slice(1, -1));
    else return [{ name: "*" }];
  }
  return [...members].map(name => ({ name }));
}

function names(tokens, open, close) {
  const pairs = [];
  for (let i = open + 1; i < close; i++) {
    if (tokens[i].value === ",") continue;
    const type = tokens[i].value === "type" && tokens[i + 1].type === "ident" && tokens[i + 1].value !== "as";
    if (type) i++;
    const name = tokens[i].value;
    if (tokens[i + 1].value === "as") i += 2;
    pairs.push({ name, alias: tokens[i].value, type });
  }
  return pairs;
}

function clause(tokens, start, mod) {
  const exporting = tokens[start].value === "export";
  let i = start + 1;
  const type = tokens[i]?.value === "type" && tokens[i + 1]?.value !== "from";
  if (type) i++;
  const bindings = [];
  if (!exporting && tokens[i]?.type === "ident") {
    bindings.push({ name: "default" });
    i++;
    if (tokens[i]?.value === ",") i++;
  }
  let star = false;
  if (tokens[i]?.value === "{") {
    const end = findMatching(tokens, i, "{", "}");
    if (end < 0) return start;
    bindings.push(...names(tokens, i, end));
    if (exporting) for (const b of bindings) mod.exports.add(b.alias);
    i = end + 1;
  } else if (tokens[i]?.value === "*") {
    i++;
    if (tokens[i]?.value === "as") {
      const alias = tokens[++i].value;
      if (exporting) {
        mod.exports.add(alias);
        bindings.push({ name: "*" });
      } else bindings.push(...namespaceUses(tokens, i));
      i++;
    } else star = true;
  }
  if (tokens[i]?.value === "from") i++;
  if (tokens[i]?.type !== "string") return i - 1;
  const runtime = !type && (!bindings.length || bindings.some(b => !b.type));
  mod.imports.push({ spec: tokens[i].value.slice(1, -1), bindings, runtime, star });
  return i;
}

function declarations(tokens, i, mod) {
  let j = i + 1;
  if (tokens[j]?.value === "type" && ["{", "*"].includes(tokens[j + 1]?.value)) return clause(tokens, i, mod);
  if (["{", "*"].includes(tokens[j]?.value)) return clause(tokens, i, mod);
  if (tokens[j]?.value === "default") mod.exports.add("default");
  else {
    while (["declare", "async", "abstract"].includes(tokens[j]?.value)) j++;
    const kind = tokens[j]?.value;
    if (!["const", "let", "var", "class", "function", "interface", "type", "enum", "namespace"].includes(kind)) return i;
    j++;
    if (tokens[j]?.value === "*" || (kind === "const" && tokens[j]?.value === "enum")) j++;
    if (["const", "let", "var"].includes(kind)) variableNames(tokens, j, mod.exports);
    else if (tokens[j]?.type === "ident") mod.exports.add(tokens[j].value);
  }
  return i;
}

const pairs = new Map([["(", ")"], ["[", "]"], ["{", "}"], ["<", ">"]]);

function bindingNames(tokens, open, close, out) {
  let binding = true;
  for (let i = open + 1; i < close; i++) {
    const v = tokens[i].value;
    if (v === "," || v === ":") binding = true;
    else if (pairs.has(v)) {
      const end = findMatching(tokens, i, v, pairs.get(v));
      if (end < 0) break;
      if (binding && tokens[end + 1]?.value !== ":") bindingNames(tokens, i, end, out);
      binding = false;
      i = end;
    } else if (binding && tokens[i].type === "ident") {
      if (tokens[i + 1].value !== ":") out.add(v);
      binding = false;
    }
  }
}

function variableNames(tokens, start, out) {
  for (let i = start; i < tokens.length; i++) {
    const v = tokens[i].value;
    if ([";", "export", "}"].includes(v)) break;
    if (i > start && tokens[i].line > tokens[i - 1].line && ["const", "let", "var", "class", "function", "import"].includes(v)) break;
    const binding = i === start || tokens[i - 1]?.value === ",";
    if (binding && tokens[i].type === "ident") out.add(v);
    if (pairs.has(v)) {
      const close = findMatching(tokens, i, v, pairs.get(v));
      if (close < 0) break;
      if (binding && (v === "{" || v === "[")) bindingNames(tokens, i, close, out);
      i = close;
    }
  }
}

function dynamicImport(tokens, i) {
  const spec = tokens[i + 2];
  if (spec?.type !== "string" || ![")", ","].includes(tokens[i + 3]?.value)) return;
  let bindings = [{ name: "*" }];
  const assign = i - (tokens[i - 1]?.value === "await" ? 2 : 1);
  if (tokens[assign]?.value === "=" && tokens[assign - 1]?.value === "}") {
    let open = assign - 2;
    while (open >= 0 && tokens[open].value !== "{") open--;
    if (open >= 0 && findMatching(tokens, open, "{", "}") === assign - 1) {
      const keys = tokens.slice(open + 1, assign - 1);
      if (!keys.some(t => ["...", "[", "{"].includes(t.value))) {
        bindings = keys.filter((t, j) => !j || keys[j - 1].value === ",").map(t => ({ name: t.value }));
      }
    }
  } else if (tokens[assign]?.value === "=" && tokens[assign - 1]?.type === "ident" && tokens[i - 1]?.value === "await") {
    bindings = namespaceUses(tokens, assign - 1);
  }
  return { spec: spec.value.slice(1, -1), bindings };
}

function parseModule(path, source) {
  const { tokens } = lex(source);
  const entry = caller.test(path) || /\/(?:cli|index|main|mcp|cxc|codexclaw|mod)\.[^.]+$/.test(path) || source.startsWith("#!");
  const mod = { entry, exports: new Set(), imports: [], used: new Set(), stars: [] };
  let depth = 0;
  for (let i = 0; i < tokens.length; i++) {
    const v = tokens[i].value;
    if (v === "{") depth++;
    if (v === "}") depth--;
    if (tokens[i - 1]?.value === ".") continue;
    if ((v === "import" || v === "require") && tokens[i + 1]?.value === "(") {
      const edge = dynamicImport(tokens, i);
      if (edge && v === "require") edge.runtime = true;
      if (edge) mod.imports.push(edge);
    }
    if (depth) continue;
    if (v === "export") i = declarations(tokens, i, mod);
    if (v === "import" && !["(", "."].includes(tokens[i + 1]?.value)) i = clause(tokens, i, mod);
  }
  return mod;
}

function cyclesOf(graph) {
  const seen = new Set(), stack = new Set(), cycles = [];
  function visit(path) {
    if (stack.has(path)) {
      const chain = [...stack];
      cycles.push([...chain.slice(chain.indexOf(path)), path].join(" -> "));
      return;
    }
    if (seen.has(path)) return;
    seen.add(path);
    stack.add(path);
    for (const target of graph.get(path) ?? []) visit(target);
    stack.delete(path);
  }
  for (const path of graph.keys()) visit(path);
  return cycles;
}

function area(path) {
  return path.match(/^(?:(?:components|skills)\/[^/]+|gui\/src|[^/]+)/)[0];
}

function boundary(path, requested) {
  const component = path.startsWith("components/");
  const script = path.startsWith("scripts/");
  if (component && /^components\/[^/]+\/src(?:\/|$)/.test(requested) && area(path) !== area(requested)) {
    return "use the other component's dist or package entry";
  }
  if ((component || script) && /^skills(?:\/|$)/.test(requested)) return "skills cannot be imported here";
  if ((component || script || path.startsWith("skills/")) && /^gui\/src(?:\/|$)/.test(requested)) return "GUI source cannot be imported here";
}

function connect(graph, from, to) {
  if (!graph.has(from)) graph.set(from, new Set());
  graph.get(from).add(to);
}

function localTypeCycles(local, runtime) {
  const reverse = new Map(), result = [];
  for (const [from, targets] of local) for (const to of targets) connect(reverse, to, from);
  for (const [from, targets] of local) {
    const types = [...targets].filter(to => !runtime.get(from)?.has(to));
    if (!types.length) continue;
    const reaches = new Set([from]);
    for (const node of reaches) for (const parent of reverse.get(node) ?? []) reaches.add(parent);
    for (const to of types.sort()) {
      if (!reaches.has(to)) continue;
      const paths = [], stack = new Set([from]);
      function visit(node) {
        if (node === from) { paths.push([...stack, node].join(" -> ")); return; }
        if (!reaches.has(node) || stack.has(node)) return;
        stack.add(node);
        for (const next of local.get(node)) visit(next);
        stack.delete(node);
      }
      visit(to);
      result.push({ edge: from + " -> " + to, paths: paths.sort() });
    }
  }
  return result;
}

function linkModules(files) {
  const runtime = new Map(), local = new Map(), folders = new Map(), areas = new Map();
  const boundaries = new Set();
  for (const [path, mod] of files) {
    for (const edge of mod.imports) {
      if (!edge.spec.startsWith(".")) continue;
      const requested = posix.join(posix.dirname(path), edge.spec).replace(/^\.\.\/\.\.\/plugins\/codexclaw\//, "");
      const target = targetOf(files, requested);
      const reason = boundary(path, requested);
      if (reason) boundaries.add(path + " -> " + (target ?? requested) + " (" + reason + ")");
      if (!target) continue;
      edge.target = files.get(target);
      if (edge.star) mod.stars.push(edge.target);
      if (edge.runtime === undefined) continue;
      if (edge.runtime) connect(runtime, path, target);
      const from = posix.dirname(path), to = posix.dirname(target);
      if (from === to) connect(local, path, target);
      else connect(folders, from, to);
      if (area(path) !== area(target)) connect(areas, area(path), area(target));
    }
  }
  const cycles = new Set([...cyclesOf(runtime), ...cyclesOf(folders), ...cyclesOf(areas)]);
  return { cycles: [...cycles], typeCycles: localTypeCycles(local, runtime), boundaries: [...boundaries] };
}

const starExports = Symbol("non-default exports");

function markUsed(mod, name) {
  if (mod.used.has(name)) return;
  mod.used.add(name);
  if (name === "default" || mod.exports.has(name)) return;
  for (const star of mod.stars) markUsed(star, name === "*" ? starExports : name);
}

export function scanExports(paths, read) {
  const files = new Map();
  for (const path of [...paths].filter(production).sort()) files.set(path, parseModule(path, read(path)));
  const graph = linkModules(files);
  for (const mod of files.values()) {
    if (mod.entry) markUsed(mod, "*");
    for (const { target, bindings } of mod.imports) {
      if (target) for (const { name } of bindings) markUsed(target, name);
    }
  }
  const unusedExports = [];
  for (const [path, mod] of files) {
    if (mod.entry || mod.used.has("*")) continue;
    for (const name of mod.exports) {
      if (name !== "default" && mod.used.has(starExports)) continue;
      if (!mod.used.has(name)) unusedExports.push(path + "::" + name);
    }
  }
  return { unusedExports: unusedExports.sort(), ...graph, modules: files.size };
}

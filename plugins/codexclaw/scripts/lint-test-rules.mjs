import { expressionEnd, findMatching } from "./lint-lexer.mjs";

const mocks = new Set(["vi.mock", "vi.doMock", "jest.mock", "mock.module"]);
const matchers = new Set(["match", "includes", "indexOf", "doesNotMatch", "toMatch", "toContain"]);
const clocks = new Set(["clock", "fakeClock", "testClock"]);

function clockAt(tokens, i) {
  const name = tokens[i]?.value;
  if (name === "Date" && tokens[i - 1]?.value === "new") return tokens[i + 1]?.value === "(" && tokens[i + 2]?.value === ")";
  return ["Date", "performance"].includes(name) && tokens[i + 1]?.value === "." &&
    tokens[i + 2]?.value === "now" && tokens[i + 3]?.value === "(";
}

function wallClock(tokens, i, assigned) {
  let open = i + 1;
  if (tokens[open]?.value === "." && tokens[i].value === "assert") open += 2;
  if (tokens[open]?.value !== "(") return false;
  let end = findMatching(tokens, open, "(", ")");
  if (end < 0) return false;
  while (tokens[end + 1]?.value === ".") {
    end += 2;
    if (tokens[end + 1]?.value === "(") end = findMatching(tokens, end + 1, "(", ")");
    if (end < 0) return false;
  }
  let start = i;
  while (start > 0 && tokens[start - 1].value !== "{") start--;
  if (tokens.slice(start, end).some(t => clocks.has(t.value))) return false;
  for (let k = open + 1; k < end; k++) {
    if (clockAt(tokens, k) || (assigned.has(tokens[k].value) && tokens[k - 1].value !== ".")) return true;
  }
  return false;
}

function promiseTimers(tokens) {
  const names = new Set();
  for (let i = 0; i < tokens.length; i++) {
    if (!/^['"`](?:node:)?timers\/promises['"`]$/.test(tokens[i].value)) continue;
    const required = tokens[i - 2]?.value === "require" && tokens[i - 1]?.value === "(" && tokens[i - 3]?.value === "=";
    if (!required && tokens[i - 1]?.value !== "from") continue;
    const last = i - (required ? 4 : 2);
    if (tokens[last]?.type === "ident") names.add(tokens[last].value + ".setTimeout");
    for (let j = last; j >= 0 && !["import", ";"].includes(tokens[j].value); j--) {
      if (tokens[j].value === "setTimeout") names.add(["as", ":"].includes(tokens[j + 1].value) ? tokens[j + 2].value : "setTimeout");
      if (tokens[j].value === "{" || tokens[j].value === "*") break;
    }
  }
  return names;
}

function timedPromise(tokens, open) {
  if (tokens[open]?.value === "<") open = findMatching(tokens, open, "<", ">") + 1;
  if (tokens[open]?.value !== "(") return;
  const end = findMatching(tokens, open, "(", ")");
  for (let i = open + 1; i < end; i++) {
    if (tokens[i].value !== "setTimeout" || tokens[i + 1].value !== "(") continue;
    const close = findMatching(tokens, i + 1, "(", ")");
    if (close > i + 3 && tokens.slice(i + 2, close).some(t => t.value === ",")) return tokens[i];
  }
}

function pollingTimers(tokens) {
  const timers = new Set();
  for (let i = 0; i < tokens.length; i++) {
    const isDo = tokens[i].value === "do";
    if (!isDo && (!["for", "while"].includes(tokens[i].value) || tokens[i + 1]?.value !== "(")) continue;
    const body = isDo ? i + 1 : findMatching(tokens, i + 1, "(", ")") + 1;
    if (!body || !tokens[body]) continue;
    const end = tokens[body].value === "{" ? findMatching(tokens, body, "{", "}") : expressionEnd(tokens, body);
    if (end < body) continue;
    for (let j = body; j < end; j++) {
      if (tokens[j].value === "setTimeout" && tokens[j + 1].value === "(") timers.add(tokens[j]);
    }
    i = end;
    if (isDo && tokens[end + 1]?.value === "while") i++;
  }
  return timers;
}

function sourceGreps(tokens, report) {
  const paths = new Set();
  const reads = new Set();
  const literal = t => /\.(?:[cm]?[jt]sx?|css)['"`]$/.test(t.value) && t.type === "string";
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const regexTest = ["test", "exec"].includes(t.value) && tokens[i - 2]?.type === "regex";
    if ((regexTest || matchers.has(t.value)) && tokens[i - 1]?.value === ".") {
      let target = tokens[i - 2]?.value;
      if (regexTest || target === "assert") target = tokens[i + 2]?.value;
      if (target === ")" && tokens[i - 5]?.value === "expect") target = tokens[i - 3]?.value;
      if (reads.has(target)) report(t);
    }
    if (t.value === "=" && tokens[i - 1]?.type === "ident") {
      const name = tokens[i - 1].value;
      paths.delete(name);
      reads.delete(name);
      for (let j = i + 1; j < tokens.length && ![";", "}"].includes(tokens[j].value); j++) {
        if (["readFile", "readFileSync", "="].includes(tokens[j].value)) break;
        if (literal(tokens[j])) { paths.add(name); break; }
      }
    }
    if (!["readFile", "readFileSync"].includes(t.value) || tokens[i + 1]?.value !== "(") continue;
    const end = findMatching(tokens, i + 1, "(", ")");
    if (end < 0 || !tokens.slice(i + 2, end).some(a => literal(a) || paths.has(a.value))) continue;
    let start = i;
    while (start > 0 && ![";", "{", "}", "="].includes(tokens[start - 1].value)) start--;
    if (tokens[start - 1]?.value === "=") reads.add(tokens[start - 2]?.value);
    for (let k = i - 1; k >= start; k--) {
      if (tokens[k].value !== "(" || tokens[k - 2]?.value !== ".") continue;
      const method = tokens[k - 1];
      if (!matchers.has(method.value) && !["test", "exec"].includes(method.value)) continue;
      if (findMatching(tokens, k, "(", ")") > end) { report(method); break; }
    }
    let j = end + 1;
    while (tokens[j]?.value === ")") j++;
    if (tokens[j]?.value === "." && matchers.has(tokens[j + 1]?.value)) report(tokens[j + 1]);
  }
}

function inspectTestCalls(tokens, allowAt, findings) {
  const flag = (t, rule, message) => {
    if (!allowAt(t.line, rule)) findings.push({ rule, line: t.line, message });
  };
  const reported = new Set();
  const timers = promiseTimers(tokens);
  const polling = pollingTimers(tokens);
  const scopes = [new Set()];
  sourceGreps(tokens, t => {
    if (!reported.has(t)) flag(t, "test-source-grep", "Replace source-file grep test with behavioral execution or a static gate check.");
    reported.add(t);
  });
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.value === "{") scopes.push(new Set(scopes.at(-1)));
    if (t.value === "}" && scopes.length > 1) scopes.pop();
    if (t.value === "=" && tokens[i - 1]?.type === "ident") {
      const name = tokens[i - 1].value;
      if (clockAt(tokens, i + 1) || (tokens[i + 1]?.value === "new" && clockAt(tokens, i + 2))) scopes.at(-1).add(name);
      else scopes.at(-1).delete(name);
    }
    if (t.type !== "ident") continue;
    const next = tokens[i + 1]?.value;
    const call = tokens[i + 2]?.value;
    if (next === "." && mocks.has(t.value + "." + call) && tokens[i + 3]?.value === "(" &&
        (/^['"`](?:\.\.?\/|@\/|~\/|#|(?:src|@app|@lib|packages)\/)/).test(tokens[i + 4]?.value)) {
      flag(t, "test-internal-mock", "Exercise the internal module through its public boundary.");
    }
    if ((t.value === "new" && next === "Proxy" && call === "(") ||
        (t.value === "Proxy" && next === "." && call === "revocable" && tokens[i + 3]?.value === "(")) {
      flag(t, "test-internal-mock", "Replace the proxy stub with a real implementation.");
    }
    const timer = tokens[i - 1]?.value === "." ? tokens[i - 2]?.value + "." + t.value : t.value;
    const delay = t.value === "new" && next === "Promise" && timedPromise(tokens, i + 2);
    if (delay) polling.delete(delay);
    if (delay || polling.has(t) || (timers.has(timer) && next === "(") || (t.value === "sleep" && next === "(" && tokens[i - 1]?.value !== "function")) {
      flag(t, "test-fixed-sleep", "Remove fixed sleep in test; wait on an observable condition or fake clock.");
    }
    if (["assert", "expect"].includes(t.value) && wallClock(tokens, i, scopes.at(-1))) {
      flag(t, "test-wall-clock", "Use a controlled clock in assertions.");
    }
  }
}

function hasSkipReason(tokens, start, end) {
  let last = start;
  while (last + 1 < end && tokens[last + 1].value !== ",") last++;
  const value = tokens[start].value;
  if (last === start && ["false", "0", "null", "undefined"].includes(value)) return true;
  if (last === start + 1 && value === "!" && tokens[last].value === "true") return true;
  const reason = tokens[last];
  return reason.type === "string" && reason.value.slice(1, -1).trim() && (last === start || tokens[last - 1].value === "&&");
}

function disabledOption(tokens, open, end) {
  const pairs = { "(": ")", "[": "]", "{": "}" };
  for (let i = open + 1; i < end; i++) {
    const v = tokens[i].value;
    if (v === "=>" || v === "function") break;
    if (!Object.hasOwn(pairs, v)) continue;
    const close = findMatching(tokens, i, v, pairs[v]);
    if (close < 0) break;
    if (v === "{" && ["(", ","].includes(tokens[i - 1].value)) {
      for (let j = i + 1; j < close; j++) {
        const key = tokens[j].value;
        if (/^(?:skip|only|todo|['"](?:skip|only|todo)['"])$/.test(key) && tokens[j + 1]?.value === ":") {
          if (!hasSkipReason(tokens, j + 2, close)) return true;
        }
        if (Object.hasOwn(pairs, key)) {
          j = findMatching(tokens, j, key, pairs[key]);
          if (j < 0) return false;
        }
      }
    }
    i = close;
  }
  return false;
}

function callbackBody(tokens, open, end) {
  let start = open + 1;
  for (let i = start; i < end; i++) {
    const v = tokens[i].value;
    if (v === ",") start = i + 1;
    if (v === "=>" || v === "function") {
      if (tokens[start].value === "async") start++;
      if (v === "function") {
        while (i < end && tokens[i].value !== "(") i++;
        start = i;
        i = findMatching(tokens, i, "(", ")");
        if (i < 0) return;
      }
      const param = tokens[start + (tokens[start].value === "(" ? 1 : 0)];
      const body = i + 1;
      const block = tokens[body]?.value === "{";
      const last = block ? findMatching(tokens, body, "{", "}") : expressionEnd(tokens, body);
      if (last < body || last >= end) return;
      return { param: param?.value, start: block ? body + 1 : body, end: block ? last : last + 1 };
    }
    if (["(", "{", "["].includes(v)) {
      i = findMatching(tokens, i, v, { "(": ")", "{": "}", "[": "]" }[v]);
      if (i < 0) return;
    }
  }
}

function unreasonedSkip(tokens, i) {
  if (tokens[i + 1]?.value !== "." || tokens[i + 2]?.value !== "skip" || tokens[i + 3]?.value !== "(") return false;
  const reason = tokens[i + 4];
  return [")", "undefined", "null", "true", "false"].includes(reason?.value) ||
    reason?.type === "number" || (reason?.type === "string" && !reason.value.slice(1, -1).trim());
}

const testNames = new Set(["test", "it", "describe", "xit", "fit", "xtest", "xdescribe", "fdescribe"]);

export function inspectTests(tokens, allowAt, findings) {
  const badSkip = t => {
    if (!allowAt(t.line, "test-unreasoned-skip")) {
      findings.push({ rule: "test-unreasoned-skip", line: t.line, message: 'Remove focused or skipped tests, or supply a skip reason.' });
    }
  };
  let declarations = 0;
  const seenBodies = new Set();
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    if (t.type !== "ident") continue;
    const prev = tokens[i - 1]?.value;
    if (t.value === "t" && unreasonedSkip(tokens, i)) badSkip(t);
    if (testNames.has(t.value) && prev !== "function" && (prev !== "." || tokens[i - 2]?.value === "t")) {
      let cur = i + 1, badMod = "";
      while (tokens[cur]?.value === "." && tokens[cur + 1]?.type === "ident") {
        const m = tokens[cur + 1].value;
        if (["only", "skip", "todo"].includes(m)) badMod = m;
        cur += 2;
      }
      const closeP = tokens[cur]?.value === "(" ? findMatching(tokens, cur, "(", ")") : -1;
      if (closeP < 0) continue;
      if (badMod || /^[xf]/.test(t.value) || disabledOption(tokens, cur, closeP)) badSkip(t);
      if (t.value.endsWith("describe")) continue;
      declarations++;
      const body = callbackBody(tokens, cur, closeP);
      if (!body) continue;
      if (body.param !== "t") {
        for (let j = body.start; j < body.end; j++) {
          if (tokens[j].value === body.param && unreasonedSkip(tokens, j)) badSkip(tokens[j]);
        }
      }
      if (body.end <= body.start) continue;
      const norm = tokens.slice(body.start, body.end).map(tok => tok.value).join(" ");
      if (seenBodies.has(norm) && !allowAt(t.line, "test-duplicate")) {
        findings.push({ rule: "test-duplicate", line: t.line, message: "Remove duplicate test body; combine distinct inputs in a table." });
      }
      seenBodies.add(norm);
    } else if ((t.value === "toHaveStyle" || t.value === "toHaveClass" || (t.value === "classList" && tokens[i + 1]?.value === "." && tokens[i + 2]?.value === "contains")) && !allowAt(t.line, "test-ui-style")) {
      findings.push({ rule: "test-ui-style", line: t.line, message: "Remove CSS/class assertion; prove visual output with screenshots or user-visible behavior." });
    }
  }
  inspectTestCalls(tokens, allowAt, findings);
  return declarations;
}

/** Zero-dependency JS/TS/MJS lexer for lint-discipline.mjs. */

const REGEX_PREV_KEYWORDS = new Set([
  "return", "throw", "case", "in", "of", "typeof", "void", "delete", "yield", "await", "else", "do", "new",
]);
const REGEX_PREV_PUNCT = new Set([
  "(", "[", "{", ",", ";", ":", "=", "?", "!", "&", "|", "&&", "||", "??", "===", "!==", "==", "!=", "^", "~", "+", "-", "*", "%", "<", ">", "=>",
]);
const THREE_CHAR_PUNCT = new Set(["...", "===", "!==", "??=", "&&=", "||="]);
const TWO_CHAR_PUNCT = new Set(["=>", "&&", "||", "??", "?.", "==", "!=", "<=", ">="]);

function prevAllowsRegex(tokens) {
  const prev = tokens.at(-1);
  if (!prev) return true;
  if (prev.type === "punct") return REGEX_PREV_PUNCT.has(prev.value);
  return prev.type === "ident" && REGEX_PREV_KEYWORDS.has(prev.value);
}

function makeCursor(source) {
  const state = { i: 0, line: 1, col: 0, n: source.length };
  const adv = (count = 1) => {
    for (let k = 0; k < count && state.i < state.n; k++) {
      if (source[state.i++] === "\n") { state.line++; state.col = 0; }
      else state.col++;
    }
  };
  return { state, adv };
}

function readString(source, c, quote) {
  const { state, adv } = c;
  const start = state.i, line = state.line;
  adv();
  while (state.i < state.n && source[state.i] !== quote) {
    adv(source[state.i] === "\\" ? 2 : 1);
  }
  if (state.i < state.n) adv();
  return { type: "string", value: source.slice(start, state.i), start, end: state.i, line };
}

function readTemplateChunk(source, c, tplStack, depth) {
  const { state, adv } = c;
  const start = state.i, line = state.line;
  adv();
  while (state.i < state.n) {
    if (source[state.i] === "\\") { adv(2); continue; }
    if (source[state.i] === "$" && source[state.i + 1] === "{") {
      adv(2);
      tplStack.push(depth.brace);
      depth.brace++;
      break;
    }
    if (source[state.i] === "`") { adv(); break; }
    adv();
  }
  return { type: "string", value: source.slice(start, state.i), start, end: state.i, line };
}

function readRegex(source, c) {
  const { state, adv } = c;
  const start = state.i, line = state.line;
  adv();
  let inClass = false;
  while (state.i < state.n && source[state.i] !== "\n") {
    const ch = source[state.i];
    if (ch === "\\") { adv(2); continue; }
    if (ch === "[") inClass = true;
    else if (ch === "]") inClass = false;
    else if (ch === "/" && !inClass) { adv(); break; }
    adv();
  }
  while (state.i < state.n && /[a-z]/i.test(source[state.i])) adv();
  return { type: "regex", value: source.slice(start, state.i), start, end: state.i, line };
}

function readComment(source, c) {
  const { state, adv } = c;
  const start = state.i, line = state.line, col = state.col;
  const single = source[state.i + 1] === "/";
  if (single) {
    while (state.i < state.n && source[state.i] !== "\n") adv();
  } else {
    adv(2);
    while (state.i < state.n && !(source[state.i] === "*" && source[state.i + 1] === "/")) adv();
    adv(2);
  }
  return { start, end: state.i, line, col, single, raw: source.slice(start, state.i) };
}

function readWordOrPunct(source, c, depth) {
  const { state, adv } = c;
  const ch = source[state.i];
  const start = state.i, line = state.line;
  if (/[A-Za-z_$#]/.test(ch)) {
    adv();
    while (state.i < state.n && /[A-Za-z0-9_$]/.test(source[state.i])) adv();
    return { type: "ident", value: source.slice(start, state.i), start, end: state.i, line };
  }
  if (/[0-9]/.test(ch)) {
    while (state.i < state.n && /[0-9A-Za-z_.]/.test(source[state.i])) adv();
    return { type: "number", value: source.slice(start, state.i), start, end: state.i, line };
  }
  const three = source.slice(state.i, state.i + 3);
  if (THREE_CHAR_PUNCT.has(three)) { adv(3); return { type: "punct", value: three, start, end: state.i, line }; }
  const two = source.slice(state.i, state.i + 2);
  if (TWO_CHAR_PUNCT.has(two)) { adv(2); return { type: "punct", value: two, start, end: state.i, line }; }
  if (ch === "{") depth.brace++;
  else if (ch === "}") depth.brace = Math.max(0, depth.brace - 1);
  adv();
  return { type: "punct", value: ch, start, end: state.i, line };
}

export function lex(source) {
  const tokens = [];
  const comments = [];
  const c = makeCursor(source);
  const { state, adv } = c;
  const tplStack = [];
  const depth = { brace: 0 };

  while (state.i < state.n) {
    const ch = source[state.i];
    const next = source[state.i + 1];
    if (ch <= " ") { adv(); continue; }
    if (ch === "/" && (next === "/" || next === "*")) { comments.push(readComment(source, c)); continue; }
    if (ch === "'" || ch === '"') { tokens.push(readString(source, c, ch)); continue; }
    if (ch === "`") { tokens.push(readTemplateChunk(source, c, tplStack, depth)); continue; }
    if (ch === "}" && tplStack.length > 0 && depth.brace - 1 === tplStack.at(-1)) {
      tplStack.pop();
      depth.brace--;
      tokens.push(readTemplateChunk(source, c, tplStack, depth));
      continue;
    }
    if (ch === "/" && prevAllowsRegex(tokens)) { tokens.push(readRegex(source, c)); continue; }
    tokens.push(readWordOrPunct(source, c, depth));
  }
  return { tokens, comments };
}

export function groupComments(comments, source) {
  const groups = [];
  for (const c of comments) {
    const prev = groups.at(-1);
    const adjacent = prev && prev.single && c.single && prev.col === c.col &&
      /^[ \t]*\r?\n[ \t]*$/.test(source.slice(prev.end, c.start));
    if (adjacent) {
      prev.end = c.end;
      prev.raw = source.slice(prev.start, c.end);
    } else {
      groups.push({ ...c });
    }
  }
  return groups;
}

export function buildCodeLinePrefix(source, comments) {
  let out = "";
  let pos = 0;
  for (const c of comments) {
    out += source.slice(pos, c.start) + source.slice(c.start, c.end).replace(/[^\r\n]/g, "");
    pos = c.end;
  }
  out += source.slice(pos);
  const prefix = [0];
  for (const l of out.split(/\r?\n/)) prefix.push(prefix.at(-1) + (l.trim() ? 1 : 0));
  return prefix;
}

export function findMatching(tokens, openIdx, openVal, closeVal) {
  let depth = 0;
  for (let i = openIdx; i < tokens.length; i++) {
    if (tokens[i].type === "punct" && tokens[i].value === openVal) depth++;
    else if (tokens[i].type === "punct" && tokens[i].value === closeVal) {
      if (--depth === 0) return i;
    }
  }
  return -1;
}

const typePairs = new Map([["(", ")"], ["[", "]"], ["{", "}"], ["<", ">"]]);
const typePrefixes = new Set([":", "|", "&", "=>", "?", "is", "extends", "keyof", "readonly"]);

export function afterType(tokens, colon, stop) {
  let i = colon + 1;
  while (i < tokens.length) {
    const v = tokens[i].value;
    if (v === stop && (v !== "{" || !typePrefixes.has(tokens[i - 1].value))) return i;
    if ([";", ",", "}", ")", "]", "=", "const", "let", "var", "export"].includes(v)) break;
    if (typePairs.has(v)) {
      i = findMatching(tokens, i, v, typePairs.get(v));
      if (i < 0) break;
    }
    i++;
  }
  return -1;
}

const continuation = new Set(["?", ":", "&&", "||", "??", "+", "-", "*", "/", ",", ".", "?.", "=>", "===", "!==", "==", "!=", "%", "&", "|", "<", ">", "<=", ">="]);

export function expressionEnd(tokens, start) {
  let i = start;
  for (; i < tokens.length; i++) {
    const v = tokens[i].value;
    const prev = tokens[i - 1];
    if ([";", "}", ")", "]"].includes(v)) break;
    if (v === "," && (["}", "]", ")"].includes(tokens[i + 1]?.value) || [":", "=", "("].includes(tokens[i + 2]?.value))) break;
    if (i > start && tokens[i].line > prev.line && !continuation.has(prev.value) && !continuation.has(v) && !["(", "["].includes(v)) break;
    if (["(", "{", "["].includes(v)) {
      const end = findMatching(tokens, i, v, typePairs.get(v));
      if (end < 0) break;
      i = end;
    }
  }
  return i - 1;
}

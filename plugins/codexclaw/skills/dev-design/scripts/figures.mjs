// figures.mjs - finds proof figures (counts, ratings, percentages, multiples) in copy and compares
// them with a list of facts. "Listed" means the number and its unit are in that file. Nothing here
// knows whether a fact is true.

import { readFileSync } from "node:fs";

const N = "\\d{1,3}(?:,\\d{3})+(?:\\.\\d+)?|\\d+(?:\\.\\d+)?";
const B = "(?<![\\w.,:/#-])"; // not inside a version, date, phone number or code
const SCALE = { k: 1e3, m: 1e6, b: 1e9, thousand: 1e3, million: 1e6, billion: 1e9, 천: 1e3, 만: 1e4, 백만: 1e6, 천만: 1e7, 억: 1e8 };
const NOUN = "teams?|compan(?:y|ies)|customers?|users?|business(?:es)?|brands?|developers?|engineers?|designers?|creators?|people|members?|students?|learners?|patients?|clients?|organi[sz]ations?|startups?|agenc(?:y|ies)|stores?|shops?|merchants?|sellers?|restaurants?|hosts?|travell?ers?|guests?|families|countries|cities|reviews?|ratings?|stars?|downloads?|installs?|subscribers?|readers?|followers?|projects?|sites?|websites?|deployments?|orders?|bookings?|shipments?|tickets?|invoices?|transactions?|hours";
const KO_NOUN = "명|개사|곳|팀|개국|건|회|개 기업|개 회사|개 팀|개 매장";
const PATTERNS = [
  ["rating", new RegExp(B + "(\\d(?:\\.\\d+)?)\\s*(?:/|out of)\\s*(5|10)(?![\\d/.])", "gi")],
  ["rating", new RegExp(B + "([1-5]\\.\\d)\\s*(?:★|⭐|stars?\\b|점)", "gi")],
  ["rating", /(?:★|⭐|평점|rated|rating of)\s*(\d\.\d)(?!\d)/gi],
  ["percent", new RegExp(B + "(" + N + ")\\s?(?:%|percent\\b|퍼센트)", "gi")],
  ["multiple", new RegExp(B + "(" + N + ")\\s?(?:[x×](?=\\s+(?:faster|more|less|better|cheaper|quicker|higher|lower|fewer|return|roi|growth|productiv)|[.,!]?$)|배(?![가-힣]*[송경치]))", "gi")],
  ["count", new RegExp(B + "(" + N + ")\\s?(k|m|b|thousand|million|billion)?\\b\\s?(\\+)?\\s*(?:(?!per\\b|a\\b|and\\b|or\\b|to\\b)[a-z-]+\\s+){0,2}?(" + NOUN + ")\\b", "gi")],
  ["count", new RegExp(B + "(" + N + ")\\s?(백만|천만|만|천|억)?\\s?(\\+)?\\s?여?\\s?(" + KO_NOUN + ")(?!월)", "g")],
  ["count", new RegExp(B + "[$€£₩]?(" + N + ")\\s?(k|m|b|thousand|million|billion|백만|천만|만|천|억)?(\\+)(?![\\d+])", "gi")],
  ["count", new RegExp(B + "[$€£₩]?(" + N + ")\\s?(k|m|b|million|billion)\\b", "gi")],
];
const NOT_A_CLAIM = { percent: /\b(off|discount|sale|coupon|vat|tax|apr|apy|interest|cotton|wool|zoom|opacity|width|free)\b|할인|세일|무료|이자|부가세|면 100/i, count: /\b(up to|max(imum)?|limit(ed)?( to)?|at least|minimum|first|within|per|under|fewer than|includes?|included)\b[^.]{0,12}$|최대|까지|이하|한도/i };
const PROOF = /\b(trusted|used|loved|chosen|backed|rated|joined?|serv(?:es?|ed|ing)|helped|powers?|powering|over|more than)\b|이상|누적|함께|선택|신뢰/i;
const stem = (w) => w.toLowerCase().replace(/ies$/, "y").replace(/(ss)es$/, "$1").replace(/s$/, "").replace(/is/g, "iz");
const value = (n, unit) => parseFloat(n.replace(/,/g, "")) * (SCALE[(unit || "").toLowerCase()] || 1);
const digits = (n) => n.replace(/[^\d]/g, "").replace(/0+$/, "").length || 1;

function scan(text) {
  const out = []; let rest = text;
  for (const [kind, re] of PATTERNS) for (const m of [...rest.matchAll(re)]) {
    const unit = kind === "count" ? m[2] : "", n = value(m[1], unit);
    out.push({ kind, raw: m[0].trim(), n, digits: digits(m[1]), plus: kind === "count" && !!m[3], unit, noun: kind === "count" ? m[4] : undefined, scale: kind === "rating" ? m[2] : undefined, before: text.slice(Math.max(0, m.index - 24), m.index), after: text.slice(m.index + m[0].length, m.index + m[0].length + 24) });
    rest = rest.slice(0, m.index) + "\u0001".repeat(m[0].length) + rest.slice(m.index + m[0].length);
  }
  return out;
}

/** Levels from a up to the closest element that also holds b. */
function distance(a, b) {
  if (!a || !b) return 1;
  const chain = new Set(); for (let n = b; n; n = n.parent) chain.add(n);
  let d = 0; for (let n = a; n && !chain.has(n); n = n.parent) d++;
  return d;
}
const STAT = new RegExp("^[~<>≈+-]?\\s?[$€£₩]?(" + N + ")\\s?(%|x|×|배|k|m|b|million|billion|만|천|억)?\\s?\\+?$", "i");
/** Proof figures in text blocks [{text, line, inTable}]. tool: a data screen, where bare numbers are data. */
export function proofFigures(list, { tool = false } = {}) {
  const out = [], seen = new Set();
  const push = (f, line) => { const k = f.kind + f.n + (f.noun || ""); if (!seen.has(k)) { seen.add(k); out.push({ ...f, line }); } };
  list.forEach((b, i) => {
    if (b.inTable) return;
    const stat = b.text.length < 24 && STAT.exec(b.text), near = stat ? [list[i + 1], list[i - 1]].filter((x) => x && !x.inTable && x.text.length <= 60 && /\p{L}{2}/u.test(x.text) && !STAT.test(x.text)).map((x) => ({ ...x, far: distance(b.node, x.node) })).sort((x, y) => x.far - y.far) : [];
    if (stat && /^0\d/.test(stat[1]) && !/\./.test(stat[1])) return; // 01, 02: a section number
    if (near.length && near[0].far <= 2) {
      // A number on its own line: read it with its label
      if (tool || /^(19|20)\d\d$/.test(b.text) || /^[$€£₩]/.test(b.text) && !stat[2]) return;
      const label = near[0];
      const hit = scan(b.text + " " + label.text)[0];
      const found = hit && b.text.includes(hit.raw.split(/\s/)[0]) ? hit : /,|\./.test(stat[1]) || value(stat[1]) >= 100 ? { kind: "count", n: value(stat[1], stat[2]), digits: digits(stat[1]), plus: /\+$/.test(b.text) } : null;
      if (found && !(found.kind === "percent" && NOT_A_CLAIM.percent.test(label.text))) push({ ...found, raw: b.text + " " + label.text.slice(0, 30) }, b.line);
      return;
    }
    for (const f of scan(b.text)) {
      if (NOT_A_CLAIM[f.kind]?.test(f.kind === "percent" ? f.before + "|" + f.after : f.before)) continue;
      if (f.kind === "rating" && Number.isInteger(f.n) && !/star|rat|review|score|평점|만족/i.test(b.text)) continue;
      if (f.kind === "count") {
        if (/^\s*(\/|per\b|an?\s+(month|day|year|week|minute|second)\b)/i.test(f.after)) continue;
        if (/^hours$/i.test(f.noun || "") && !/\b(sav|less|fewer)/i.test(b.text)) continue;
        if (f.noun && f.n < 100 && !f.unit && !f.plus && !PROOF.test(f.before)) continue;
        if (!f.noun && !f.unit && f.n < 100) continue;
        if (!f.noun && /^[$€£₩]?\d+(\.\d+)?\s?[mb]$/i.test(f.raw) && /^\s?(l|px|ps|it|bps)/i.test(f.after)) continue;
      }
      push(f, b.line);
    }
  });
  return out;
}

const NOT_A_FACT = /\b(do not use|don't use|never (use|say|write|claim)|unverified|unknown|not (verified|confirmed)|to be confirmed|tbd|placeholder|made[- ]up|invented|example only)\b|미확인|확인 필요|쓰지 (마|말)|사용 금지|예시/i;
/** Read a fact list (.md, .txt, .json, .html). Lines that say a figure must not be used are skipped. */
export function loadFacts(path) {
  const text = readFileSync(path, "utf8"), lines = text.split(/\r?\n/).filter((l) => !NOT_A_FACT.test(l));
  const figures = lines.flatMap((l) => [...scan(l), ...[...l.matchAll(new RegExp(B + "[$€£₩]?(" + N + ")\\s?(k|m|b|thousand|million|billion|백만|천만|만|천|억)?(?![\\d%])", "gi"))].map((m) => ({ kind: "count", n: value(m[1], m[2]) }))].map((f) => ({ ...f, words: l })));
  return { path, figures, quotes: /testimonial|quote|review|후기|인용|추천사/i.test(lines.join("\n")) };
}

/** "listed", "missing", or "other": the number is listed, but for something else. */
export function checkFigure(f, facts) {
  const same = (x) => {
    if (f.kind !== "count" && x.kind !== f.kind) return false;
    if (f.kind === "rating" && f.scale && x.scale && f.scale !== x.scale) return false;
    if (Math.abs(x.n - f.n) < 1e-9 * Math.max(1, f.n)) return true;
    if (f.kind !== "count" || !(f.plus || f.unit) || x.kind !== "count") return false;
    const step = 10 ** (Math.floor(Math.log10(f.n)) + 1 - f.digits); // 12K+ is a fair way to write 12,480
    return Math.floor(x.n / step + 1e-9) * step === f.n;
  };
  const hits = facts.figures.filter(same);
  if (!hits.length) return "missing";
  if (!f.noun || !/[a-z]/i.test(f.noun)) return "listed";
  return hits.some((x) => !/[a-z]{3}/i.test(x.words) || x.words.toLowerCase().split(/[^a-z]+/).map(stem).includes(stem(f.noun))) ? "listed" : "other";
}

import {
  parseMetricLine,
  readObjectiveKind,
  readObjectiveMetrics,
  recordMetricsFromText,
  recordObjectiveMetric,
  writeObjectiveKind,
  type ObjectiveKind,
  type ObjectiveMetricSource,
} from "./metrics.ts";

export interface MetricCliResult {
  code: number;
  output: string;
}

function usage(): MetricCliResult {
  return {
    code: 1,
    output: [
      "metric: expected one of:",
      "  metric record [--session <id>] --name <metric> --value <number> [--source operator-entered|evaluate.sh] [--work-phase <id>] [--json]",
      "  metric ingest [--session <id>] [--source evaluate.sh] [--work-phase <id>] [--json]  # reads METRIC name=value lines from stdin",
      "  metric show [--session <id>] [--json]",
      "  metric kind [--session <id>] [satisfy|maximize] [--json]",
    ].join("\n"),
  };
}

function readFlag(argv: string[], name: string): string | null {
  const idx = argv.indexOf(name);
  if (idx === -1) return null;
  return argv[idx + 1] ?? null;
}

function hasFlag(argv: string[], name: string): boolean {
  return argv.includes(name);
}

function positionalArgs(argv: string[]): string[] {
  const out: string[] = [];
  const flagsWithValues = new Set(["--session", "-s", "--name", "--value", "--source", "--work-phase", "--cwd"]);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (flagsWithValues.has(arg)) {
      i++;
      continue;
    }
    if (arg.startsWith("-")) continue;
    out.push(arg);
  }
  return out;
}

function readSession(argv: string[]): string | null {
  return readFlag(argv, "--session") ?? readFlag(argv, "-s");
}

function readSource(argv: string[], fallback: ObjectiveMetricSource): ObjectiveMetricSource | null {
  const raw = readFlag(argv, "--source") ?? fallback;
  return raw === "operator-entered" || raw === "evaluate.sh" ? raw : null;
}

function parseObjectiveKind(raw: string | null): ObjectiveKind | null {
  return raw === "satisfy" || raw === "maximize" ? raw : null;
}

function renderJson(value: unknown, json: boolean): string {
  return json ? JSON.stringify(value) : "";
}

export function renderMetricHelp(): string {
  return [
    "cxc metric — session-scoped objective metrics for maximize-goal loops",
    "",
    "Usage:",
    "  cxc metric record [--session <id>] --name <metric> --value <number> [--source operator-entered|evaluate.sh] [--work-phase <id>] [--json]",
    "  cxc metric ingest [--session <id>] --source evaluate.sh [--json]   (reads stdin)",
    "  cxc metric show [--session <id>] [--json]",
    "  cxc metric kind [--session <id>] [--set satisfy|maximize] [--json]",
    "  cxc metric parse-line [--session <id>]                             (reads stdin)",
    "  cxc metric --help",
    "",
    "Notes:",
    "  Omit --session inside Codex. Every verb takes --cwd <path>.",
    "  Two non-improving rows on the same metric add a plateau line to",
    "  cxc loop status: re-plan with at least two different approaches.",
    "  --source records HOW the number was obtained; an operator-entered value and",
    "  an evaluate.sh value are not interchangeable evidence.",
  ].join("\n");
}

export function runMetricCli(argv: string[], invokedFrom: string, stdin = ""): MetricCliResult {
  const cwd = readFlag(argv, "--cwd") ?? invokedFrom;
  const verb = argv[0] ?? "";
  const json = hasFlag(argv, "--json");
  // 260825 wp1: --help used to be rejected with "--session <id> is required",
  // so the usage text below was unreachable from the documented entry point.
  if (argv.length === 0 || verb === "help" || verb === "--help" || verb === "-h") {
    return { code: 0, output: renderMetricHelp() };
  }
  const sessionId = readSession(argv);
  if (!sessionId) return { code: 1, output: "metric: --session <id> is required outside a Codex session" };

  if (verb === "record") {
    const metricName = readFlag(argv, "--name");
    const rawValue = readFlag(argv, "--value");
    const source = readSource(argv, "operator-entered");
    const workPhaseId = readFlag(argv, "--work-phase") ?? undefined;
    if (!metricName) return { code: 1, output: "metric record: --name <metric> is required" };
    if (!source) return { code: 1, output: "metric record: --source must be operator-entered or evaluate.sh" };
    const value = Number(rawValue);
    if (!rawValue || !Number.isFinite(value)) return { code: 1, output: "metric record: --value <number> is required" };
    const record = recordObjectiveMetric(cwd, { sessionId, metricName, value, source, workPhaseId });
    if (json) return { code: 0, output: JSON.stringify(record) };
    return { code: 0, output: `metric record: ${record.metricName}=${record.value} best=${record.best} source=${record.source}` };
  }

  if (verb === "ingest") {
    const source = readSource(argv, "evaluate.sh");
    const workPhaseId = readFlag(argv, "--work-phase") ?? undefined;
    if (!source) return { code: 1, output: "metric ingest: --source must be operator-entered or evaluate.sh" };
    const records = recordMetricsFromText(cwd, { sessionId, text: stdin, source, workPhaseId });
    if (json) return { code: 0, output: JSON.stringify({ records }) };
    return { code: 0, output: `metric ingest: recorded ${records.length} METRIC line(s)` };
  }

  if (verb === "show") {
    const records = readObjectiveMetrics(cwd, sessionId);
    if (json) return { code: 0, output: JSON.stringify({ sessionId, records }) };
    if (records.length === 0) return { code: 0, output: `metric show: no records for session ${sessionId}` };
    return {
      code: 0,
      output: records.map((r) => `${r.metricName}=${r.value} best=${r.best} source=${r.source} phase=${r.workPhaseId}`).join("\n"),
    };
  }

  if (verb === "kind") {
    const requested = parseObjectiveKind(positionalArgs(argv.slice(1))[0] ?? null);
    if (requested) writeObjectiveKind(cwd, sessionId, requested);
    const kind = readObjectiveKind(cwd, sessionId);
    const payload = { sessionId, kind, explicit: requested ?? null };
    if (json) return { code: 0, output: renderJson(payload, json) };
    return { code: 0, output: `metric kind: ${kind}${requested ? " (explicit)" : ""}` };
  }

  if (verb === "parse-line") {
    const parsed = parseMetricLine(argv.slice(1).join(" "));
    return { code: parsed ? 0 : 1, output: JSON.stringify(parsed) };
  }

  return usage();
}

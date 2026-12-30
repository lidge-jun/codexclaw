/**
 * verb-flags.ts: the flags of every pabcd-state verb whose parser does not refuse unknown
 * ones itself. cli.ts checks them before it binds a session, so a refused command creates no
 * state. The loop verbs keep their own table in goalplan-cli.ts.
 */
import { argvError,               } from "./argv-check.js";

const SESSION = ["--session", "--cwd"];
const SHORT_SESSION = [...SESSION, "-s"];
const CANDIDATE = ["--version", "--candidate"];

/** Keyed by the command and its verb words. A verb that is missing here is left to its parser. */
const SPECS                                     = {
  freeze: { values: SESSION, switches: ["--dry-run"] },
  "metric record": { values: [...SHORT_SESSION, "--name", "--value", "--source", "--work-phase"], switches: ["--json"], inline: SESSION },
  "metric ingest": { values: [...SHORT_SESSION, "--source", "--work-phase"], switches: ["--json"], inline: SESSION },
  "metric show": { values: SHORT_SESSION, switches: ["--json"], inline: SESSION },
  "metric kind": { values: [...SHORT_SESSION, "--set"], switches: ["--json"], inline: SESSION, positionals: 1 },
  "divergence mode": { values: [...SHORT_SESSION, "--collapse", "--reason"], switches: ["--json"], inline: SESSION, positionals: 1 },
  "divergence candidate add": {
    values: [...SHORT_SESSION, "--kind", "--title", "--rationale", "--source", "--status", "--change-class", "--killed-at-phase", "--worktree"],
    switches: ["--json"], inline: SESSION,
  },
  "divergence candidate list": { values: SHORT_SESSION, switches: ["--json"], inline: SESSION },
  "plan init": { values: ["--slug", "--date", "--phases", "--research", "--cwd"], positionals: 1 },
  "state path": { values: ["--cwd"], switches: ["--json"] },
  "state sync": { values: ["--cwd"], switches: ["--dry-run"] },
  "state migrate": { values: ["--cwd"], switches: ["--apply"] },
  "devlog path": { values: ["--cwd"], switches: ["--json", "--explain"] },
  "scan record": {
    values: [...SESSION, "--contradictions", "--high", "--asked", "--answer", "--map", "--dim", "--known", "--unknown", "--confidence"],
    switches: ["--derive"], inline: SESSION,
  },
  "receipt test": { values: [...SESSION, "--generated"], inline: SESSION, command: true },
  "release init": { values: [...CANDIDATE, "--sha"] },
  "release receipt": { values: [...CANDIDATE, "--name", "--evidence", "--sha", "--status", "--reason"] },
  "release platform": { values: [...CANDIDATE, "--platform", "--sha", "--ci-run"], switches: ["--passed", "--failed"] },
  "release tests": { values: [...CANDIDATE, "--pass", "--fail", "--total", "--sha"] },
  "release inventory": { values: [...CANDIDATE, "--hash", "--skills", "--hooks", "--published-tests"] },
  "release classify": { values: ["--version"] },
  "release verify": { values: [...CANDIDATE, "--actual-inventory-hash"], switches: ["--json", "--allow-deferred"] },
};
const ORCHESTRATE           = { values: [...SESSION, "--attest", "--attest-file"], switches: ["--json"], inline: SESSION };
const ORCHESTRATE_VERBS = new Set(["i", "p", "a", "b", "c", "d", "status", "reset"]);

/** One sentence that names the refused argument, or null. */
export function verbFlagError(kind        , argv                   )                {
  if (kind === "orchestrate") {
    const verb = (argv[0] ?? "").toLowerCase();
    return ORCHESTRATE_VERBS.has(verb) ? refusal("orchestrate " + argv[0], argv.slice(1), ORCHESTRATE) : null;
  }
  const lower = (argv[0] ?? "").toLowerCase();
  const candidates                          = [[kind + " " + argv[0] + " " + argv[1], 2], [kind + " " + argv[0], 1], [kind + " " + lower, 1], [kind, 0]];
  for (const [name, count] of candidates) {
    if (Object.hasOwn(SPECS, name)) return refusal(name, argv.slice(count), SPECS[name]);
  }
  return null;
}

function refusal(name        , rest                   , spec          )                {
  const error = argvError(rest, spec);
  return error === null ? null : name + ": " + error + ". Nothing was written. Run cxc " + name.split(" ")[0] + " --help.";
}

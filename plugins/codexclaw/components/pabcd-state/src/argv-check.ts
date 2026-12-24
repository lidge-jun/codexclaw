/**
 * argv-check.ts: read --help and refuse unknown flags before a verb does anything.
 *
 * Verb parsers that skipped a token they did not know ran the command without it, so
 * "state sync --dryrun" synced and "plan init x --help" wrote a plan.
 */

/** What a verb accepts after its own words. */
export interface ArgvSpec {
  /** Flags followed by a value. */
  values?: readonly string[];
  /** Flags without a value. */
  switches?: readonly string[];
  /** Value flags that also take --flag=value. */
  inline?: readonly string[];
  /** How many positional arguments are allowed. Default 0. */
  positionals?: number;
  /** True when a bare -- starts a command that is not ours to read. */
  command?: boolean;
}

/** --help or -h anywhere before a bare --. */
export function wantsHelp(argv: readonly string[]): boolean {
  const end = argv.indexOf("--");
  return (end < 0 ? argv : argv.slice(0, end)).some((token) => token === "--help" || token === "-h");
}

/** The first argument the spec does not allow, as one sentence, or null. */
export function argvError(argv: readonly string[], spec: ArgvSpec): string | null {
  const values = spec.values ?? [];
  const switches = spec.switches ?? [];
  let positionals = 0;
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (token === "--" && spec.command) return null;
    if (switches.includes(token)) continue;
    if (values.includes(token)) {
      const value = argv[++i];
      if (value === undefined || values.includes(value) || switches.includes(value)) return token + " requires a value";
      continue;
    }
    if (token.startsWith("-")) {
      const eq = token.indexOf("=");
      const name = eq < 0 ? token : token.slice(0, eq);
      if (eq > 0 && spec.inline?.includes(name)) continue;
      if (eq > 0 && values.includes(name)) return "write " + name + " <value> instead of '" + token + "'";
      return "unknown flag '" + token + "'";
    }
    positionals += 1;
    if (positionals > (spec.positionals ?? 0)) return "unexpected argument '" + token + "'";
  }
  return null;
}

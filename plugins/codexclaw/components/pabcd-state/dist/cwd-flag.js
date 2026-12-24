/**
 * cwd-flag.ts: repeat the caller's --cwd in every command printed as advice.
 *
 * A session whose work lives outside the native directory is reached with --cwd only,
 * so a printed next step without the flag would be refused or address another tree.
 */

/** Quote a path for the shell the reader will paste it into. */
export function quotePath(path        , platform                  = process.platform)         {
  // Windows paths cannot contain a double quote, and their backslashes stay literal.
  // PowerShell expands $ and the backtick inside double quotes.
  if (platform === "win32" && /[$`]/.test(path)) return `'${path.replace(/'/g, "''")}'`;
  if (platform === "win32" || !/["$`\\!\n]/.test(path)) return `"${path}"`;
  return quoteArg(path);
}

/** POSIX single quoting for a value that may hold any character. */
export function quoteArg(value        )         {
  return `'${value.replace(/'/g, "'\\''")}'`;
}

/** Add --cwd to a printed cxc command. A receipt command takes it before the bare --. */
export function withCwd(command        , cwdFlag                    , platform                  = process.platform)         {
  if (cwdFlag === undefined) return command;
  return withFlag(command, `--cwd ${quotePath(cwdFlag, platform)}`);
}

export function withFlag(command        , flag        )         {
  const separator = command.startsWith("cxc receipt test") ? command.indexOf(" -- ") : -1;
  return separator < 0 ? `${command} ${flag}` : `${command.slice(0, separator)} ${flag}${command.slice(separator)}`;
}

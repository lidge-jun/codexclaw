"use strict";

/**
 * Refuse to publish when the release tag changed while the release job was running.
 *
 * The job checks the tag at its start and then may wait more than two hours for CI. This reads
 * the tag from origin again right before publishing. A tag push needs its tag to still point at
 * GITHUB_SHA. A dispatch creates the tag itself, so a tag that exists by now is refused.
 *
 * Usage (GitHub Actions): node .github/scripts/check-release-tag.cjs v1.2.3
 * Reads GITHUB_EVENT_NAME and GITHUB_SHA.
 */

const { execFileSync } = require("node:child_process");

/** The commit the tag points at on origin, or "" when there is no such tag. */
function remoteTagCommit(tag) {
  const ref = `refs/tags/${tag}`;
  const lines = execFileSync("git", ["ls-remote", "origin", ref, `${ref}^{}`], { encoding: "utf8" }).split("\n");
  const refs = new Map(lines.filter(Boolean).map((line) => line.split("\t").reverse()));
  return refs.get(`${ref}^{}`) || refs.get(ref) || ""; // an annotated tag lists its commit under ^{}
}

function problemWith({ tag, sha, event, commit }) {
  if (event === "push") {
    if (!commit) return `${tag} was deleted during this run`;
    return commit === sha ? "" : `${tag} now points at ${commit}, not ${sha}`;
  }
  return commit ? `${tag} was created at ${commit} during this run` : "";
}

function main() {
  const { GITHUB_EVENT_NAME: event, GITHUB_SHA: sha } = process.env;
  const tag = process.argv[2];
  if (!tag || !sha || !event) throw new Error("a tag argument, GITHUB_SHA and GITHUB_EVENT_NAME are required");
  let commit;
  try { commit = remoteTagCommit(tag); } catch (err) { throw new Error(`could not read ${tag} from origin (${err.message.split("\n")[0]})`); }
  const problem = problemWith({ tag, sha, event, commit });
  if (problem) throw new Error(problem);
  console.log(`${tag} is ${commit ? `still at ${commit}` : "still unused"}`);
}

try { main(); } catch (err) {
  console.log(`::error::${err.message}. Nothing was published.`);
  process.exitCode = 1;
}

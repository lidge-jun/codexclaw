#!/usr/bin/env node
import { readSync, realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { runDispatch } from "./fallback-dispatch.ts";

function main(): void {
  try {
    const buffer = Buffer.alloc(64 * 1024 + 1);
    let size = 0;
    for (;;) {
      const count = readSync(0, buffer, size, buffer.length - size, null);
      if (!count) break;
      size += count;
      if (size === buffer.length) throw new Error("dispatch input exceeds 64 KiB");
    }
    const raw = buffer.subarray(0, size).toString("utf8");
    process.stdout.write(JSON.stringify(runDispatch(process.cwd(), JSON.parse(raw))) + "\n");
  } catch (error) {
    process.stdout.write(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }) + "\n");
    process.exitCode = 1;
  }
}
if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) {
  // Remove in the release after the one that drops lifecycle hooks.
  if (process.argv[2] === "hook") process.exit(0);
  main();
}

#!/usr/bin/env bash
# Build a Vite project into one self-contained bundle.html. Run it from the project root.
set -euo pipefail

if [ ! -f package.json ] || [ ! -f index.html ] || [ ! -d node_modules/vite ]; then
  echo "Run this from the root of an installed Vite project (package.json, index.html, node_modules/vite)."
  exit 1
fi

[ -d node_modules/vite-plugin-singlefile ] || pnpm add -D vite-plugin-singlefile@^2

OUT="$PWD/node_modules/.bundle-artifact"
trap 'rm -rf "$OUT"' EXIT
OUT="$OUT" node --input-type=module - <<'NODE'
import { build } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";
await build({ plugins: [viteSingleFile()], build: { outDir: process.env.OUT, emptyOutDir: true } });
NODE
mv "$OUT/index.html" bundle.html
echo "Wrote bundle.html ($(wc -c < bundle.html | tr -d ' ') bytes). Files in public/ are not inlined."

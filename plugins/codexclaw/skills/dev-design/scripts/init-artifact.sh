#!/usr/bin/env bash
# Scaffold React 19 + TypeScript + Vite 8 + Tailwind CSS v4, ready for the shadcn CLI.
set -euo pipefail

if [ "${1:-}" = "" ]; then
  echo "Usage: bash scripts/init-artifact.sh <project-name>"
  exit 1
fi
PROJECT_NAME="$1"

node - <<'NODE'
const [major, minor] = process.versions.node.split(".").map(Number);
if (!(major > 22 || (major === 22 && minor >= 12) || (major === 20 && minor >= 19))) {
  console.error(`Node.js ${process.versions.node} detected. Vite 8 requires Node.js 20.19+ or 22.12+.`);
  process.exit(1);
}
NODE

if ! command -v pnpm >/dev/null 2>&1; then
  echo "pnpm not found. See https://pnpm.io/installation"
  exit 1
fi

pnpm create vite@9 "$PROJECT_NAME" --template react-ts --no-interactive
cd "$PROJECT_NAME"

# Majors that belong together: plugin-react 6 requires Vite 8.
pnpm add react@^19 react-dom@^19 clsx@^2 tailwind-merge@^3
pnpm add -D vite@^8 @vitejs/plugin-react@^6 tailwindcss@^4 @tailwindcss/vite@^4

cat > vite.config.ts <<'EOF'
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
});
EOF

# The "@/..." alias. The shadcn CLI reads it from tsconfig.json, the compiler from tsconfig.app.json.
node - <<'NODE'
const fs = require("node:fs");
for (const file of ["tsconfig.json", "tsconfig.app.json"]) {
  const raw = fs.readFileSync(file, "utf8").replace(/^\s*(\/\*.*\*\/|\/\/.*)\s*$/gm, "").replace(/,(\s*[}\]])/g, "$1");
  const config = JSON.parse(raw);
  config.compilerOptions = { ...config.compilerOptions, paths: { "@/*": ["./src/*"] } };
  fs.writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`);
}
NODE

mkdir -p src/lib
cat > src/lib/utils.ts <<'EOF'
import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
EOF

cat > src/index.css <<'EOF'
@import "tailwindcss";

@custom-variant dark (&:is(.dark *));

@theme inline {
  --color-background: var(--background);
  --color-foreground: var(--foreground);
  --color-surface: var(--surface);
  --color-border: var(--border);
  --color-muted: var(--muted);
}

/* Neutral placeholders. Replace them with the colors of the design record. */
:root {
  color-scheme: light;
  --background: oklch(0.985 0 0);
  --foreground: oklch(0.2 0 0);
  --surface: oklch(0.955 0 0);
  --border: oklch(0.86 0 0);
  --muted: oklch(0.47 0 0);
}

.dark {
  color-scheme: dark;
  --background: oklch(0.18 0 0);
  --foreground: oklch(0.95 0 0);
  --surface: oklch(0.24 0 0);
  --border: oklch(0.36 0 0);
  --muted: oklch(0.74 0 0);
}

body {
  min-width: 320px;
  min-height: 100dvh;
  background: var(--background);
  color: var(--foreground);
}

:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 3px;
}
EOF

# One list with its four states. It shows the wiring; the layout is yours to replace.
rm -f src/App.css src/assets/react.svg src/assets/vite.svg src/assets/hero.png
cat > src/App.tsx <<'EOF'
import { useEffect, useState } from "react";

type State = { status: "loading" } | { status: "error" } | { status: "ready"; items: string[] };

async function loadItems(): Promise<string[]> {
  return []; // replace with the real request
}

export default function App() {
  const [state, setState] = useState<State>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    loadItems().then(
      (items) => current && setState({ status: "ready", items }),
      () => current && setState({ status: "error" }),
    );
    return () => {
      current = false;
    };
  }, [attempt]);

  function retry() {
    setState({ status: "loading" });
    setAttempt(attempt + 1);
  }

  return (
    <main className="mx-auto max-w-3xl px-5 py-10">
      <h1 className="text-3xl font-semibold">Items</h1>
      <div className="mt-6" aria-live="polite">
        {state.status === "loading" && <p className="text-muted">Loading items</p>}
        {state.status === "error" && (
          <p>
            The items did not load.{" "}
            <button type="button" className="min-h-11 rounded-md border border-border px-4 font-medium" onClick={retry}>
              Load again
            </button>
          </p>
        )}
        {state.status === "ready" && state.items.length === 0 && <p className="text-muted">No items yet. Add the first one to see it here.</p>}
        {state.status === "ready" && state.items.length > 0 && (
          <ul className="divide-y divide-border">
            {state.items.map((item) => (
              <li key={item} className="py-3">{item}</li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
EOF

cat > components.json <<'EOF'
{
  "$schema": "https://ui.shadcn.com/schema.json",
  "style": "new-york",
  "rsc": false,
  "tsx": true,
  "tailwind": { "config": "", "css": "src/index.css", "baseColor": "neutral", "cssVariables": true },
  "aliases": {
    "components": "@/components",
    "utils": "@/lib/utils",
    "ui": "@/components/ui",
    "lib": "@/lib",
    "hooks": "@/hooks"
  },
  "iconLibrary": "lucide"
}
EOF

echo "Done. Next: cd $PROJECT_NAME && pnpm dev"

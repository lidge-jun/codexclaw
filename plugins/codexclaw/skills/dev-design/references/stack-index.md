# Stack index

Read the installed major version first, from the lockfile or `npm ls <package> --depth=0`. Then open one row.
Follow the conventions of that version. Do not upgrade a major version unless the task asks for it.

| Project | File | Decided by version |
|---|---|---|
| React on the web | [react](stacks/react.md) | React 18 or 19, Tailwind 3 or 4, React Compiler |
| Next.js | [nextjs](stacks/nextjs.md), then react | 14, 15 or 16: caching, proxy, images |
| Svelte, SvelteKit | [svelte](stacks/svelte.md) | Svelte 4 or 5, Kit 2 or 3 |
| Astro | [astro](stacks/astro.md) | 5, 6 or 7 |
| HTML, CSS and JavaScript only | [vanilla](stacks/vanilla.md) | None |
| React Native, Flutter, Kotlin, Swift | [mobile-native](stacks/mobile-native.md) | SDK and toolchain |

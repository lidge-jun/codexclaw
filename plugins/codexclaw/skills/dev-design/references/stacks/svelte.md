# Svelte and SvelteKit

Run `npm ls svelte @sveltejs/kit vite --depth=0` first.

## 1. What the version changes

| Topic | SvelteKit 2 | SvelteKit 3 |
|---|---|---|
| Configuration | `svelte.config.js` (from 2.62 also `vite.config`) | Options of `sveltekit({...})` in `vite.config.ts`. `svelte.config.js` is not supported |
| Library alias | `$lib/foo` | `#lib/foo.js`, declared in `imports` of `package.json`, with the file extension |
| Page state | `$app/state` from 2.12, `$app/stores` before | `$app/state` only |
| Environment info | `$app/environment` | `$app/env` |
| Environment variables | `$env/static/*`, `$env/dynamic/*` | `$app/env/private`, `$app/env/public`. `$env/*` is deprecated |
| JSON response | `json(data)` | `Response.json(data)` |
| Enhanced form | `<form use:enhance>` | From 3.7 `<form {@attach enhance()}>`, before that `use:enhance` |
| Minimum | Node 18 | Node 22.17, Svelte 5.57.1, Vite 8.0.12, TypeScript 6 |

Svelte 4 projects use `export let`, `$:`, slots and `on:click`. Keep that style unless you migrate the component.
Svelte 5 accepts it too, but one component cannot mix runes with `export let` or `$:`.

## 2. Svelte 5 components

```svelte
<script lang="ts">
  import type { Snippet } from 'svelte';
  let { title, onsave, children }: { title: string; onsave: (n: number) => void; children?: Snippet } = $props();
  let count = $state(0);
  let doubled = $derived(count * 2);
</script>

<h2>{title}</h2>
<button onclick={() => count++}>{count} (double {doubled})</button>
<button onclick={() => onsave(count)}>Save</button>
{@render children?.()}
```

- Compute with `$derived`. Use `$effect` only to reach something outside Svelte, and return a cleanup function.
- Debug with `$inspect`. It is removed from production builds.
- Snippets and `{@render}` replace slots. Callback props replace `createEventDispatcher`.
- A dynamic component is a capitalized variable, `<Current />`. `<svelte:component>` is only for legacy mode.
- For DOM behavior, use `{@attach ...}` from 5.29. `use:` actions still work and are deprecated in current Svelte.
- Shared reactive state goes in a `.svelte.ts` file. On the server, module state is shared between users, so
  keep per-user state in `locals`, `load` data or context.
- Give every `{#each}` over changing data a key: `{#each items as item (item.id)}`.
- Use `svelte/transition` and `animate:flip` for enter, exit and reorder. Set the duration to 0 when
  `prefersReducedMotion.current` from `svelte/motion` is true.

## 3. Routes

| File | Runs | Use |
|---|---|---|
| `+page.server.ts`, `+layout.server.ts` | Server | Database, secrets, session, form actions |
| `+page.ts`, `+layout.ts` | Server, then browser | Public data |
| `+server.ts` | Server | HTTP endpoint |
| `+error.svelte` | Both | Error page |

```ts
// src/routes/posts/+page.server.ts
import { fail, redirect } from '@sveltejs/kit';
import type { Actions } from './$types';

export const actions: Actions = {
  create: async ({ request, locals }) => {
    if (!locals.user) redirect(303, '/login');
    const title = String((await request.formData()).get('title') ?? '').trim();
    if (!title) return fail(400, { title, missing: true });
    await locals.db.createPost({ title, authorId: locals.user.id });
    redirect(303, '/posts');
  }
};
```

```svelte
<script lang="ts">
  import { enhance } from '$app/forms';
  import type { PageProps } from './$types';
  let { form }: PageProps = $props();
</script>

<form method="POST" action="?/create" {@attach enhance()}> <!-- before Kit 3.7: use:enhance -->
  <label>Title <input name="title" value={form?.title ?? ''} aria-invalid={form?.missing} aria-describedby="title-error" /></label>
  <p id="title-error">{form?.missing ? 'Enter a title.' : ''}</p>
  <button>Create</button>
</form>
```

- Change data with form actions. They work without JavaScript.
- Check the session in each action and each server `load` that needs it. A layout `load` does not protect the
  pages under it, because it may not run again on navigation.

Adapters: `auto` detects the host. Otherwise choose `node`, `bun`, `static`, `vercel`, `netlify` or `cloudflare`.
`npx sv add sveltekit-adapter` installs one and updates the configuration.

## 4. Migrate, only when asked

Commit first, run one migration at a time, then search for the comments it leaves.

```sh
npx sv migrate svelte-5      # Svelte 4 to 5
npx sv migrate sveltekit-3   # from the latest 2.x
```

## 5. Verify

`npx sv check` reports 0 errors, tests and `vite build` pass. Submit each form with JavaScript off and on.

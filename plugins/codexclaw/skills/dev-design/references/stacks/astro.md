# Astro

Run `npm ls astro --depth=0` first.

## 1. What the version changes

| Topic | 5 | 6 | 7 |
|---|---|---|---|
| Node | 18 or 20 | 22 or later | 22 or later |
| `z` for schemas | from `astro:content` | from `astro/zod` (Zod 4) | from `astro/zod` (Zod 4) |
| Markdown | remark and rehype | remark and rehype | Sätteri. For remark or rehype plugins, install `@astrojs/markdown-remark` and set `markdown.processor: unified()` |
| Unclosed tags in `.astro` | Tolerated | Tolerated | Build error |
| Line break between inline elements | Keeps a space | Keeps a space | Removed, as in JSX. Write `{' '}` |
| Vite | 6 | 7 | 8 |

Content collections live in `src/content.config.ts` from version 5, and each needs a `loader`.

## 2. Islands

A component renders to HTML with no JavaScript unless it has a `client:*` directive.

| Directive | Loads | Use |
|---|---|---|
| none | Never | Content, layout, plain links |
| `client:load` | At once | Interactive and needed in the first view |
| `client:idle` | When the browser is idle | Interactive soon, not urgent |
| `client:visible` | On entering the viewport | Anything further down |
| `client:media="(...)"` | When the query matches | Mobile menu |
| `client:only="react"` | At once, no server HTML | Component that cannot render on the server. Add a `slot="fallback"` |

- `.astro` components take no directive. For small behavior, use a `<script>` or a custom element in the
  component. Use a framework component for real state.
- Keep to one UI framework. Each one adds its runtime to pages that hydrate it.
- Hydrated props are serialized. Plain objects, arrays, dates, maps, sets and URLs work. Functions do not.
- Islands do not share context. Share state through a small store such as `nanostores`.
- `server:defer` renders one slow or personal part later, inside a static page. It needs an adapter.

## 3. Content

```ts
// src/content.config.ts
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod'; // Astro 5: import { defineCollection, z } from 'astro:content'

const blog = defineCollection({
  loader: glob({ pattern: '**/*.{md,mdx}', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    pubDate: z.coerce.date(),
    draft: z.boolean().default(false),
  }),
});

export const collections = { blog };
```

```astro
---
// src/pages/blog/[slug].astro
import { getCollection, render } from 'astro:content';

export async function getStaticPaths() {
  const posts = await getCollection('blog', ({ data }) => !data.draft);
  return posts.map((post) => ({ params: { slug: post.id }, props: { post } }));
}

const { post } = Astro.props;
const { Content } = await render(post);
---
<article>
  <h1>{post.data.title}</h1>
  <time datetime={post.data.pubDate.toISOString()}>{post.data.pubDate.toLocaleDateString('en')}</time>
  <Content />
</article>
```

An `id` that contains a slash needs a rest route, `[...slug].astro`. Use `<Image>` from `astro:assets` for local
images.

## 4. Static or on demand

Pages are static by default. For a page that depends on the request, add an adapter with
`npx astro add node` (or `vercel`, `netlify`, `cloudflare`) and put this in the page:

```astro
---
export const prerender = false;
const user = await getUser(Astro.cookies.get('session')?.value);
if (!user) return Astro.redirect('/login');
---
```

Set `output: 'server'` only when most pages need it. Then mark static pages with `prerender = true`.

## 5. Verify

`npx astro check` and `npx astro build` pass. In `npx astro preview`, turn JavaScript off: content and links
still work. The network panel shows scripts only for islands you marked.

# Next.js (App Router)

Read [react](react.md) as well. Check `npm ls next` first. If the project uses `pages/`, keep it there.

## 1. What the version changes

| Topic | 14 | 15 | 16 |
|---|---|---|---|
| `params`, `searchParams`, `cookies()`, `headers()` | Synchronous | Promise. Synchronous access still works | Promise only |
| `fetch` cache | On by default | Off by default | Off by default |
| Cache API | `unstable_cache`, `revalidateTag(tag)` | Same | `'use cache'` with `cacheComponents: true`, `revalidateTag(tag, 'max')`, `updateTag(tag)` |
| Request interception | `middleware.ts` | `middleware.ts` | `proxy.ts`, Node.js runtime. Setting `runtime` there throws. Keep `middleware.ts` only for the Edge runtime |
| Hero image | `priority` | `priority` | `loading="eager"`, or `preload` for a known largest image |
| `images.qualities` | Any | Any | Only 75 unless listed |
| Lint | `next lint` | `next lint` | Removed. Run ESLint or Biome directly |
| Bundler | webpack | webpack | Turbopack |

`await params` also works on 14, so new code can always await. To upgrade, run
`npx @next/codemod@canary upgrade latest` and then the async request API codemod.

## 2. Pages and data

```tsx
// app/products/[id]/page.tsx
import { notFound } from 'next/navigation';
import { getProduct } from '@/lib/products';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props) {
  const product = await getProduct((await params).id);
  return { title: product?.name ?? 'Not found' };
}

export default async function ProductPage({ params }: Props) {
  const product = await getProduct((await params).id);
  if (!product) notFound();
  return <h1>{product.name}</h1>;
}
```

- Read the database in the Server Component. Do not call your own route handler over HTTP.
- Wrap a repeated database read in React `cache()`, so metadata and page share one query.
- `loading.tsx`, `error.tsx` (a Client Component) and `not-found.tsx` are the route's states.
- On 16 with `cacheComponents`, mark what may be shared and wrap the rest in `<Suspense>`:

```tsx
import { cacheLife, cacheTag } from 'next/cache';

export async function getPosts() {
  'use cache';
  cacheLife('hours');
  cacheTag('posts');
  return db.posts.list();
}
```

Never cache per-user data without the user in the cache key.

## 3. Server Actions

Anyone can call a Server Action with any input. Check the session and validate inside each one.

```tsx
'use server';
import { updateTag } from 'next/cache'; // 15 and earlier: revalidateTag(tag)

export async function createPost(formData: FormData) {
  const user = await requireUser();
  const input = postSchema.parse({ title: formData.get('title') });
  await db.posts.create({ ...input, authorId: user.id });
  updateTag('posts');
}
```

A redirect in proxy or middleware is a convenience. It does not replace the check next to the data.

## 4. Images

```tsx
<Image src="/hero.jpg" alt="Desk with the open planner" width={1200} height={600} loading="eager" fetchPriority="high" />
<div className="relative aspect-video">
  <Image src="/product.jpg" alt="Planner cover" fill sizes="(max-width: 768px) 100vw, 50vw" className="object-cover" />
</div>
```

- Every `fill` or responsive image needs `sizes`.
- Allow remote hosts in `images.remotePatterns`. On 16, a local image with a query string also needs
  `images.localPatterns` with `search`.
- `experimental.optimizePackageImports` is only for packages outside the built-in list. `lucide-react` is on it.

## 5. Verify

Run the type check, lint and `next build`. The route table shows each page as static or dynamic, as you
intended. Then start the production build and open the loading, error and not-found states.

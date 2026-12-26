# Motion

Read when adding, changing or reviewing animation. For anything tied to scrolling, read
[scroll interaction](scroll-interaction.md) as well. It owns the guards. Support status is in
[platform 2026](platform-2026.md).

## 1. Decide by how often it happens

Name the job first: feedback, a state change, where something came from, or a planned story moment. On a
working screen, motion without a job goes. On a persuading page ask first what the verb of the direction
looks like in motion, and decide after you have seen it.

| How often the user sees it | Examples | Default |
|---|---|---|
| Constantly, or started by a key | typing, shortcuts, command palette, table sorting | None |
| Many times a day | hover, press, menu, select, tab | Color, opacity or a small transform, 100-150 ms |
| Now and then | dialog, drawer, toast, reorder | 150-250 ms, exit shorter than enter |
| Once or rarely | first run, success, landing hero | Up to about 600 ms, one planned moment |

The times are starting points. Large surfaces take longer than small ones. The user must never wait for
an animation before acting.

### Limits by surface (FE-MOTION-BUCKET-01, DEFAULT)

| Bucket | Surfaces | Scroll-driven motion |
|---|---|---|
| TOOL | dashboard, admin, finance, public service, developer tool, sign-in, payment | None. Feedback and state changes only |
| APP | signed-in consumer, education and community screens | None. Feedback and state changes only |
| LANDING | landing, campaign, editorial, portfolio, marketing page of any product | As the story asks. Starting value in 2026: one big moment, the rest quiet |
| EXPERIENCE | interactive story, award entry, microsite | Continuous, if each scene advances the story and the content is reachable without precise scrolling |

Games and interactive art set their own limits. The same reveal repeated on every section counts as one
moment. A sticky-header shadow, scroll shadows and form progress are state and are allowed everywhere.

### Match the record (FE-MOTION-HONESTY-01, DEFAULT)

Scroll the built page from top to bottom and list each distinct motion. Every motion in the design
record is on the page, and every motion on the page is in the record. Fix the side that is wrong.

## 2. Build rules

- Pick the first tool that does the job: CSS transition, CSS keyframes, View Transitions, the project's
  own library, a new library.
- Use transitions for anything the user can reverse midway, such as hover, menus and drawers. They
  continue from the current position. Keyframes restart.
- Animate `transform` and `opacity`. Use `clip-path` or a small `filter` only after profiling. Do not
  animate `width`, `height`, `top` or `left`.
- List the properties. Never write `transition: all` or `transition-all`.
- Enter with ease-out, for example `cubic-bezier(.16, 1, .3, 1)`. Use `linear` for scroll-linked motion.
- The resting style is the visible one. Put hidden values in `from` or `@starting-style`.
- Wrap movement in `@media (prefers-reduced-motion: no-preference)`. Under `reduce`, a short color or
  opacity change may stay.
- In JavaScript, check the same query before setup and bind no scroll or pointer listeners under `reduce`.
- Pause loops offscreen. Give any automatic motion longer than 5 s a pause control (WCAG 2.2.2).
- Set `will-change` just before a heavy animation and remove it afterwards.

## 3. Recipes: interface

### Press and hover

```css
.button { transition: background-color .12s ease-out, transform .12s ease-out; }
@media (prefers-reduced-motion: no-preference) { .button:active { transform: scale(.97); } }
@media (hover: hover) and (pointer: fine) { .button:hover { background-color: var(--hover); } }
```

### Dialog

```css
dialog {
  opacity: 0;
  transition: opacity .15s ease-out, transform .15s ease-out,
    display .15s allow-discrete, overlay .15s allow-discrete;
}
dialog[open] { opacity: 1; transition-duration: .2s; }
@starting-style { dialog[open] { opacity: 0; } }
@media (prefers-reduced-motion: no-preference) {
  dialog { transform: translateY(8px); }
  dialog[open] { transform: none; }
  @starting-style { dialog[open] { transform: translateY(8px); } }
}
```

Only Chromium supports `overlay`, so the exit can be cut short elsewhere. Accept that. Menus use the popover
recipe in [platform 2026](platform-2026.md#recipes).

### Entrance on load

```css
@keyframes enter { from { opacity: 0; translate: 0 12px; } }
@media (prefers-reduced-motion: no-preference) {
  .enter { animation: enter .5s cubic-bezier(.16, 1, .3, 1) both; animation-delay: calc(var(--i, 0) * 60ms); }
}
```

Use it on one group with at most about 5 steps. Do not delay the largest image or the main heading.

### Card to detail

```js
function morph(from, update, getTarget) {
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    update(); return;
  }
  from.style.viewTransitionName = 'hero-media';
  const transition = document.startViewTransition(() => {
    from.style.viewTransitionName = '';
    update();
    getTarget().style.viewTransitionName = 'hero-media';
  });
  transition.finished.finally(() => { getTarget().style.viewTransitionName = ''; });
}
```

A name must be unique on the page at each snapshot. `update` changes the DOM synchronously. Move focus to
the detail heading afterwards, and make Back work.

### React lists and layout

Use the library the project has. Current Motion is the `motion` package, imported from `motion/react`.
Older projects have `framer-motion`. Do not install both.

```tsx
'use client';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';

export function Items({ items }: { items: { id: string; name: string }[] }) {
  return (
    <MotionConfig reducedMotion="user">
      <ul>
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <motion.li key={item.id} layout initial={{ opacity: 0 }} animate={{ opacity: 1 }}
              exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
              {item.name}
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
    </MotionConfig>
  );
}
```

Keep pointer and scroll values in `useMotionValue` and `useTransform`, because state would render on every
frame. Do not let GSAP and Motion animate the same element.

### Pointer follow

For landing and expressive pages only. Use one listener for the group and keep the pull under 12 px.

```js
const cluster = document.querySelector('.chip-cluster');
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  let frame = 0, x = 0, y = 0;
  cluster.addEventListener('pointermove', (event) => {
    x = event.clientX; y = event.clientY;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      const box = cluster.getBoundingClientRect();
      cluster.style.setProperty('--px', ((x - box.left) / box.width - .5).toFixed(3));
      cluster.style.setProperty('--py', ((y - box.top) / box.height - .5).toFixed(3));
    });
  });
  cluster.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame); frame = 0;
    cluster.style.setProperty('--px', 0); cluster.style.setProperty('--py', 0);
  });
}
```

```css
.chip { transition: transform .2s ease-out;
  transform: translate(calc(var(--px, 0) * var(--pull, 12px)), calc(var(--py, 0) * var(--pull, 12px))); }
```

## 4. Recipes: scroll (LANDING and EXPERIENCE)

| Need | Use |
|---|---|
| Reveal or progress | The guarded recipe in [scroll interaction](scroll-interaction.md#visible-base-state-fe-scroll-base-01-strict) |
| Browse cards sideways | Native rail below |
| Cards that stack | `position: sticky` with `top: calc(24px + var(--i) * 18px)`. No script |
| Wipe, line drawing, growing circle | Scroll-linked CSS below |
| 3-6 steps beside a held visual | [Pinned stage](scroll-interaction.md#pinned-stage). GSAP timeline below only if scenes must overlap |
| Product turning frame by frame | Frame sequence below |

### Native rail

```css
.rail { display: flex; gap: 24px; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: x mandatory; }
.rail > * { flex: 0 0 min(82vw, 420px); scroll-snap-align: start; }
```

Add previous and next buttons, and let part of the next card show.

### Scroll-linked CSS

```css
@property --r { syntax: '<percentage>'; inherits: false; initial-value: 100%; }
@keyframes wipe { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0); } }
@keyframes draw { from { stroke-dashoffset: 1; } }
@keyframes portal { from { --r: 8%; } }
.route { stroke-dasharray: 1; }                      /* <path class="route" pathLength="1"> */
.portal { clip-path: circle(var(--r) at 50% 50%); }  /* 100% covers the corners */
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .wipe, .route, .portal { animation: wipe linear both; animation-timeline: view(); animation-range: entry 20% cover 45%; }
    .route { animation-name: draw; }
    .portal { animation-name: portal; }
  }
}
```

Without `@property` the circle jumps instead of growing. Keep the headline as one text node.

### GSAP pinned master timeline

One timeline with one ScrollTrigger. `gsap.matchMedia()` replaces the deprecated `ScrollTrigger.matchMedia()`
and reverts everything when the query stops matching.

```js
gsap.registerPlugin(ScrollTrigger);
const media = gsap.matchMedia();
media.add('(min-width: 721px) and (min-height: 601px) and (prefers-reduced-motion: no-preference)', () => {
  gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: { trigger: '.story', start: 'top top', end: '+=200%', pin: true, scrub: true },
  })
    .to('.s1', { autoAlpha: 0, scale: .94 })
    .from('.s2', { autoAlpha: 0, scale: 1.04 }, '<');
});
```

- Stack the scenes with CSS only inside the same media query, so all of them stay readable elsewhere.
- For a zoom, scale a small element or an SVG. A large scaled bitmap can exhaust memory on phones.
- In React, call this inside `useGSAP(() => { ... }, { scope })` from `@gsap/react`, which cleans up on unmount.

### Frame Sequence Format Guide

Use WebP frames in a canvas, sized separately for phone and desktop. Use a poster (`<picture>`, AVIF then
WebP) before loading, under reduced motion and without JavaScript. Setting `video.currentTime` from scroll
is lighter but not frame-exact.

```sh
mkdir -p frames && ffmpeg -i motion.mp4 -vf "fps=24,scale=1440:-2" frames/%04d.png
for f in frames/*.png; do cwebp -quiet -q 80 "$f" -o "${f%.png}.webp" && rm "$f"; done
```

This avoids `-c:v libwebp`, which some ffmpeg builds lack, including Homebrew's.

```js
function frameSequence(section, canvas, count, url) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;  // the poster stays
  const context = canvas.getContext('2d'), frames = [];
  let queued = 0, shown = -1;
  const draw = () => {
    queued = 0;
    const travel = section.offsetHeight - innerHeight;
    const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / travel));
    const index = Math.round(progress * (count - 1)), image = frames[index];
    if (index === shown || !image?.complete || !image.naturalWidth) return;
    shown = index;
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    canvas.classList.add('ready');  // CSS shows the canvas over the poster
  };
  const request = () => { queued ||= requestAnimationFrame(draw); };
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    for (let i = 0; i < count; i++) {
      frames[i] = new Image(); frames[i].onload = request; frames[i].src = url(i + 1);
    }
    addEventListener('scroll', request, { passive: true });
  }, { rootMargin: '100% 0px' }).observe(section);
}
```

## 5. Video

Use a real clip when the subject itself has to move. Budget and loading rules are FE-MEDIA-BUDGET-01 in
[performance budget](performance-budget.md). A background loop is
`<video muted loop playsinline preload="none" poster="...">`. Start it with an IntersectionObserver, pause it
offscreen, offer a pause button, and never start it under reduced motion.

**Generate.** Make a still first, then animate it. Describe the camera, the subject's movement and the last
frame. Check the current flags with `ima2 video --help`.

```sh
ima2 gen "<still, in detail>" --quality high --size 1792x1024 -o still.png
ima2 video "<camera, movement, ending frame>" --ref still.png --duration 5 --resolution 720p -o motion.mp4
```

Without a video tool, look for another way to make it: rendered frames from code or 3D, layers cut from
the still, footage the owner has, another agent with the tool. Name the technique you used in the report.

**Cut out.** For a character that moves over the page, generate it in place on a flat color, then key it:

```sh
ffmpeg -i clip.mp4 -vf "colorkey=0xFFFFFF:0.12:0.08,format=yuva420p" -c:v libvpx-vp9 -b:v 0 -crf 34 -an clip.webm
ffmpeg -i clip.mp4 -vf "colorkey=0xFFFFFF:0.12:0.08,format=bgra" -c:v hevc_videotoolbox -alpha_quality 0.75 -tag:v hvc1 -an clip-hevc.mp4  # macOS
ffmpeg -c:v libvpx-vp9 -i clip.webm -frames:v 1 clip-poster.png  # this decoder keeps the alpha
```

Serve the HEVC file to Safari and the WebM file to other browsers. Check for an opaque box in both. Set
`pointer-events: none` and keep it off text and controls.

## 6. Verify

1. Capture the start, the middle and the end. The middle frame proves that it moved.
2. Reverse it halfway: leave the hover, press Esc, click twice. Nothing jumps or gets stuck.
3. Emulate reduced motion and reload. All content is visible and nothing travels.
4. Turn JavaScript off and reload. All content is still readable.
5. Run `node <skill>/scripts/ui-lint.mjs --render <page.html>` and clear FE-SCROLL-BASE-01.
6. Record a performance trace at 4x CPU slowdown on a phone-size viewport. No long task comes from the
   animation. Report browsers you did not open as not run.

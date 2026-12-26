# Motion

Read when adding, changing or reviewing animation. For anything tied to scrolling, read
[scroll interaction](scroll-interaction.md) as well. It owns the guards. Support status is in
[platform 2026](platform-2026.md).

## 1. Decide by how often it happens

Name the job first: feedback, a state change, where something came from, or a planned story moment. On a
working screen, motion without a job goes. On a persuading page the shot list says what changes and what
holds still, and it is written before this file is opened. The recipes here serve it and are no suggestions.

| How often the user sees it | Examples | Default |
|---|---|---|
| Constantly, or started by a key | typing, shortcuts, command palette, table sorting | None |
| Many times a day | hover, press, menu, select, tab | Color, opacity or a small transform, 100-150 ms |
| Now and then | dialog, drawer, toast, reorder | 150-250 ms, exit shorter than enter |
| Once or rarely | first run, success, the opening of a page | Up to about 600 ms if it plays by itself |

The times are starting points. Large surfaces take longer than small ones. The user must never wait for
an animation before acting.

### Limits by surface (FE-MOTION-BUCKET-01, DEFAULT)

| Bucket | Surfaces | Scroll-driven motion |
|---|---|---|
| TOOL | dashboard, admin, finance, public-service form, developer tool, sign-in, payment step | None. Feedback and state changes only |
| APP | signed-in consumer, education and community screens | None. Feedback and state changes only |
| LANDING | landing, campaign, editorial, portfolio, marketing page of any product | As the shot list says |
| EXPERIENCE | interactive story, microsite | Continuous, if each scene advances the story and the content is reachable without precise scrolling |

Games and interactive art set their own limits. A sticky-header shadow, scroll shadows and form progress are state and are allowed everywhere.

### Match the record (FE-MOTION-HONESTY-01, DEFAULT)

Scroll the built page from top to bottom and list each distinct motion. Every motion in the design
record is on the page, and every motion on the page is in the record. Fix the side that is wrong.

## 2. Build rules

- For interface motion pick the first tool that does the job: CSS transition, CSS keyframes, View
  Transitions, the project's own library, a new library. A shot of a persuading page takes the tool that
  makes its change best.
- Use transitions for anything the user can reverse midway, such as hover, menus and drawers. They
  continue from the current position. Keyframes restart.
- Animate `transform` and `opacity`. Use `clip-path` or a small `filter` only after profiling. Do not
  animate `width`, `height`, `top` or `left`.
- List the properties. Never write `transition: all` or `transition-all`.
- Enter with ease-out, for example `cubic-bezier(.16, 1, .3, 1)`. Use `linear` for scroll-linked motion,
  except where a subject changes its side or size between two shots.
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
@keyframes enter { from { /* the state before */ } }
@media (prefers-reduced-motion: no-preference) { .enter { animation: enter .5s ease-out both; } }
```

The resting style is the finished one. Do not delay the largest image or the main heading.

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

### Following the pointer

For landing and expressive pages. The fragment gives the position from -0.5 to 0.5, and the direction says what
answers to it. Reset both values on `pointerleave`, and give touch and keyboard users the same content.

```js
if (matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)').matches) {
  let frame = 0, last;
  area.addEventListener('pointermove', (event) => {
    last = event;
    frame ||= requestAnimationFrame(() => {
      frame = 0;
      const box = area.getBoundingClientRect();
      area.style.setProperty('--px', (last.clientX - box.left) / box.width - .5);
      area.style.setProperty('--py', (last.clientY - box.top) / box.height - .5);
    });
  });
}
```

### Native rail

```css
.rail { display: flex; gap: 24px; overflow-x: auto; overscroll-behavior-inline: contain; scroll-snap-type: x mandatory; }
.rail > * { flex: 0 0 min(82vw, 420px); scroll-snap-align: start; }
```

Add previous and next buttons, and let part of the next card show.

## 4. Scroll (LANDING and EXPERIENCE)

Techniques by need are in [scroll interaction](scroll-interaction.md#techniques-by-need). Here are only the parts
that go wrong.

- A custom property jumps instead of changing smoothly until `@property` registers its type.
- `pathLength="1"` on an SVG path makes its length 1, so `stroke-dashoffset: 1` with `stroke-dasharray: 1` hides
  all of it at any size.
- A circle in `clip-path` covers the corners at 100%.
- Text that changes stays one text node, so that it is read once and as a whole.

### GSAP timeline

One timeline with one ScrollTrigger. `gsap.matchMedia()` replaces the deprecated `ScrollTrigger.matchMedia()`
and reverts everything when the query stops matching.

```js
gsap.registerPlugin(ScrollTrigger);
gsap.matchMedia().add('(min-height: 601px) and (prefers-reduced-motion: no-preference)', () => {
  const timeline = gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: scene, scrub: true } });
  timeline.from(part, { /* state A of the shot */ });
});
```

- `pin: true` holds the scene. Add it only if the shot list says that something stays, with an `end` from the
  numbers in scroll interaction and a visible link past the scene.
- Stack scenes with CSS only inside the same media query, so all of them stay readable elsewhere.
- Call `ScrollTrigger.refresh()` after images and fonts load.
- A zoom ends on detail that was not there before, so it needs a new state and no larger bitmap. A large scaled
  bitmap can also exhaust memory on phones.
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
const travel = Math.max(1, section.offsetHeight - innerHeight);  // the section is taller than the window
const progress = Math.min(1, Math.max(0, -section.getBoundingClientRect().top / travel));
const image = frames[Math.round(progress * (frames.length - 1))];
if (image?.complete && image.naturalWidth) {
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  canvas.classList.add('ready');  // only now does CSS show the canvas over the poster
}
```

- Run it from one passive scroll listener that requests one animation frame, and again when a frame has loaded.
- Start loading the frames with an IntersectionObserver, one window before the section arrives.
- Under reduced motion load nothing and bind nothing. The poster stays.

### Live 3D

Live 3D suits a subject that the visitor turns, or light that has to answer. Rendered frames suit heavy material
and light. Both take the same `progress` as above, for a frame or for the camera and the parts.

- Model it in Blender or in code, export compressed glTF, and draw it with the project's 3D library or three.js. Check
  it at the size and distance of each shot.
- The canvas is `position: sticky` in a section taller than the window, which gives the travel for `progress`.
- The poster is a still of the same scene. It stays under reduced motion, without WebGL and until the first
  frame is drawn.
- Draw only when `progress` or the visitor's input changes and the scene is near the viewport. Cap the pixel
  ratio at 2.
- Words, labels and controls stay HTML.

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
5. If the user agrees to a second browser, run `node <skill>/scripts/ui-lint.mjs --render <page.html>` and clear
   FE-SCROLL-BASE-01. Otherwise steps 3 and 4 in the host's browser show it.
6. Record a performance trace at 4x CPU slowdown on a phone-size viewport. No long task comes from the
   animation. Report browsers you did not open as not run.

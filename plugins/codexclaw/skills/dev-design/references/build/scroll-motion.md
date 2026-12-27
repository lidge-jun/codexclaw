# One subject through the scenes

Open this with the shot list written, when the subject stands in another place in the next shot, or holds its place while the
rest goes by. The list decides. This file says how it is done and what goes wrong. It holds no look, and a page needs none of it
if the list has no such shot. Base state, guards and support are in [scroll interaction](scroll-interaction.md).

## Why it fails

- **A new picture in every section.** The subject ends with its section and another picture of it begins. Nothing went on.
- **One window that is held for the whole page.** Things change inside it, and the subject stands in the same place with the
  words in the same column. That is one composition, however much happens in it.
- **Positions typed as numbers.** They fit one window and break in the next.

So each shot is laid out first as a finished screen of its own, with its own ground, words and a **slot**: the place, size and
angle of the subject in that shot. In the slot stands a finished picture of the subject in the state of this shot. That page is
complete on a phone, with reduced motion and without script. Only then does one real element take over from the pictures and go
from slot to slot.

## Hold it inside one shot

The browser does this without script. The subject stays, words and ground go by, and it ends with the section.

```css
.long-shot { min-height: 220svh; }   /* the length of the hold. svh does not jump with the address bar of a phone */
.long-shot .held { position: sticky; top: 0; height: 100svh; }
```

- `overflow: hidden`, `auto` or `scroll` on any element around it ends the hold. Use `overflow: clip`.
- In a grid or flex row the held child needs `align-self: start`, or it is as tall as the row and has nowhere to stay.
- Words that go by get a place beside the held subject, or a layer above it. On a phone they come after it.
- To hold the subject alone, only the subject is sticky. A held window with everything in it is a slide show.

## Let it travel from shot to shot

```html
<main class="film">
  <div class="subject" data-subject aria-hidden="true"><!-- picture, canvas or drawing, once --></div>
  <section class="shot"><div data-slot><img alt="..." src="first-state.avif"></div><div class="words">...</div></section>
  <section class="shot"><div data-slot data-turn="-24"><img alt="..." src="second-state.avif"></div><div class="words">...</div></section>
</main>
```

Place and size every slot with the layout of its own section, in another place for each shot. Sections are at least one window
high, each has one slot, and no slot stands inside a sticky element. Then:

```css
.film { position: relative; isolation: isolate; overflow: clip; }
.subject { display: none; }
.travels > .subject {
  display: block; position: absolute; left: 0; top: 0; z-index: 1;
  pointer-events: none; will-change: translate, transform;
}
.travels [data-slot] > * { opacity: 0; }  /* unseen, but its alt text is still read */
.words { position: relative; z-index: 2; }
.words.behind { z-index: 0; }
```

```js
// Where the subject stands at which scroll position. No page needed, so it can be tested.
// slots, in px of the film: x, y middle of the slot, w and h its size, turn, mid and end: middle and lower edge of its section
function path(slots, top, height, max) {
  const clamp = (v, low, high) => Math.min(high, Math.max(low, v));
  const at = slots.map((s) => {
    const edge = Math.min(0.15, s.h / 2 / height);  // a slot that is wholly in view keeps its place, also close to the edge
    const share = clamp(0.5 + (s.y - s.mid) / height, edge, 1 - edge);  // its height in the window when the section is centred
    return { ...s, c: clamp(top + s.y - height * share, 0, max) };
  }).sort((a, b) => a.c - b.c).filter((s, i, all) => s.c !== all[i + 1]?.c);
  const moves = at.slice(1).map((b, i) => {
    const a = at[i], length = Math.min(height / 2, b.c - a.c);
    const from = Math.max(a.c, clamp(top + a.end - height / 2 - length / 2, a.c, b.c - length));
    return { a, b, from, to: Math.min(b.c, from + length) };
  });
  return { at, moves };
}

// One subject for the whole film. onShot(p) gets 0 in the first shot, 1 in the second and what lies between.
// ready: a promise for a subject that is drawn, such as the first frame of a canvas. Returns a function that ends it all.
function travel(film, subject, onShot = () => {}, ready = Promise.all([...subject.querySelectorAll('img')].map((i) => { i.loading = 'eager'; return i.decode(); }))) {
  const root = document.scrollingElement, slots = [...film.querySelectorAll('[data-slot]')].filter((s) => s.closest('section'));
  const may = matchMedia('(min-width: 801px) and (min-height: 601px) and (prefers-reduced-motion: no-preference)');
  const ended = new AbortController(), signal = ended.signal, sizes = new ResizeObserver(() => again());
  let playing = [], plan = null, max = 0, waiting = 0, building = 0, usable = false, stood = [];
  // where the film and its slots stand in the page
  const where = () => { const top = film.getBoundingClientRect().top; return [root.scrollTop + top, root.scrollHeight, ...slots.map((s) => s.getBoundingClientRect().top - top)]; };
  function rest() {
    for (const a of playing) a.cancel();
    playing = []; plan = null;
    removeEventListener('scroll', scrolled);
    film.classList.remove('travels'); subject.style.width = '';
  }
  function follow() {
    waiting = 0;
    if (!plan) return;
    if (where().some((v, i) => Math.abs(v - stood[i]) > 1)) return build();  // a slot was moved and no observed size changed
    if (!window.ScrollTimeline) for (const a of playing) a.currentTime = (root.scrollTop / max) * 1000;
    onShot(plan.moves.reduce((n, m) => n + Math.min(1, Math.max(0, (root.scrollTop - m.from) / (m.to - m.from))), 0));
  }
  function build() {
    building = 0; rest();
    max = root.scrollHeight - root.clientHeight;
    if (!usable || !may.matches || !slots.length || max < 1) return;  // the pictures in the slots stay
    const box = film.getBoundingClientRect(), widest = Math.max(...slots.map((s) => s.offsetWidth));
    plan = path(slots.map((s) => {
      const r = s.getBoundingClientRect(), section = s.closest('section').getBoundingClientRect();
      return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, w: r.width, h: r.height, turn: Number(s.dataset.turn || 0), mid: (section.top + section.bottom) / 2 - box.top, end: section.bottom - box.top };
    }), box.top + root.scrollTop, root.clientHeight, max);
    film.classList.add('travels');
    subject.style.width = widest + 'px';  // the largest size is the real one, so nothing is blown up
    stood = where();
    const { at, moves } = plan, last = at.at(-1);
    const down = (s, offset) => ({ offset, translate: '0 calc(' + s.y + 'px - 50%)' });
    const place = (s, offset) => ({ offset, easing: 'ease-in-out', transform: 'translateX(' + (s.x - widest / 2) + 'px) scale(' + s.w / widest + ') rotate(' + s.turn + 'deg)' });
    const timing = window.ScrollTimeline ? { timeline: new ScrollTimeline({ source: root }), fill: 'both' } : { duration: 1000, fill: 'both' };
    playing = [
      subject.animate([down(at[0], 0), ...at.map((s) => down(s, s.c / max)), down(last, 1)], timing),
      subject.animate([place(at[0], 0), ...moves.flatMap((m) => [place(m.a, m.from / max), place(m.b, m.to / max)]), place(last, 1)], timing),
    ];
    if (!window.ScrollTimeline) for (const a of playing) a.pause();
    addEventListener('scroll', scrolled, { passive: true });
    follow();
  }
  function again() { building ||= requestAnimationFrame(build); }
  const scrolled = () => { waiting ||= requestAnimationFrame(follow); };
  addEventListener('resize', again, { signal });
  may.addEventListener('change', again, { signal });
  for (const part of [document.body, film, subject, ...slots]) sizes.observe(part);  // fonts and pictures that arrive late
  ready.then(() => { if (!signal.aborted) { usable = true; again(); } }, () => {});
  return () => { ended.abort(); sizes.disconnect(); cancelAnimationFrame(waiting); cancelAnimationFrame(building); rest(); };
}

travel(document.querySelector('.film'), document.querySelector('.subject'), (shot) => { /* turn, open or draw the state */ });
```

What it does: when a section is in the middle of the window, the subject covers its slot. A slot that is wholly in view then
is met exactly. On the way to the next slot its height
in the window goes evenly from the one place to the other, so with equal heights it is held while words and ground go by. Side,
size and angle change only while the border of the two sections passes. It takes over from the pictures when its own picture has
loaded, and never if that fails. After the last slot it scrolls away with the page, at rest in its place. Nothing is remembered, so a jump, a reload and scrolling
back give the same picture. If something above a slot grows later, the path is measured again, at the latest with the next scroll. A `ScrollTimeline` keeps it exact. Without one it follows the scroll and trails a little.

- **Room.** While the border passes, the subject crosses the window. On both sides of the border leave a stretch free of
  words that is nearly as high as the subject, or let it go behind words that stay readable on it. `.behind` puts words behind it.
- **Rest.** Text is read while the subject rests. Give a section at least one and a half windows if it holds more than a line.
- **Its state.** `onShot` gives one number for the whole film. Use it for the camera of live 3D, the frame of a rendered sequence
  or the parts of a drawing, so that the thing turns or opens on its way. See [live 3D](motion.md#live-3d) and
  [frames](motion.md#frame-sequence-format-guide). Moving a flat picture shows no new side of it.
- **A canvas as subject** is not displayed until it takes over. Give it its pixel size yourself, draw the first frame, and pass a
  promise for that as `ready`.
- **Light.** If the ground changes from dark to light, the subject needs a state that belongs to each, or a ground of its own.
- **The slot and the traveller agree.** At rest both have the same proportions and state. Compare them with the script off and on.
- **A shot without the subject.** End the film there, and begin a new one after it. Between two slots the subject is always seen.
- **In a framework** call it after mount, and call the function it returned on unmount.

On a phone there is no free side, so the pictures in the slots stay and scroll with their sections. Compose them for the phone:
another place, size and crop in each shot. Use the hold from above inside a shot that needs it.

GSAP is worth its weight when several moves have to overlap or wait for each other, when scenes snap, or when elements change their
parent. For one subject the code above is enough. Its license is free also for commercial pages, with an exception for tools that
build animations without code.

## See it

`scripts/scroll-sheet.mjs` puts the whole scroll on one sheet and prints place, size, angle and state at every position. Its first lines
say how. Use the selector `.subject, [data-slot] > *`, so that it also finds the pictures on a phone. Compare it with the shot list, line by line: does the subject stand where the shot says, is it
the same element, and does it hold or travel as written? Then scroll the page yourself, forward, back, with a jump to the end,
after a resize, with reduced motion and with script off.

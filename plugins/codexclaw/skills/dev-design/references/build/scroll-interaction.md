# Scroll interaction

Open this after the shot list is written, in the words of the subject. The list decides what changes and
what holds still. This file only says how a browser does it, so take from it what the list needs and leave the
rest. If a shot needs something that is not here, build that.

It also covers sticky bars, in-page links and snap rails. Timing and interface motion are in [motion](motion.md).

## Visible base state (FE-SCROLL-BASE-01, STRICT)

Content is readable when the effect does not run: old browser, reduced motion, print, script failure,
crawler, or a page too short to scroll. Content that never becomes visible is a defect, whatever the concept.

- Put state A only in the `from` keyframe and leave out `to`. The animation ends on the real style.
- Never set `opacity: 0` or `visibility: hidden` on the element itself. If a script hides something, the script
  also shows it again, on intersection and on focus.

```css
@keyframes change { from { /* state A of the shot */ } }
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .subject {
      animation: change linear both;        /* the shorthand resets the timeline, so it comes first */
      animation-timeline: view();
      animation-range: entry 0% cover 50%;  /* starting value */
    }
  }
}
```

## Guards (FE-SCROLL-GUARD-01, DEFAULT)

- Both guards above are needed. Without `@supports`, an old browser plays every change once at load, unseen.
- Movement goes inside `no-preference`. State, such as reading progress or the shadow of a stuck header, may stay.
- Use range names with `view()`. For header effects on `scroll(root)` use pixels, `animation-range: 0 120px`,
  because a percentage shifts when the page grows.
- `overflow-x: hidden` on a wrapper becomes the scroller and freezes `view()` inside it. Use `overflow-x: clip`.
- Use anonymous `scroll()` and `view()`, or one name on an ancestor. Avoid `timeline-scope`, range names inside
  `@keyframes` and playback control from script. Repeating a timeline name is very slow in Firefox before 161.

## Support

| Feature | Status, 2026-12-17 | Use |
|---|---|---|
| `scroll()`, `view()`, `animation-range` | Baseline since 2026-10-27: Chrome 115, Safari 26, Firefox 159 | With the guards |
| `timeline-trigger`, `animation-trigger` | Chrome and Edge 146 | Extra. IntersectionObserver when `CSS.supports('timeline-trigger: --t view()')` is false |
| `@container scroll-state(...)` | Chrome and Edge 133, `scrolled` 144 | Decoration only |
| `scrollsnapchange`, `scrollsnapchanging` | Chrome and Edge 129 | Fall back to `scrollend` and the nearest item |
| `scrollend` | Baseline since 2025-12 | Freely |

Sources: [web-features](https://github.com/web-platform-dx/web-features),
[MDN animation-timeline](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-timeline).

## Techniques by need

In alphabetical order. The list is neither complete nor ranked, and techniques combine. CSS moves what is
there and shows no new side of it, and a picture that is only enlarged or swapped for the next replaces no change that has to be made.
Add the technique you used to the shot list as a last column.

| The shot list says | A browser can do it with |
|---|---|
| Information is added to one picture | Picture and notes in one grid cell. Each note gets its own range or observer. Without the effect the notes follow as a list |
| Light or color passes on | A color registered with `@property` on the parent, changed over a `view()` range. Check text contrast at both ends and between |
| Nothing moves | Normal flow. The cut is made by the change of ground, scale or distance between two sections, and by what the eye meets first |
| One place, new words or data | A `position: sticky` frame in a taller parent. An observer sets what shows. In the document all stands in order |
| The next scene covers this one | `position: sticky` on this scene, an opaque ground on the next. A scene taller than the window gets a negative `top` |
| The object stays while its state changes | `position: sticky` on the object, its state in a `data-` attribute for steps or in keyframes on a named timeline for a flow |
| The thing travels on | One element outside the sections that goes from slot to slot, see [scroll motion](scroll-motion.md). Each slot also holds a finished picture |
| The thing turns, opens or is entered | A made change, played by the scroll position: [3D, live or rendered](motion.md#live-3d), film or drawing in code. A still stands without script |

### Fragments

Steps, set by whichever text is at mid-window:

```js
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) scene.dataset.state = entry.target.dataset.sets;
}, { rootMargin: '-50% 0px' });
scene.querySelectorAll('[data-sets]').forEach((part) => observer.observe(part));
```

A flow, shared by several parts of a scene taller than the window. It goes inside both guards:

```css
.scene { view-timeline: --scene block; }
.scene .part {
  animation: change linear both;
  animation-timeline: --scene;
  animation-range: contain 0% contain 100%;
}
```

Something that holds its place:

```css
.scene { overflow: clip; }  /* hidden or auto on any ancestor breaks sticky */
.held { position: sticky; top: var(--header-h, 0px); }
@media (max-height: 600px), (prefers-reduced-motion: reduce) {
  .held { position: static; }  /* and shows a state that makes sense alone */
}
```

If scenes have to overlap in ways CSS cannot time, see the [GSAP timeline](motion.md#gsap-timeline).

## What the visitor must not lose (FE-SCROLL-SCENE-01, DEFAULT)

These are the limits, and they are effects on people:

- Content is readable at every point where the visitor may stop.
- Every scroll gesture visibly moves the page on.
- Scrolling back leads to the same states in reverse.
- The action stays reachable, and a long held scene has a visible link past it.

Numbers for the first try. No study settles them, so scroll it yourself:

| Value | Kind |
|---|---|
| 0.8 to 1.6 windows of scrolling per state | Recommended by one observer after ten award-winning sites, December 2026 |
| 0.6 to 0.8 windows per state | Stated by one maker, December 2026 |
| 600 px of height below which nothing is held | Starting value |

## Aids for finding the way

| The user asks | Aid |
|---|---|
| How far, how much is left | A bar with `scale: 0 1` in `from`, on `scroll(root block)` |
| Is there more here | Scroll shadows, or part of the next item showing |
| Where am I | Current item in the section list by IntersectionObserver, with `aria-current` |
| Is this bar stuck | Shadow on a pseudo-element. Never animate the height |
| What else is in the set | [Native rail](motion.md#native-rail) with previous and next buttons |

## The user owns the scroll (FE-SCROLL-NATIVE-01, DEFAULT)

- Scroll natively. Do not cancel `wheel` or `touchmove`. On reading pages do not use mandatory snap on the root.
- Set `scroll-behavior: smooth` only inside `no-preference`.
- A smooth-scroll library is only for pages where the feel of scrolling is part of the brand. Then check that it
  is off under reduced motion, hash links land correctly, Space, PgDn, Home, End and Tab still scroll, and
  nested scrollers stay native.
- A scrolling dialog or sheet sets `overscroll-behavior: contain`, and the page behind it is `inert`, as with
  `dialog.showModal()`.

## Anchors and position (FE-SCROLL-ANCHOR-01, DEFAULT)

- With a sticky header, set `scroll-padding-top` on the scroller to its height. Hash links and focused elements
  then stay visible (WCAG 2.4.11).
- In-page navigation is `<a href="#id">` to an element with that `id`.
- Back restores the scroll position, and a new route starts at the top. A list keeps its place after a detail
  view.
- Set `scrollbar-gutter: stable` on the root if opening a dialog moves the page.

## Speed (FE-SCROLL-PERF-01, DEFAULT)

- Link scroll to `transform`, `translate`, `scale`, `rotate` and `opacity`. `clip-path`, colors and small blurs
  need a profile. Never `height`, `top`, `width`, `font-size` or `box-shadow`.
- If script must follow the scroll, use one passive listener that requests one animation frame. In it, read
  layout once, then write.

## Accessibility

- Tab into a held or hidden block shows it. Rails have buttons and do not trap the keyboard.
- Text is in the DOM from the first paint. A canvas or video sequence has a text equivalent.
- Motion that starts by itself and lasts over 5 s can be paused (WCAG 2.2.2).

Crawlers and browser agents read the same base state, so these rules also serve [search](seo-baseline.md).

## Verify

1. If the user agrees to a second browser, `node <skill>/scripts/ui-lint.mjs --render <page.html>` has no FE-SCROLL
   FAIL, and each WARN you keep has a reason. Otherwise step 3 in the host's browser shows the same.
2. Scroll by wheel, touch emulation and keyboard, forward, backward, fast, and with a jump to the end and back.
   Load a hash link. Press Back.
3. Repeat with reduced motion, with JavaScript off, at 390 px wide and at 600 px high.
4. Capture each shot right after a jump and again when it has settled. Both show readable content.
5. Compare the page with the shot list. Each row is visible as written, still rows included.
6. Profile at 4x CPU slowdown. Open Firefox and Safari, or report them as not run.

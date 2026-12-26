# Scroll interaction

Read before writing any scroll effect, sticky bar, in-page link, snap rail or pinned story. How much motion a
page may have, and more recipes, are in [motion](motion.md).

Not every section needs an effect, and a page can tell its story by plain scrolling. The defaults can yield to
the concept if the design notes name the reason. One rule cannot: content that never
becomes visible is a defect.

## Visible base state (FE-SCROLL-BASE-01, STRICT)

Content is readable when the effect does not run: old browser, reduced motion, print, script failure,
crawler, or a page too short to scroll.

- Put hidden values only in the `from` keyframe and leave out `to`. The animation ends on the real style.
- Never set `opacity: 0` or `visibility: hidden` on the element to prepare a reveal. If a script does the reveal,
  the script also adds the hidden class, and removes it on intersection and on focus.
- Use `animation-fill-mode: both`.

```css
@keyframes rise { from { opacity: 0; translate: 0 1.5rem; } }
@supports (animation-timeline: view()) {
  @media (prefers-reduced-motion: no-preference) {
    .reveal {
      animation: rise linear both;          /* the shorthand resets the timeline, so it comes first */
      animation-timeline: view();
      animation-range: entry 10% cover 30%;
    }
  }
}

@keyframes grow { from { scale: 0 1; } }
.progress { transform-origin: 0 50%; }
@supports (animation-timeline: scroll()) {
  .progress { animation: grow linear both; animation-timeline: scroll(root block); }
}
```

## Guards (FE-SCROLL-GUARD-01, DEFAULT)

- Both guards above are needed. Without `@supports`, an old browser plays every reveal once at load, unseen.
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

## The user owns the scroll (FE-SCROLL-NATIVE-01, DEFAULT)

- Scroll natively. Do not cancel `wheel` or `touchmove`. On reading pages do not use mandatory snap on the root.
- Set `scroll-behavior: smooth` only inside `no-preference`.
- A smooth-scroll library is only for pages where the feel of scrolling is part of the brand. Then check that it
  is off under reduced motion, hash links land correctly, Space, PgDn, Home, End and Tab still scroll, and
  nested scrollers stay native.
- A scrolling dialog or sheet sets `overscroll-behavior: contain`, and the page behind it is `inert`, as with
  `dialog.showModal()`.

## A scene holds one thing and changes one thing (FE-SCROLL-SCENE-01, DEFAULT)

Write the sentence first. "On scrolling, A becomes B, and the visitor learns C." Without C the scene stays
still. Opacity or position alone is no change of state, and "more lively" is no C.

| Kind | What the eye holds | What changes |
|---|---|---|
| Change of state | The object | Open, filled, cut, lit, used |
| Same place, new content | The place or the frame | Who or what is in it |
| Information over a picture | The picture | One layer of facts at a time |
| Carried object | The object | The section around it, and the object's role in it |
| Growing frame | The picture inside | The frame opens until it is the next ground |
| Covering | The scene below | The next one slides over it and leaves a trace visible |
| Handing over | Light or color | The last tone of one scene is the first of the next |

The list is open. Prices, conditions, forms and proof stay still. An effect in every section, most often the
same fade, is the commonest fault, and so is a pin that goes on after the change is understood, because a long
pin feels like lost control even with native scrolling.

Starting values, no limits: one big moment on the page of an ordinary business, two when the story has two
turns. 0.8 to 1.6 screens of scrolling per state, as one observer measured on ten sites in December 2026. One
maker recommends 0.6 to 0.8. No study settles it, so try the length by scrolling it yourself.

## Give each effect a job

| The user learns | Mechanism |
|---|---|
| How far, how much is left | The progress bar above |
| There is more here | Scroll shadows, or part of the next item showing |
| Where am I | Current item in the section list by IntersectionObserver, with `aria-current` |
| This bar is stuck | Shadow on a pseudo-element. Never animate the height |
| Browse a set | [Native rail](motion.md#native-rail) with previous and next buttons |
| How the product works | One pinned stage, or one frame sequence |

An effect for atmosphere is fine as one deliberate choice. The same fade on every section is not.

### Pinned stage

For a story of 3 to 6 steps. The text scrolls normally and only the visual sticks, so nothing is hidden and the
keyboard works without extra code.

```html
<section class="story" data-step="1">
  <div class="stage">...</div>
  <div class="steps">
    <article id="step-1">...</article>
    <article id="step-2">...</article>
  </div>
</section>
```

```css
@media (min-width: 721px) and (min-height: 601px) and (prefers-reduced-motion: no-preference) {
  .story { display: grid; grid-template-columns: 1fr 1fr; gap: 4rem; }
  .stage { position: sticky; top: var(--header-h, 0px); height: calc(100svh - var(--header-h, 0px)); }
  .steps > article { min-height: 80svh; align-content: center; }
}
```

```js
const story = document.querySelector('.story');
const observer = new IntersectionObserver((entries) => {
  for (const entry of entries) if (entry.isIntersecting) story.dataset.step = entry.target.id.split('-')[1];
}, { rootMargin: '-50% 0px' });
story.querySelectorAll('.steps > article').forEach((step) => observer.observe(step));
```

- Style the stage from `data-step`. In the stacked layout it shows a state that makes sense alone.
- The length per step follows the starting values above.
- Show progress such as `2 / 4`, and link each step with `<a href="#step-2">`.
- An ancestor with `overflow: hidden` or `auto` breaks `position: sticky`.
- Use the [GSAP timeline](motion.md#gsap-pinned-master-timeline) only when scenes must overlap. Add a visible
  skip link past it, and call `ScrollTrigger.refresh()` after images and fonts load.

## Anchors and position (FE-SCROLL-ANCHOR-01, DEFAULT)

- With a sticky header, set `scroll-padding-top` on the scroller to its height. Hash links and focused elements
  then stay visible (WCAG 2.4.11).
- In-page navigation is `<a href="#id">` to an element with that `id`.
- Back restores the scroll position, and a new route starts at the top. A list keeps its place after a detail
  view.
- Set `scrollbar-gutter: stable` on the root if opening a dialog moves the page.

## Speed (FE-SCROLL-PERF-01, DEFAULT)

- Link scroll to `transform`, `translate`, `scale`, `rotate` and `opacity`. `clip-path` and small blurs need a
  profile. Never `height`, `top`, `width`, `font-size` or `box-shadow`.
- If script must follow the scroll, use one passive listener that requests one animation frame. In it, read
  layout once, then write.

## Accessibility

- Tab into a pinned or unrevealed block shows it. Rails have buttons and do not trap the keyboard.
- Text is in the DOM from the first paint. A canvas or video sequence has a text equivalent.
- Motion that starts by itself and lasts over 5 s can be paused (WCAG 2.2.2).

Crawlers and browser agents read the same base state, so these rules also serve [search](seo-baseline.md).

## Verify

1. `node <skill>/scripts/ui-lint.mjs --render <page.html>` has no FE-SCROLL FAIL. Give a reason for each WARN you
   keep.
2. Scroll by wheel, touch emulation and keyboard, forward, backward, fast, and with a jump to the end and back.
   Load a hash link. Press Back.
3. Repeat with reduced motion, with JavaScript off, at 390 px wide and at 600 px high.
4. Capture each scene right after a jump and again when it has settled. Both show readable content.
5. Profile at 4x CPU slowdown. Open Firefox and Safari, or report them as not run.

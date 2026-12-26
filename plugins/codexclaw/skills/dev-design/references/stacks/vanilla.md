# HTML, CSS and JavaScript without a framework

Use for a static page, a prototype or an existing plain site. Keep the site's file layout. Deliver one
self-contained `.html` file when the user asks for one file or there is no project.

## 1. Start

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>What this page is</title>
  <meta name="description" content="One sentence about it.">
  <style>
    :root { --text: #1b1b1b; --surface: #fff; --width: 70rem; }
    *, *::before, *::after { box-sizing: border-box; }
    body { margin: 0; font: 1rem/1.6 system-ui, sans-serif; color: var(--text); background: var(--surface); }
    img, video, svg { max-width: 100%; height: auto; }
    .inner { width: min(100% - 2rem, var(--width)); margin-inline: auto; }
    h1 { font-size: clamp(2rem, 1.5rem + 2.5vw, 3.5rem); line-height: 1.15; text-wrap: balance; }
    .grid { display: grid; gap: 1.5rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 18rem), 1fr)); }
    :focus-visible { outline: 2px solid; outline-offset: 2px; }
    .skip:not(:focus) { position: absolute; clip-path: inset(50%); width: 1px; height: 1px; overflow: hidden; }
  </style>
</head>
<body>
  <a class="skip" href="#main">Skip to content</a>
  <header class="inner"><nav aria-label="Main"><a href="/">Home</a></nav></header>
  <main id="main" class="inner"><h1>Heading</h1></main>
  <footer class="inner"></footer>
</body>
</html>
```

Set `lang` to the page's language and replace the tokens with the project's.

## 2. Rules

- The page reads and its links work without JavaScript. Scripts add behavior to working HTML.
- Use `<button>` for actions, `<a href>` for navigation, `<dialog>` for dialogs, `<details>` for disclosure and
  `popover` for menus. [Platform 2026](../build/platform-2026.md) lists what else needs no library.
- Size text in `rem`, so it follows the user's setting. Use `clamp()` with a `rem` part for headings only.
- Full-height sections use `min-height: 100dvh` and may grow. Do not set `overflow: hidden` on them.
- A web font is a design decision. Self-host it as WOFF2, or embed it in a single-file page. A single file
  that loads fonts from another server is not self-contained.
- Put scripts in `<script type="module">`. When opening from disk, keep modules inline, because imports fail on
  `file://`.
- Insert outside text with `textContent`. `innerHTML` runs what it contains.
- Animation follows [motion](../build/motion.md).

## 3. Verify

Open the file at 390 and 1440 px, with JavaScript off, and with 200% text zoom. The console is empty and
nothing scrolls sideways.

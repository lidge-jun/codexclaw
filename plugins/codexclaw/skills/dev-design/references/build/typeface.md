# Choosing and embedding a typeface (FE-TYPEFACE-01, DEFAULT)

Open this when the ideas stand and the headline is written. It names places to look and no family to use, because
such a list becomes the next worn-out look.

## Choose

A brand face in use stays and needs no comparison, unless the person asks for a new one.

1. Write what the letters should do for the idea, in words about form: heavy or thin, wide or narrow, cut, drawn or
   built, even or uneven, quiet or loud.
2. Make a **wide sheet**. The script draws faces at random from a public catalogue of about 2800 families, sets the
   real headline in each at its real size, and writes one page. Memory only returns the families everybody uses.

   ```sh
   node <skill>/scripts/type-sheet.mjs --text "<headline>" --draw 16 --size 120 --ground "#fff" --ink "#111"
   ```

   `--category` takes display, serif, sans-serif, monospace or handwriting. The writing system comes from the text.
   Without `--seed` every run draws others, so run it again until several fit step 1. Keep a capture of the wide sheet they
   came from.
3. Make a **close sheet** with the best of them, faces from another place as local files, and those that came to mind
   first: `--draw 0` and their ids or files. Each row says whether the face was drawn, named or local.
4. Open the sheets in the host's browser and look, at 1440 px. For the phone make the close sheet again with the size used there. Then set the last two or three on the real ground
   beside the subject. Capture the close sheet too, and show both in the report.
5. Keep the one whose letters in this headline you would know again. Check the words you really have: some faces are
   good in one word and weak in the next. If it is one that came to mind first, say what it does better here than the
   others on the sheet. "Clean", "modern" and "easy to read" fit all of them and are no reason.

Do the same for the reading face, with a real paragraph and `--size 18 --weight 400`. Here the reason names letters, figures and weights in that paragraph.

**How it is set counts as much as which one it is.** Decide size, weight, width, spacing and line height together, and
the place of the words on the subject. Load the weight, width and optical size you use, and set
`font-synthesis: none` so that nothing is faked. Large type usually needs tighter spacing and lines than text.

A second family needs a job that the first cannot do. Reading text is easy to read at its size and has all weights
the page uses. Contrast, sizes and reflow keep the rules of [WCAG 2.2 AA](wcag22-aa.md), whatever the face.

**Drawn lettering.** Letters may be drawn, cut or joined when the idea asks for it, best from the outlines of a face
whose license allows it. Draw all of them to one standard. The headline stays real text for search and screen readers,
for example an `h1` with its words visually hidden beside an SVG marked `aria-hidden="true"`.

## Hangul

- Look for a headline face with a character of its own, as for Latin. A plain interface face is a choice and no default.
- Check every syllable, figure and sign that this face sets. Display faces often lack rare syllables, brackets or the won sign.
- Latin letters and figures must fit in weight, height and mood. If the ones inside the face do not, give a second file
  the same family name with its own `unicode-range`, and balance it with `size-adjust`.
- Break the headline by hand at phrases, with no particle or ending alone on a line, and set the line height near 1.3.
  More in [Korean UI](korea-2026.md).

## Where to look

Checked 2026-12-27. Read the license of each face yourself, because the places only pass it on.

| Place | How to get a file | License |
|---|---|---|
| [Fontsource](https://fontsource.org) | `https://api.fontsource.org/v1/fonts?subsets=korean` lists families with category, weights and license. Files are at `https://cdn.jsdelivr.net/fontsource/fonts/<id>@latest/<subset>-<weight>-normal.woff2` | Given per family, mostly OFL |
| [Google Fonts](https://github.com/google/fonts) | Whole files in the repository. The CSS API with `&text=` returns only the glyphs you name | Mostly OFL, some Apache |
| [Collletttivo](https://www.collletttivo.it) | Download per face. Latin | OFL |
| [Velvetyne](https://gitlab.com/velvetyne) | Repositories. The main site was closed for a strike on this day. Latin | See each repository |
| [Noonnu](https://noonnu.cc) | Page per Korean face, with a table of permitted uses. Embedding is its own row | Differs. Confirm with the owner of the face |
| [Fontshare](https://www.fontshare.com/licenses/itf-ffl) | Web page | Its own license allows self-hosting. Subsetting and conversion need written consent |

Foundries, museums, cities and companies publish faces as well. A trial font is no licensed font.

## Embed

Subset a headline face to the text it sets. Ten Korean syllables are then a few kilobytes. Split a reading face by
`unicode-range`, because people also type into the page. 400 plain syllables take about 50 to 100 KB.

```sh
uvx --from 'fonttools[woff]' pyftsubset face.ttf --text-file=words.txt --flavor=woff2 \
  --no-ignore-missing-unicodes --layout-features+=tnum --output-file=face.woff2
```

It stops when the face lacks a character of the text. Keep that stop, and give missing signs to another face on purpose.
The SIL Open Font License allows embedding, subsetting and changing. Keep its notice with the page, for example in a
comment, and rename a subset whose license reserves the name ([FAQ](https://openfontlicense.org/ofl-faq/)).
Loading rules are in [performance budget](performance-budget.md#fonts).

## Prove

`document.fonts.check()` also returns true for a family that does not exist. Use this instead:

```js
await document.fonts.ready;
[...document.fonts].map((face) => [face.family, face.weight, face.status]);  // the headline face says "loaded"
```

The check reports a large headline in a face that the page never loads or in a system face (FE-TYPEFACE-01), and an
embedded face that no text uses (FE-TYPEFACE-02). A system face on purpose carries its reason in the stylesheet, as
`/* system-font: <reason> */`. The check then prints the reason with its WARN, and a reader who neither built nor coordinated the page decides.

Then capture the headline twice, once with the family name removed from the rule. If both pictures look the same, you see
the fallback. Do this at 390 px too, and look for single letters that differ from their neighbours.

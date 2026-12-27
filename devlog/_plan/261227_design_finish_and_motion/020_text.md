# Phase 3: skill text, type sheet, tests, a reader who tries to cheat

Last conclusion (phase 2, commit 226b6acf): the check reports a system headline, an unused face and a page of a few shapes.
It cannot see quality, a choice made from memory, or shapes made in CSS. Those are the job of the text and of the
coordinator's own look. Direction unchanged.

## The sentences

Direction file, principles. "Drawing in code" leaves the list of tools and comes back with its condition:

> **Make the change with whatever tool does it best**: 3D, live or rendered, film, a thing the visitor handles, drawing where
> the drawing is the idea.
>
> **Show the thing itself.** An object, place or person convinces at normal and at double size, however it is made. A few
> plain shapes in its place are a sketch and no version. Letters alone may carry a page
> where the letters are the idea.

Step 2, shot list:

> | Shot | Subject: place, size, angle | On the way: held, travels or leaves | Changes from A to B, or still | Visitor knows afterwards |
>
> Place means where it stands in the window, and the words take their place from it. If it never moves, say why.

Step 3, hand-over: the builder gets this step **and the files it names**, and its means are never limited. The coordinator
looks at each finished page. A thin or broken one is built again. What is still weak after four rounds is
shown and called unfinished, as `SKILL.md` says. This step names `scroll-motion.md` beside `scroll-interaction.md`. The sentence
with the new name comes with the guide in phase 5, so that no text points to a missing file.

Step 3, typeface:

> **The typeface is part of the idea.** Before the page, open typeface.md and make one picture of the real headline at its real
> size in at least five real faces, most of them drawn by its script. Choose from it, one with a character you would
> know again. A face that came to mind first needs a reason the picture shows. Choose the reading face the same way.

Step 5: the record names the candidates, the reason and the picture.

## The script

NEW `scripts/type-sheet.mjs`. One command, no state:

    node type-sheet.mjs --text "<headline>" [--draw 12] [--category serif] [--weight 700] [--size 120]
      [--ground "#fff"] [--ink "#111"] [--seed 7] [--out type-sheet.html] [id | file.woff2]...

It draws families at random from the public catalogue, adds the ones named, fetches the files, and writes one HTML page with
the headline in each at the real size. Each row says name, weight, license, and **drawn** from the catalogue, **named** by the
builder or a **local** file, so a sheet of remembered names shows itself. It reads the character table of each file and says which characters are missing, on the sheet and in the
terminal. It prints the seed, so a sheet can be made again. It ranks and recommends nothing. Without network it stops with a
clear error, and the step can be done with local files.

Icon, barcode and emoji families are left out of the draw. The writing system comes from the text: for a Korean headline only
families with Hangul are drawn, and a drawn face that lacks a character is passed over. Of one large family only one cut is
drawn. A seed repeats a sheet only while the catalogue is the same, so the ids are printed too.

A brand face in use needs no picture. Local files count as a second place to look.

## A repair of phase 2

The audit found pages on which `finish-lint.mjs` fails a headline that a script supplies: inline code that creates a `link`, a
`script` or a `style`, an inline module that imports a file, and `rel="preload stylesheet"`. All become a note. A stated reason
also counts for a named face of the operating system that the list does not know. One test per case.

## Files

| File | Change |
|---|---|
| direction-process.md | the sentences above |
| SKILL.md | nothing is added before the build. Wording only where a sentence is said twice |
| typeface.md | the step with its command, and how to go from a wide sheet to a close one |
| asset-requirements.md | done in phase 2 |
| scripts/README.md, inventory.json | the new script |
| design-direction.test.mjs | one test per change. Changed with the sentence they pin: header of the shot table, sentence on the typeface, sentence on the tools, hand-over |
| NEW type-sheet.test.mjs | character table of sfnt and woff2 files made in the test, draw by seed, labels, escaping of the text. No network |

## Size

Reading set 13968 of 13988, working screen 9235 of 9283. Both limits stay. What is added is paid for by sentences that say
something twice. After the edit: 13964 and 9082.

What went: the order to read what steps 1 and 2 name (both steps say "Read"), the first sentence of the opening file, its list of
things that wait ("Everything else waits"), "the change tells something about the offer", "heavy renders take turns" (it stands
in "Material"), the reason after "an agent's ranking never drops a version" (it stands in the devlog of the first round), the
advice on what to change first in a repair, "how much time they have", and the look at two pages outside the trade for technique.
The last one is a real loss and no repetition. The guides for scroll motion and 3D now carry technique. The wording of the
sentences in the files is shorter than above, with the same content.

## Proof

New assertions run against the text of 9c44f7f5 and fail there. The script runs once for a Latin and once for a Korean headline
with the network. Then a fresh reader, Opus 5.6 high, tries to pass with the cheapest possible page and with DM Sans and
says which sentence let it. Answers in 021_reader.md. Looking at a sheet in the browser waits like the other browser proofs.

Acceptance: criteria c-1, c-3. Criterion c-4 is closed by c-8, which asks for more.

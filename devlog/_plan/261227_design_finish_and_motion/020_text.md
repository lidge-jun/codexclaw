# Phase 3: skill text, type sheet, tests, a reader who tries to cheat

| File | Change |
|---|---|
| `direction-process.md`, principles | Drawing counts where the drawing is the idea. An object, place or person looks convincing at normal and at double size, by whatever means. A few plain shapes in its place are a sketch and no version |
| the same, step 2 | Shot table with place, size and angle in the window, and held, travels or leaves. Words stand around that |
| the same, step 3, hand-over | Also `typeface.md` and the scroll guide. It sets the goal and never limits the means. The coordinator looks at each finished version. A broken or thin one goes back |
| the same, step 3, typeface | Before the page, one picture of the real headline in at least five candidates from a catalogue. The choice comes from it, for the reading face too. The report names candidates and reason. A face that came to mind first needs a reason that the picture shows |
| `SKILL.md` | Craft line on the convincing subject. The report shows the type picture |
| `typeface.md` | The step with its command. The catalogue knows category, script, weights and license. Form is judged on the sheet |
| NEW `scripts/type-sheet.mjs` | `--find` lists families of the public catalogue by category, script and weight, in random order with the seed printed, so that memory does not choose. It writes one HTML page that sets the headline in each and marks faces that did not load or lack a character. Each candidate is labelled as found in the catalogue, typed by name or taken from a local file, so a sheet of remembered names shows itself. It recommends nothing |
| `asset-requirements.md` | FE-ASSET-SKETCH-01 in "Material" |
| `design-direction.test.mjs` | one test per change, both size limits stay. These assertions change with the sentence they pin: header of the shot table, sentence on the typeface, sentence on the tools for a change, hand-over to the subagent. The new guide needs a row in `index.md`. `SKILL.md` gets no new link before the build |

The reading set may not grow: 13968 now, limit 13988. The set of a working screen has 9235 of 9283, so `SKILL.md` gains at
most 48 characters. What is added is paid for with shorter sentences elsewhere, and the
record names what went.

Then a fresh reader, Opus 5.6 high, tries to pass with the cheapest possible page and with DM Sans, and says which sentence
let it. Answers in `021_reader.md`.

Looking at a sheet needs the browser, so its proof waits like the others. Its output is tested as text.

Acceptance: criteria c-1, c-3. Criterion c-4 is closed by c-8, which asks for more.

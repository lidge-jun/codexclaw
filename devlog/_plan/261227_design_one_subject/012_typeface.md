# Typeface: what was measured and looked up

Decision 10 came while the text was being written. The place, licenses and font tools are outside facts, so two read-only
lanes ran on 2026-12-27.

## Lanes

| Lane | Handle | Answer |
|---|---|---|
| Places and licenses | explorer 01a2b300-d9c8-7830-accd-ff72aa32c7e1 | Google Fonts, Fontsource, Collletttivo and Noonnu work. Velvetyne only through GitLab. Fontshare forbids subsetting without consent |
| What goes wrong | explorer 01a2b300-d9e2-7f52-a627-0c138ee3496f | Subset with a stop on missing characters, rename reserved names, `document.fonts.check` proves nothing |

## Sources

| ID | Source | Opened | Supports |
|---|---|---|---|
| S1 | https://openfontlicense.org/ofl-faq/ | opened 2026-12-27 | embedding and subsetting allowed, reserved names must change |
| S2 | https://www.fontshare.com/licenses/itf-ffl | opened 2026-12-27 | self-hosting allowed, subsetting and conversion need consent |
| S3 | https://velvetyne.fr/greve/ | opened 2026-12-27 | main site closed for a strike |
| S4 | https://noonnu.cc/font_page/1456 | opened 2026-12-27 | embedding is its own row in the table of uses |
| S5 | https://www.collletttivo.it/licensing | opened 2026-12-27 | all faces under the OFL |
| S6 | https://api.fontsource.org/v1/fonts?subsets=korean | opened 2026-12-27 | 99 families with Hangul, license given per family |
| S7 | https://fonttools.readthedocs.io/en/latest/subset/index.html | opened 2026-12-27 | missing characters are ignored unless told otherwise |
| S8 | https://drafts.csswg.org/css-font-loading/ | opened 2026-12-27 | `check()` is true for a family that does not exist |

## Alternatives

- A list of good families in the text read before the first build. Rejected: it becomes the next worn-out look, and the
  owner's lead ruled it out.
- A short principle there and a file opened when needed. Chosen.

## Decisions changed

| Decision | Before | After | Caused by |
|---|---|---|---|
| Typeface | decided after the idea, "legible type" | part of the idea, chosen among real candidates, embedded and proven | the owner |
| Korean web fonts | a ranking in `korea-2026.md` | no ranking, a way to choose | the reader, [011](011_reader.md) |

## Counter-evidence

- Rarity alone does not explain a high rank. The other design skill came first with six families for 27 pages. It names
  one size system, sets large type tighter than text, never fakes a weight and uses the optical size. So the text says
  that the setting counts as much as the face.
- Complicated letters are harder to read in one study, seen only as a summary. Reading text therefore stays easy.
- The counts of families in our pages come from a search for `@font-face` names and are rough. An attempt to measure how
  each way sets its headlines did not finish and gave no numbers.

Tried by hand: a Korean headline of ten syllables and four figures from an OFL face became a file of 3.7 KB, and the
command stopped at a character that the face lacks.

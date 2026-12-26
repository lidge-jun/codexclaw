# Scroll: what the text rests on

Evidence for `references/build/scroll-interaction.md` and the shot list in
`references/direction/direction-process.md` of dev-design. State of 2026-12-26.

| Statement in the skill | Kind | Source |
|---|---|---|
| `scroll()`, `view()` and `animation-range` work in Chrome 115, Safari 26 and Firefox 159 | Documented | [browser-compat-data](https://github.com/mdn/browser-compat-data), [web-features](https://github.com/web-platform-dx/web-features), [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/Reference/Properties/animation-timeline) |
| Focus is not hidden by a sticky bar. Motion over 5 s can be paused | Standard | [WCAG 2.2, 2.4.11](https://www.w3.org/TR/WCAG22/#focus-not-obscured-minimum), [2.2.2](https://www.w3.org/TR/WCAG22/#pause-stop-hide) |
| 0.8 to 1.6 windows of scrolling per state | Recommended | One observer, after scrolling the ten sites below. It is a recommendation: the measured stretches differ more, for example about 2.8, 8 and 8.3 windows in total for held scenes |
| 0.6 to 0.8 windows per state | Stated by a source | [One maker](https://thanor.ai/blog/scroll-animation-prompt): 60vh to 80vh for one held stage, 240vh to 320vh for four. Opened on 2026-12-26 |
| Nothing is held below 600 px of height | Starting value | None |
| Animation starts at `entry 0% cover 50%` | Starting value | None |

No study found settles how long a held scene should last.

## The ten sites

Award winners, scrolled by one observer in December 2026 in one desktop window of 1280 x 800. Phones and reduced
motion were not checked. The skill does not name them, because there they would become examples to copy.

| Site | Big moments counted |
|---|---|
| [Farm Minerals](https://www.farmminerals.com/) | 1 |
| [Nova](https://novapharm.com.au/) | 2 |
| [HUMO](https://drinkhumo.it/) | 1 |
| [Fitosauna](https://fitosauna.com/) | 2 or 3 |
| [Floema](https://floema.com/en) | 1 |
| [Casa Momo](https://www.casamomo.at/) | 1 |
| [Dwell](https://dwell.au/) | not recorded |
| [Walton Family Foundation](https://opportunity.waltonfamilyfoundation.org/) | not recorded |
| [Searching for Birds](https://searchingforbirds.visualcinnamon.com/) | 2 |
| [Lando Norris](https://landonorris.com/) | 2 or 3 |

The count says nothing about pages of ordinary businesses, which were not part of this survey. The skill gives no
number of big moments, because a number works as a quota.

## Why the text has this form

- The plan comes before the reference, because a list of effects read first tends to become the menu.
- Techniques stand in alphabetical order with equal space, so that no entry is the first or best described.
- The former complete example, with text in one column and a held picture in the other, is gone. It was the only
  finished scene in the file. What remains is code for the parts that go wrong.
- A change and a page without change both have to be explained. A duty on one side only pushes towards the other.

These are reasons, and none of them is measured yet.

# 050 dev-design: find a fresh direction

Work-phase wp5. It runs after wp3 and wp4, and starts from the files as they left them. It consumes the research
routing from [040](040_research_gate.md). Shared files follow the coordination table in
[060](060_docs_and_verification.md). Everything here is skill text, one YAML pointer, one new test file and one
changed test. No runtime code changes.

The first comparison did not pass. The process was revised, won the second comparison and got one small follow-up.
Where the drafts below differ from [Result and revision](#result-and-revision), that section and the shipped files
are current.

## Outcome

An agent asked for a new page starts from something true about this product, compares three structures, looks at
its own rendered page, and has another agent criticize it. Lists of unwanted patterns move to the end, where
they catch defects. Recipes that hand every project the same look are deleted.

## What is wrong today

Paths below are relative to `plugins/codexclaw/skills/dev-design/` unless they start with `plugins/`.

1. **A default look exists by name.** `references/direction/intent-discovery.md:10-42` (UX-DEFAULT-ISM-01) gives
   every open landing brief the same kit: editorial type, pill navigation, one accent, scroll reveals.
2. **Numbers stand in for decisions.** `references/direction/design-read.md:44-93` maps a page type to three dial
   values. The same category gets the same tuple every time.
3. **Menus of finished looks.** Palettes (`references/build/aesthetics.md:126-138`), eight archetypes (`256-271`), 16
   named styles (`references/direction/design-isms.md`), ten brand token sets
   (`references/direction/product-personalities.md`) and adjective-to-token tables
   (`references/direction/korean-design-vocabulary.md:6-41`).
4. **House defaults choose the layout.** `SKILL.md:31` and `references/build/layout-discipline.md:13-30` center short
   heroes and fix splits at 50:50. `references/build/motion.md:33-36` requires at least two scroll effects on every
   landing page.
5. **Bans come first.** `SKILL.md:21` sends the builder to a 31,969-byte ban list before any idea exists.
6. **The processes disagree.** `references/direction/concept-exploration.md:52-63` blends the best parts of several
   candidates. `references/build/iterative-design.md:41-43` forbids blending because it averages. Neither requires a
   critic who did not build the page.

The outside evidence is in the `answer` field of `taste.json`. Looking at the rendered result had the strongest
support (12 of 12 reproductions passed, against 2 of 12 with rules alone). That test measured reproduction of a
known screen, so it does not prove better taste. Fixed art direction produced six pages with one layout. Most
samples were small and several authors sell related products.

## What an agent reads

Bytes measured with `wc -c` at `e8ce9d2f`. The parent `skills/dev/SKILL.md` (12,228 bytes) is read in every case and
is left out of both columns.

| Task | Today | After: before building | After: final check |
|---|---:|---:|---:|
| Landing page | 105,506 in 13 files | 44,152 in 7 files | 49,711 in 5 files |
| App screen, C2 | 41,801 in 3 files | 11,328 in 3 files | 11,292 in 3 files |
| Small fix | 57,287 in 4 files | 7,826 in 1 file, plus one topic file | 494 in 1 file |

How "today" was counted, since the skill has no single list:

- **Landing:** `SKILL.md`, the files its Direction, Copy and Build rows name, the copy registers and tells, the
  concept procedure, the build topic index, render grounding and full pre-flight. The topic index then points a
  landing page at seven more files (113,606 bytes) that are not in the figure.
- **App screen:** `SKILL.md`, CRUD UI and anti-slop, as `SKILL.md:54` says. An agent that follows the Build row and the
  production row instead reads 64,400 bytes.
- **Small fix:** `SKILL.md` plus the three files in the Build row. The skill never tells a small fix to stop earlier.

"After" uses the drafted text for `SKILL.md` and the process, the caps in the acceptance table for aesthetics, layout
and anti-slop, and today's sizes for the rest. The final check counts the lint README, anti-slop and copy tells
(landing only), render grounding and pre-flight. Measure again when the files exist. Total Markdown is 641,954 bytes in 92 files today and falls to
75 files, with 121,555 bytes deleted and one new file of 5,520 bytes, before the smaller edits below.

## The process

NEW `references/direction/direction-process.md`, complete text:

````md
# Finding a direction (UX-DIRECTION-01, DEFAULT)

Read this before building a new or redesigned surface whose look is still open: a landing page,
a brand page, a new product, a new main screen. Skip it for a small fix, and for a screen inside
an existing design system, which follows that system. The brief, the brand and an existing
`DESIGN.md` win over everything below. A finished design from the user replaces steps 1 to 5.

If the request is only an adjective ("clean", "모던하게"), do not translate it into preset fonts,
colors or radii. Ask one question if the answer would change the structure. Otherwise state your
assumption and continue.

## 1. Find one scene or fact

Read the brief, the product and the repository. Write one sentence that is true of this product
and hard to say about another: a moment in the user's day, an object they handle, the order in
which things happen, a number that matters to them.

- Put a competitor's name in the sentence. If it still holds, look again.
- Take it from the brief, the repository or a source you opened. Never invent it.
- If nothing specific exists, ask for one fact. If nobody can answer, use the product's main
  task, step by step, as the scene.

## 2. Write down the habit version

In five lines, describe the page you would make from the category name alone: first viewport,
order of the rest, type, color, images and motion. Steps 3 and 4 are checked against it.

## 3. Draft three directions

Each direction starts from the scene and answers five questions in a few lines:

1. What does the visitor see first?
2. What decides the order of everything after it?
3. What can the visitor do or change?
4. What carries the proof?
5. What does color mean here, and what does motion show, if anything?

Any two directions must differ in at least two of questions 1 to 4. A different palette, font,
radius, theme or wording is the same direction. Text or rough sketches are enough. Generated
images are optional.

## 4. Check for sameness

Drop or rework a direction when any answer is yes:

- Does its first viewport and its order match the habit version?
- Could another product use it after changing only the name, the words and the colors?
- Could someone guess it from the category, or from the obvious opposite of the category's
  usual look?

Choose one direction. Do not blend them, because blending returns to the average. The user chooses
when they are present and want to. Otherwise choose, and record the reason and the two rejected
directions.

## 5. Study one reference

Open one real example and look at it rendered. A reference from the user comes first. Otherwise
pick one that solves the same structural problem, preferably outside the product's category.
Galleries help to find a site, and the evidence is the live page.

Write three to five decisions in this form: what it does, why that works there, what we do for our
scene instead. Take the reasoning only. Never copy its layout, words, palette values, assets or
signature element. Captures follow [reference capture](../build/reference-capture.md). If nothing
can be opened, record "no reference" with the reason and continue.

## 6. Keep a short record

Put this in `DESIGN.md` or the plan. The reviewer and later sessions read it. When the plan has a
numbered research record, link this record from there. `DESIGN.md` alone does not replace it.

```text
Scene or fact:      <sentence> (source)
Habit version:      <one line>
Structure:          <first view, order, action, proof>
Rejected:           <direction and reason> / <direction and reason>
Reference:          <URL or file, date opened>, <decisions>
Color means:        <one meaning>
Motion shows:       <one thing, or none>
Must not break:     <language, accessibility, performance, existing system>
```

## 7. Build, look, get it criticized

Build the whole surface with real content before polishing any part. Then run rounds:

1. **Capture** the first viewport and the full page at 1440 and 390 px wide. Confirm that the page's
   `innerWidth` is that number, because a small headless window can lay out wider than its image.
   Open every image with `view_image`. An image nobody opened is not evidence.
2. **Critique** by an agent that did not build it. Give it the brief, the record and the captures.
   Leave out your reasoning and the lint rules. Ask:
   - From the first viewport, what is this and what can I do?
   - Where do I see the scene or fact?
   - Which parts could move to another product unchanged?
   - What is broken, unreadable or untrue at each width?
   - Which three changes matter most, and where exactly?
3. **Change** the page, or reject a point with a reason tied to the brief or the scene.
4. **Capture again** and compare with the previous round.

Do at least two rounds and at most four. If the critic finds the structure generic, go back to
step 3 instead of polishing. After round two, stop when no important change is left. After round
four, stop and report what is still open. If no second agent is available, answer the questions
yourself in writing and report "not independently reviewed".

## 8. Lint last

When the direction holds, run the [lint scripts](../../scripts/README.md) and the accessibility and
overflow checks, and read [anti-slop](../build/anti-slop.md) once against the captures. These find
defects. They do not choose a look. Fix defects without changing the scene or the structure, and
capture again if a fix is visible. Report a check that did not run as not run.
````

Notes for the implementer:

- One file owns the whole process so that no second procedure can disagree with it.
- When the work passes P>A, the numbered research record in the plan unit, usually `001_research.md`, links the design
  record. `DESIGN.md` alone does not pass the gate. The attestation names the numbered file, and that file itself needs
  the sections from [040](040_research_gate.md): the opened reference with its date under `Sources`, the three directions
  under `Alternatives`, and what the study changed under `Decisions changed`. A deep record also needs
  `Counter-evidence`. Do not add a second gate.
- The critic is a normal subagent dispatch, and dispatch rules stay in `cxc-pabcd`. A builder that cannot spawn
  returns its captures and the record to its parent, which sends them to a critic.
- This critic judges the idea. The rule-based visual check in `cxc-qa` stays as it is and runs with the final check.

## SKILL.md

MODIFY `SKILL.md` (7,268 bytes today, 7,826 with the text below, cap 8,200, router limit 10,240).

**Mode table, lines 19 and 21.** Before, the Direction row starts with intent discovery and Design Read, and the
Build row starts with routing defaults, anti-slop and aesthetics. After:

```md
| **Direction** | The look is open: a vague brief, a new or redesigned surface, a brand or logo. Also IA and UX states | [Finding a direction](references/direction/direction-process.md) when the look is open, otherwise the matching reference below |
| **Build** | HTML/CSS/components, responsive, motion, accessibility wiring, framework code | [Routing defaults](references/build/routing-defaults.md), [aesthetics](references/build/aesthetics.md) |
```

**Lines 26-32, "House defaults".** Replace the section with:

```md
## Reading order

| Task | Before building | After the first capture |
|---|---|---|
| Landing or brand page | [Finding a direction](references/direction/direction-process.md), [copy process](references/copy/copy-process.md), [registers](references/copy/copy-registers.md), [routing defaults](references/build/routing-defaults.md), [aesthetics](references/build/aesthetics.md), [layout](references/build/layout-discipline.md) | Critique rounds, then lint, [anti-slop](references/build/anti-slop.md), [copy tells](references/copy/copy-tells.md), pre-flight |
| App screen | [Routing defaults](references/build/routing-defaults.md), [CRUD UI](references/build/crud-ui.md). Dashboards add [density](references/build/product-density.md). A new product's main screen adds [finding a direction](references/direction/direction-process.md) | Lint, the rule each finding names, pre-flight |
| Small fix | The one reference for the thing being changed | Render the changed state |

Lists of unwanted patterns are for checking a finished screen. Reading them first gives no direction.

## House checks

Checked on the finished screen. The brief can override them.
- Controls stay neutral unless the design record gives a color one meaning: FE-COLOR-RESTRAINT-01 in [color system](references/build/color-system.md).
- No one-sided accent bars: FE-SIDE-ACCENT-01 in [anti-slop](references/build/anti-slop.md).
- A left-aligned headline never sits beside an empty half: FE-HERO-ALIGN-01 in [layout discipline](references/build/layout-discipline.md).
- Korean marketing copy on owner surfaces follows the owner register: [copy registers](references/copy/copy-registers.md).
```

**References table and the rest.**

| Line | Change |
|---|---|
| 40 | `Production assets and icons`, linking asset handoff and icon strategy only |
| 42 | `Color, states, IA, branding, mobile`, same link |
| 45 | `A topic no other row covers`, same link |
| 47 | Delete the design intake row |
| 54 | Delete the first sentence. The reading order replaces it. Keep "Other surfaces: ..." |
| 90-92 | Delete the Visual Concept Exploration section (UX-CONCEPT-GEN-01) |
| 96 | Start with "New surfaces: two to four critique rounds recorded, or the reason there were fewer." |

Update `last-verified`. The description and `agents/openai.yaml` stay unchanged, so routing does not move.

## Delete list

Eighteen files, 121,555 bytes. No other skill links to or names any of them. One test
names `anti-slop-enforcement.md`.

| DELETE | Bytes | Why, and what survives |
|---|---:|---|
| `references/direction/intent-discovery.md` | 3,580 | Default kit. The one-question rule moves to the process |
| `references/direction/intent-discovery-ladder.md` | 4,526 | Mood, shape and density answers mapped to CSS |
| `references/direction/design-read.md` | 6,293 | Dials and tuples. The short record replaces it |
| `references/direction/design-read-example.md` | 1,208 | Filled-in tuple |
| `references/direction/concept-exploration.md` | 4,047 | Five named styles, then a blend |
| `references/direction/design-isms.md` | 14,605 | Style catalog with CSS. Glass mechanics stay in `liquid-glass.md` |
| `references/direction/design-trends.md` | 13,332 | Dated popularity counts, which pull toward the common choice |
| `references/direction/product-personalities.md` | 7,775 | Brand tokens to copy. A named product is now opened and studied |
| `references/direction/compositional-patterns.md` | 17,969 | Fifteen ready compositions |
| `references/direction/layout-macrostructures.md` | 3,285 | Generic grid snippets |
| `references/direction/design-award-sources.md` | 11,451 | Gallery guide. The process keeps one sentence on galleries |
| `references/direction/korean-design-vocabulary.md` | 4,080 | Adjective-to-token tables. Hangul rules stay in `korea-2026.md` |
| `references/build/iterative-design.md` | 4,483 | Merged into rounds and the no-blending rule |
| `references/build/prototype-variants.md` | 2,249 | Variant switcher mechanics. Text or sketches are enough now |
| `references/build/design-intake.md` | 4,569 | Dials and a second intake. Rule classes stay in the role file |
| `references/build/section-level-sourcing.md` | 8,946 | Building a page from per-section examples |
| `references/build/anti-slop-enforcement.md` | 6,521 | Summary of `anti-slop.md`. FE-HERO-01 and FE-AI-TELL-01 move there |
| `examples/README.md` | 2,636 | No file links to it. Its accent button breaks FE-COLOR-RESTRAINT-01 |

IDs removed with them: UX-DEFAULT-ISM-01, UX-DIAL-PRESET-01, UX-IMAGE-FIRST-01, UX-CONCEPT-GEN-01, UX-INTENT-01,
UX-AUDIENCE-01 and UX-TYPE-01. New ID: UX-DIRECTION-01.

## Rules that stay

These can be checked on a finished page and do not pick a look.

- **Access and function:** contrast, focus, target size, reduced motion, states, overflow, wrapping, Hangul line
  breaks, WCAG 2.2 AA.
- **Truth:** no invented figures, names, quotes, screenshots or charts. Declared motion exists.
- **Defects with a lint ID:** all current `ui-lint` and `copy-lint` rules. Neither script changes.
- **Tool density:** FE-DENSITY-01, FE-NEUTRAL-RAMP-01 and FE-BENTO-APP-01, for dashboards and admin screens only.
- **Signs of habit:** FE-REFLEX-TEST-01, FE-SLOP-CONSENSUS-01, FE-CONVERGENCE-01, read against captures.

## Edits to kept files

### Load-bearing text

**`references/build/layout-discipline.md:11-72`.** Delete the centered default, the 50:50 split, the composition table
and FE-HERO-LIGHT-CENTER-01. Replace with:

```md
## Hero composition

**Alignment (FE-HERO-ALIGN-01, DEFAULT).** The chosen direction decides alignment and proportions.
Check the render: a left-aligned headline must not sit beside an empty half. Something in the other
half, behind the text or directly below has to carry weight.

**Split heroes (FE-HERO-SPLIT-01, DEFAULT).** A split hero is fine. The defect is a boxed, generic
screenshot or device frame that shows nothing real. Show a real product state, an authored graphic
or a photograph.

Apps, dashboards and tools do not open with a hero.
```

In the same file:

- `:79-83` becomes "Do not repeat one section layout without a reason in the content." The quota of four layout
  families goes.
- `:88` and `:96` are deleted. They excuse zigzag rows and set a quota for cell backgrounds.
- `:144` is deleted. It gives every section the same headline, paragraph and visual.
- `:146` changes "Design Read" to "design record".

**`references/build/color-system.md:139-143`.** Before: "Allowed only when the brief explicitly names a brand-colored
action." After:

```md
**Colored primary (the only hue exception).** Allowed when the brief names a brand-colored action, or
when the design record gives that color one meaning and the action carries it. Write that reason in
the `brand-primary` comment that `ui-lint` reads. Then exactly one filled primary in the active view,
color on the fill only, label and glyph white or ink, no gradient or glow, every other control
neutral. A logo color alone is not a reason. No row of rival colored actions.
```

The lint already accepts a reason in that comment and still fails a second hue, so code and fixtures stay as they
are. Line 44 changes its comment to match.

**`references/build/motion.md:22-51` (FE-MOTION-BUCKET-01).** Delete the floor of two scroll effects at lines 17, 33-36
and 48-50. Landing text becomes:

```md
- **LANDING**: scroll-driven motion is optional, with a ceiling of about 4 distinct moments. Each one
  shows what the design record says motion shows. If the record says none, ship none.
```

In the same file:

- Zero scroll-driven motion in tools stays.
- Remove "(Level N+, or Level 5+ when needed to satisfy the FE-MOTION-BUCKET-01 landing floor)" from the nine headings at
  193-596 and the sentence at 605-607. Remove the other level labels and `:53-61`, but keep the list of transition
  properties at `:58`.
- Delete the Creative Arsenal, `:1033-1043`, and the soft background with capsule label, `:748-775`, which is one
  company's look written as a recipe.
- Rewrite `:1090-1100` as "Motion named in the design record must be visible on the page, and motion on the page must
  be named in the record." At `:1109-1115`, delete the required entrance and keep reduced motion as mandatory for any
  motion.

**`references/build/aesthetics.md`.** Delete `28-99` (serif trend, font rotation and pairs, fluid scale), `105-138` (color
rules and palettes), `155-162`, `166-178`, `216-223` and `254-287`. Rewrite `145-153` to point at the design record and
the hero check. This leaves about 7,270 bytes. Add two lines under Typography:

```md
- The design record names the job of the type. Choose a face for that job, check that it covers the
  page's scripts and weights, and confirm its license.
- Italic letters with descenders need line-height 1.1 or more so they do not clip.
```

**`references/build/anti-slop.md`.** Add this opening: "Read after the first capture. These are defects to look for. They do
not describe a good page." Then:

- Delete replacement recipes at `19`, `51`, `180-187`, `329`, `331`, `333-334`, `354` and `381`. Line 329 also recommends a
  placeholder service that FE-PLACEHOLDER-IMG-01 bans.
- Delete the premium palette ban, `148-162`. `slop-consensus-2026.md` already lists that cream, serif and clay group.
- At `271`, drop the pointer to the deleted serif section.
- Shorten `136` to "Let imagery, data or material supply other hues."
- Delete the Anti-Convergence Rule and the redesign order, `385-407`. Rotating fonts and themes changes the surface and
  leaves the structure alone.
- Move in FE-HERO-01 (`anti-slop-enforcement.md:15-21`) and FE-AI-TELL-01 (`:55-56`). Reduce the hero rules to three: the
  main message and action are visible at 1440 and 390, the next section is hinted at, and proof or pricing is not
  squeezed in as filler.

### Smaller edits and link repair

| MODIFY | Change |
|---|---|
| `references/direction/topic-index.md` | Remove rows 5-11, 26 and 28 and section 3 (`32-38`). Add the process as the first row |
| `references/build/topic-index.md` | Remove rows 8, 22, 23 and 30. In 6, 9, 19, 29 and 42 drop "variant generation", "AI-brand grammar", "organic bg + capsule label", "hero composition grammar" and the isms |
| `references/direction/role-boundaries.md` | `:3` links to `../build/anti-slop.md#emoji-slop-critical`. `:5` says "design record". `:26-29` keeps UX-STYLE-01, drops the catalogs and states which objective gates stay strict without the intake link |
| `references/direction/experience-audit.md:82` | Link to `direction-process.md` |
| `references/direction/visual-hierarchy.md` | `:34` drops the removed ID. `:112-113` are deleted because their targets are gone |
| `references/direction/icon-strategy.md` | `:3-24`: replace the density matrix and Phosphor default with "Use the project's set. Otherwise choose one set that covers the needed glyphs." Keep the three layers |
| `references/direction/design-system-bootstrap.md` | `:12-31`: replace radius, shadow and Geist values with `<from the design record>`. Keep names, spacing, z-index and extension rules |
| `references/build/implementation.md` | `:6` drops Zinc/Slate. `:8-10` points to the record. `:34-37` and `:42` drop the Phosphor default |
| `references/build/asset-requirements.md` | `:248-255` picks one candidate. `:469` drops "MUST vary". `:476-506` (anchor rotation and the concept link) is deleted |
| `references/build/visual-verification.md:15-26` | Require a matching `innerWidth`. Replace the scroll floor with the ceiling |
| `references/build/visual-audit-loop.md:8` | Drop the link to the deleted enforcement file |
| `references/build/preflight-full.md` | `:9` links to `anti-slop.md`. `:14` (four layout families) is deleted |
| `references/build/product-density.md:20` | "design record" replaces "Design Read" |
| `references/build/korea-2026.md:119-120` | Drop the removed light hero ID. Keep the size limit |
| `references/build/reference-capture.md:139-142` | Use a generic example in place of `design-isms.md` |
| `references/stacks/react.md:200,270` | "design record". The mobile fallback applies without a dial |
| `references/stacks/astro.md:8`, `svelte.md:8`, `vanilla.md:4` | Repair the stale `core/` paths: aesthetics before building, anti-slop after the first capture |
| `scripts/README.md:40` | FE-AI-TELL-01 links to `anti-slop.md` |
| `plugins/codexclaw/skills/qa/references/visual-qa.md:11-12` | Name `references/build/anti-slop.md` and `references/build/visual-verification.md`. The current section number and path are stale |
| `plugins/codexclaw/skills/pabcd/references/catalog-discovery.yaml:28-35` | See below |
| `plugins/codexclaw/skills/interview/references/catalog-configurator.md:26-28` | "Ask what the user prefers and record it as input to the dev-design direction process." |

The YAML section becomes:

```yaml
design_methodology:
  primary: direction_process
  ref: "skills/dev-design/references/direction/direction-process.md"
  note: "Answers below are user preferences and constraints. They do not choose the structure."
```

The six interview questions stay because the user answers them. The YAML has no code consumer.

Consumers checked and left alone:

- `port-provenance.json`, `inventory.json`, the agent role files, the redirect skills and the docs-site pages name the
  skill folder only.
- `dev-visualizer/reference/artifact-composition.md` names `anti-slop.md` and FE-SIDE-ACCENT-01, which both remain.

## Tests

**MODIFY `plugins/codexclaw/test/design-lint.test.mjs:67`.** Remove `build/anti-slop-enforcement.md` from the corpus. The
assertion stays, so it proves FE-AI-TELL-01 was moved and not lost.

**NEW `plugins/codexclaw/test/design-direction.test.mjs`:**

```js
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const skills = join(dirname(fileURLToPath(import.meta.url)), "..", "skills");
const design = join(skills, "dev-design");
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const text = (file) => readFileSync(file, "utf8");
const docs = (dir) => walk(dir).filter((f) => /\.(md|ya?ml)$/.test(f));

test("removed look recipes stay removed, including plain-text mentions", () => {
  const gone = /UX-DEFAULT-ISM-01|UX-DIAL-PRESET-01|UX-IMAGE-FIRST-01|UX-CONCEPT-GEN-01|FE-HERO-LIGHT-CENTER-01|FE-IMAGE-ANCHOR-ROTATION-01|DESIGN_VARIANCE|MOTION_INTENSITY|VISUAL_DENSITY|intent-discovery|design-read|concept-exploration|design-isms|design-trends|product-personalities|compositional-patterns|layout-macrostructures|design-award-sources|korean-design-vocabulary|iterative-design|prototype-variants|design-intake|section-level-sourcing|anti-slop-enforcement/;
  for (const f of docs(skills)) assert.doesNotMatch(text(f), gone, f);
});

test("shipped skills do not name the owner's reference site", () => {
  for (const f of docs(skills)) assert.doesNotMatch(text(f), /trygoat/i, f);
});

test("reading sets stay within their byte caps", () => {
  const size = (paths) => paths.reduce((n, p) => n + statSync(join(design, p)).size, 0);
  const landing = ["SKILL.md", "references/direction/direction-process.md", "references/copy/copy-process.md",
    "references/copy/copy-registers.md", "references/build/routing-defaults.md",
    "references/build/aesthetics.md", "references/build/layout-discipline.md"];
  const app = ["SKILL.md", "references/build/routing-defaults.md", "references/build/crud-ui.md"];
  assert.ok(size(landing) <= 46000, String(size(landing)));
  assert.ok(size(app) <= 11800, String(size(app)));
  const router = text(join(design, "SKILL.md"));
  for (const p of landing.slice(1)) assert.ok(router.includes(p), p);
});
```

The mechanical checks above cannot tell whether a page is fresh. That is what the comparison is for.

Commands, from the worktree root:

```bash
node --test plugins/codexclaw/test/design-direction.test.mjs plugins/codexclaw/test/design-lint.test.mjs
node plugins/codexclaw/scripts/check-prompt-architecture.mjs
node plugins/codexclaw/scripts/inventory.mjs --check
npm test
npm run gate
```

The architecture check resolves Markdown links but skips names inside backticks. The first new test covers those.

## Blind comparison

Agents run this locally after the text is final. It uses two briefs and three conditions, with one build each,
for six pages. This sample cannot prove general quality. It only decides which route wp5 ships.

| Condition | Skill given to the builder |
|---|---|
| Old | `plugins/codexclaw/skills` exported from `e8ce9d2f` |
| New | The same folder exported from the wp5 result |
| None | No skill path |

**Briefs.** All facts are fictional and are given to every builder word for word.

1. *Landing, Korean.* 우산수선소. 고장 난 우산을 우편으로 받아 고친다. 살대, 손잡이, 천 수선. 8,000원부터 22,000원.
   도착 후 영업일 5일 안에 발송. 교체한 부품은 봉투에 담아 함께 돌려준다. 목표는 수거 신청.
2. *App screen, English.* Courier dispatch desk for a blood bank. Twelve runs today. Units must arrive within four
   hours of leaving the fridge. Runs are waiting, moving or late. The main action is to reassign a run.

**Setup.** Work in `~/.cache/codexclaw/scratch/design-compare/`. Export the skills, then give each build its own empty
folder with a neutral random name:

```bash
root=~/.cache/codexclaw/scratch/design-compare
mkdir -p "$root/old" "$root/new" "$root/runs"
git archive e8ce9d2f plugins/codexclaw/skills | tar -x -C "$root/old"
git archive <wp5-commit> plugins/codexclaw/skills | tar -x -C "$root/new"
```

If wp5 is not committed yet, copy the working `skills` folder and record its file hashes.

**Isolation.** Each build is a fresh process:

```bash
codex exec --ephemeral --skip-git-repo-check --sandbox workspace-write --web-search live --subagents \
  --disable plugins --disable memories --disable hooks \
  -C "$root/runs/<random-name>" --json -o "$root/runs/<random-name>.last.txt" - < "$root/<random-name>.prompt.txt"
```

With those three features disabled, `codex debug prompt-input` on 2026-12-24 listed no codexclaw or other design skill.
Save that output with the results. The global `~/.codex/AGENTS.md` and personal utility skills still load in all three
conditions.

The prompt is the brief plus "Build one self-contained `index.html`. It must work at 1440 and 390 px." The old and new
conditions add one line, "Read `<folder>/plugins/codexclaw/skills/dev-design/SKILL.md` and follow it." Before the six
builds, run one throwaway build to prove that Chrome starts inside the sandbox. If it does not, use one other setting
for all six and record it.

**Limits.** Same model, effort, tools and starting files for all six, run in shuffled order. Forty minutes per build. A
build stopped at the limit is judged as it stands and marked. No reruns for a disappointing page. A run that dies from
an outside error is repeated once and noted. Record model, effort, Codex version, wall time, tokens, critique rounds
and exit status.

**Captures.** The runner captures the first viewport and the full page at 1440 and 390 px, with the same script for all.
Chrome with `--window-size=390,844` reported `innerWidth` 500 on this Mac while saving a 390 px image, so that is not a
mobile capture. A 390 px wide iframe in a larger window reported 390. Use that or browser emulation, and log
`innerWidth`.

**Judges.** Two new agents that built nothing and did not write the skill. Each judges both briefs from the captures, under
labels A, B and C shuffled per judge and brief. The label key stays in a file the judges are not given. For each brief they
return JSON with:

1. A ranking without ties, for the question "Which would you ship for this product?"
2. For each page, what could move to another product unchanged.
3. For each page, defects that block reading or the main action.

**Consequence, fixed before the first build.** Each judge's ranking gives one vote per brief between new and old, so there
are four votes. New beats old with at least three. Two to two is not a win.

| Result | Action |
|---|---|
| New has three or four votes | Ship the new route for both surfaces |
| New has two votes or fewer | Revise the process once. Rerun each brief where new did not get both votes, with all three conditions and two new judges |
| A rerun brief gives new both votes | Ship the revised route for that surface |
| A rerun brief gives new one vote or none | Restore the old default route for that surface and report it |

There is no second revision. The rank of the "none" condition and any blocking defect are reported next to the votes and
do not change the action. A blocking defect in a shipped route is fixed like any other defect.

**Restoring a route.**

- *Landing page:* revert the landing commit described under "Order of work". That brings back the old direction files, hero
  and scroll defaults, the landing reading row and the matching test expectations.
- *App screen:* put CRUD UI and anti-slop back before building in the app reading row. No deleted file is needed. Adjust the
  app byte cap in the test.

Results go to `051_design_comparison.md` in this unit: the table of runs, votes, reasons, defects, limits, capture hashes and
the action taken.

**What this cannot show.** Six pages and one build per cell cannot separate skill from luck, and cannot prove general
quality. The judges are models and may share the builder's habits. A rerun uses a brief the revision has already seen, which
favors the new skill. Time is reported next to the votes because the skill may lengthen runs. The owner's own choice between
unlabeled pages outranks the agent judges and can be added later.

## Result and revision

**Round 1.** Two judges ranked the six pages of the first comparison.

| Brief | Votes for new | Votes for old |
|---|---:|---:|
| App screen | 2 | 0 |
| Landing page | 0 | 2 |

New has two of four votes, which is not a win. The fixed action is one revision.

**What mattered more than the votes.** All six pages, including the ones built without a skill, had the same skeleton
for their brief.

- Landing page: headline on the left, illustration on the right, a strip of three facts below.
- App screen: table, map and side panel.

The new process did not prevent this. The builder wrote three directions in prose that differed only in what the
illustration shows, and accepted them as different. The critic never saw the habit version, so it could not report that
the page had kept it.

**Changes to the process.**

| Cause | Change in `direction-process.md` |
|---|---|
| The habit version was a description | Step 2 draws it as grey boxes with positions and sizes, at 1440 and 390 px, plus the page order |
| Prose hid equal layouts | Step 3 renders each first viewport as grey boxes and views it next to the habit version. The same skeleton counts as the habit version, whatever the picture, copy or color |
| The safest direction won | Step 4 chooses the skeleton that comes from the scene while the main task stays clear |
| Rework had no end | Step 4 allows one rework, then the most specific direction with its weakness recorded |
| The critic lacked the habit version | Step 7 hands it over and asks about the skeleton first. A yes returns the build to step 3 before polishing and counts as a round |
| App screens skipped the check | Data-heavy screens with an open layout read the process. The working order of the job decides the main object |

**Changes from the wp5 review.**

| File | Change |
|---|---|
| `copy-process.md` | The design record decides the first view and the page order. The reader's questions are a check on the words |
| `layout-discipline.md`, `mobile-ux.md` | No mandatory stacked mobile hero, image height, type size or word limit. `mobile-ux.md` was not in the review and repeated the same rule |
| `slop-consensus-2026.md` | Three or more structural tells go back to critique. Other tells are fixed directly |
| `catalog-discovery.yaml` | `implies_token` removed from all 13 answers. Nothing read it |
| `ui-lint.mjs`, its README | The message names the design record as a valid source for a colored primary. The `brand-primary` comment already passed |
| `SKILL.md` | A vaguely described component gets its usual name and behavior stated before it is built |

**Tests.** `design-direction.test.mjs` checks the box layouts, the order of the critic's questions, the app route, the removed
layout rules and that no shipped skill names the briefs. `design-lint.test.mjs` checks a colored primary with and without a
recorded reason. These tests check the text. They cannot show that builders will leave the habit skeleton.

**Round 2.** The revised skill was compared again on both briefs.

| Brief | Votes for new | Votes for old | Freshness scores for new |
|---|---:|---:|---|
| Landing page | 2 | 0 | 4 and 3 |
| App screen | 2 | 0 | 2 and 2 |

New has four of four votes, so the new route ships for both surfaces.

**What round 2 did not fix.** All pages still shared one skeleton. The logs show why. The builder wrote the habit
version itself and misjudged it. On the app brief it called a KPI dashboard the habit, so its usual table, map and side
panel passed as new.

**Change after round 2.** The plan allowed no second revision. The coordinator asked for this small follow-up after the
decision to ship, and it does not change the votes.

- Step 2 takes the habit layout from a fresh low-cost subagent that sees only the brief. Without a subagent the builder
  draws it and says so in the record.
- Step 4 compares every direction with that layout, region by region.
- On a data-heavy screen usefulness wins. A familiar skeleton may stay when the record says so openly, and the critic then
  does not send it back.

**Limits.** This small sample proves neither general quality nor freshness. Round 2 used briefs the revision had already
seen. The text after round 2 has not been compared, so its effect on the shared skeleton is unknown.

**Restoring after the revision.** The revision and the change after round 2 are two commits on top of the landing commit. To
restore the landing route, revert the newer one, then the revision, then the landing commit. The review fixes go with it and have to be applied again.

## Acceptance

| # | Condition | How it is triggered | What is observed |
|---|---|---|---|
| 1 | One process, recipes gone | New test, first case | Pass. Restoring any deleted name makes it fail |
| 2 | Reading sets are smaller | New test, third case, and `wc -c` | Landing at most 46,000 bytes and app at most 11,800 before building |
| 3 | File caps hold | `wc -c` | `SKILL.md` 8,200, process 6,325 (6,000 before the revision), aesthetics 7,800, layout 8,900, anti-slop 30,000 |
| 4 | No broken links or lost rule IDs | Architecture check and design lint test | Both pass |
| 5 | Lint behavior is unchanged | `git diff --stat` on `scripts/*.mjs` and `scripts/fixtures` | Only two message texts changed in the revision, no rule changed, existing fixtures pass |
| 6 | D11 holds | New test, second case | No match in shipped skills |
| 7 | An open brief runs the process | New condition, landing brief | A record with a scene, two rejected directions and an opened reference, plus captures from at least two rounds and a separate critic |
| 8 | A small fix stays small | Fresh agent with the new skill, asked to correct clipped button text on one supplied page | The command log shows no read of the process or anti-slop, and the changed state was rendered |
| 9 | A screen in an existing system does not invent a look | Fresh agent adds a list screen to a small supplied app with tokens | It uses the existing tokens and writes no new direction |
| 10 | The comparison ran as written | `051_design_comparison.md` | Six runs and any reruns accounted for, key opened after judging, the fixed action taken, limits stated |

If a surface goes back to its old route, the parts of rows 1 to 3 and 7 that describe that surface no longer apply. The report
lists them as not met.

## Order of work

1. Write the process and the new `SKILL.md` sections.
2. Move FE-HERO-01 and FE-AI-TELL-01, then edit the kept files.
3. Delete the eighteen files and repair the references.
4. Add the test, change the lint test, and run the commands.
5. Run rows 7 to 9, then the comparison.

Make two commits so that one surface can be restored alone. The first holds the app and small-fix reading rows, the later
reading of anti-slop and the stale path repairs. The second, the landing commit, holds the process, the deletions, the hero,
scroll, palette and font edits, the interview wiring and the tests that depend on them. Each commit passes the checks.

## Downstream sync

`noslopdesign` copies this folder every Monday from the default branch. Its sync removes files that were removed here,
except files it owns. No action is authorized there in this unit, so this is a note for whoever ships the release:

- Its own `SKILL.md` links to `intent-discovery.md`, `design-read.md`, `concept-exploration.md` and `design-intake.md`. Its link
  check will fail and open a "Sync from CodexClaw is blocked" issue until that file is updated.
- Its own `iterative-design.md` names `prototype-variants.md` and UX-CONCEPT-GEN-01, and its `design-md.md` names
  `iterative-design.md`. Those need the new process.
- Its house defaults repeat the centered hero rule.
- The process text was run through its current rewrite rules and left no blocked internal reference. Check the
  finished `SKILL.md` edits and other files the same way.

The downstream paragraph in `README.md:264` and its translations stays correct.

## What is lost

- **Two owner choices from the 2026-11-21 blind tests become advice for the individual page.** Centered short heroes won
  4 of 4, and the 50:50 split won over 55:45. They are no longer defaults. The empty-half check remains and the evidence stays in
  `devlog/_plan/261121_visual_skill_refresh/010c_ab_round3_and_alignment.md`.
- **Neutral buttons get a second exception.** A design record can now justify one colored primary. The lint can see that a
  reason exists but cannot judge it.
- **Style vocabulary and brand token sets are gone.** For "make it like product X", the agent opens X. Without web access
  it has less to go on than before.
- **Landing pages may ship with no scroll effects.**
- **A surface may keep its old route.** If the new route loses twice, that surface keeps the sameness problems listed at
  the top, and the final report says so.
- **New surfaces take longer.** Critique rounds and a second agent cost time and tokens. The comparison records how much.
- **Owner copy register is unchanged.** It still prefers certain Korean headline shapes on owner surfaces, which can make
  those headlines alike.

## Diagnostic after the last revision (2026-12-25, commit 57996322)

One extra build per brief, outside the comparison. Both builders asked a fresh agent for the habit layout. The landing page still
came out as text left, picture right and three facts below on desktop. The app screen again used table, map and side panel. So the
process improves product fit and clarity, as the blind votes show, but it has not been shown to produce a new page structure. This stays open.

**The skill doesn't need a rebuild.** The bans mostly stayed the same between 2026-11-21 and 2026-12-26. What changed is browser support, plus new tests showing which signs of machine-made pages are real and that design skills help some models and hurt others. I read dev-design locally and changed nothing.

[O] = opened, [N] = not opened (search excerpt only).

## Fix now: `references/build/platform-2026.md` is out of date
Source: https://web-platform-dx.github.io/web-features-explorer/newly-available/ and its per-feature pages [O]

| Feature | dev-design says | Now |
|---|---|---|
| Anchor positioning | Baseline since 2026-09 | Newly available since 2026-12-08 |
| Cross-document view transitions | Firefox partial | Newly available since 2026-12-08 |
| `<dialog closedby>` | Not in Safari | Newly available since 2026-12-14 |
| `field-sizing` | Chromium + Safari | Newly available since 2026-06-16 |
| `text-wrap: pretty` | Baseline | **Limited: no Firefox support** |

- **Worth adding:** `popover="hint"` and font metric overrides (both 2026-12-14). `text-wrap: balance` became widely available on 2026-11-13.
- **Still limited:** customizable select, scroll-state queries, scroll-triggered animations, grid lanes, `interestfor`, `corner-shape`, CSS `if()`.
- **Against:** "newly available" covers only current browsers, and Safari 27.3 is 12 days old. Keep the guards.

## Design skills
Stars as of 2026-12-26, for the whole repository.

| Skill | Change since 11-21 | Do / avoid |
|---|---|---|
| Taste Skill, 133.6k | v2.6.0, 12-17 | Use real material, study three peers, check in a browser, build at least eight sections. Avoid eyebrows, accent italics, 01/02, card trios, glow, unrequested serif. |
| Impeccable, 130.9k | v4.11 to v4.13.21 | 63 fixed checks. New: three layout sketches for new pages, hover-shift check, measured alignment. |
| Anthropic frontend-design, 212.3k | **None**; last edit 09-03 | Plan, compare with the brief, build, critique. Avoid cream/serif/terracotta, near-black with acid accent, identical cards, caps labels. |
| Vercel guidelines, 1.5k | **None**; last commit 10-05 | Focus, forms, URL state, reduced motion. Little on taste. |
| Google gemini-frontend-design (newer) | v1.0.0 | No reflex beige, two font families, three body sizes, no hero on tools. |
| Google DESIGN.md, 30.3k | 0.5.0, 12-11 | A token and spec format, not a taste guide. |
| Emil Kowalski, 68.2k | `ui-research` added 12-17 | Measure real products; never cite them from memory. |
| unslop, 33.8k | Commits to 12-18 | Audit, set direction, then fix in passes. |
| Hallmark, 72.8k | None; last commit 11-11 | Tiered checks, separate reviewer. |
| UI UX Pro Max, 171.9k | Fixes to 12-26 | Rules not read. |

Sources, all [O]:
- https://github.com/Leonxlnx/taste-skill/releases/tag/v2.6.0
- https://impeccable.style/changelog/
- https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- https://github.com/vercel-labs/web-interface-guidelines
- https://github.com/google-gemini/demolab
- https://github.com/google-labs-code/design.md/releases
- https://github.com/emilkowalski/skills
- https://github.com/heydamir/unslop
- https://github.com/Nutlope/hallmark
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill

An open, unmerged pull request would add a browser check to Anthropic's skill (12-24): https://github.com/anthropics/skills/pull/2481 [O]

OpenAI's undated GPT-6.2 guide says to prefer realistic images and remove decorative numbering, filler badges and copy that restates the interface: https://developers.openai.com/api/docs/guides/latest-model/gpt-6.2-astra [O]

## Do these skills work?
- **slop-bench** (1,600 pages, updated 12-24): https://github.com/dailydotdev/slop-bench [O]. Lower is better.
  - With no skill, Opus 5.6 scores 9.3, and 11 of 18 skills do worse.
  - One added line scored 7.6: "Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining." It did nothing on GPT-6.2 Sol.
  - DESIGN.md came first on Opus 5.6 (4.8) and GPT-6.2 Sol (7.3).
  - **Against:** it uses one checker and no human vote, and a low score doesn't mean a good page.
- **design-bench pilot** (11-27): https://github.com/ombhojane/design-bench/blob/main/docs/REPORT-phase1.md [O]. No skill significantly helped gpt-oss-120b, while Hallmark cut signs by 56% on gpt-5-mini. Banning one default font produced another.

## Current signs of a machine-made page
- **Strongest measured signs** (300 AI pages, 132 ordinary sites, 11-27): spaced all-caps labels (66% vs 6.8%), a pill above the headline, coloured glows, one serif-italic word, icon-card grids. https://github.com/ombhojane/design-bench/blob/main/docs/REPORT-phase0.md [O]
- **Weak signs in the same study:** purple accents were not significant. Glass was commoner on award sites. Numbered steps and stock shadcn were commoner on human sites.
- **Untouched defaults** (289 sites, December): 87% of AI-built pages keep Tailwind's easing curve, and 43% use only default fonts (curated: 10%). Median first-screen image coverage is 17%, against 100% on curated sites. https://sloppatterns.com/research/most-anti-slop-advice-is-wrong [O]
- **Cream backgrounds:** 32 of 36 quick Claude Code pages (12-24). The publisher sells a competing product. https://www.regards.design/blog/why-ai-websites-look-the-same [O]

## Accessibility
- **WCAG 2.2 AA stays the target.** W3C says the 2026 EN 301 549 uses it, and expects an updated ISO edition "by late 2026". https://www.w3.org/WAI/standards-guidelines/wcag/ [O]
- **EN 301 549 v4.1.1** was published on 09-02 but was not cited under the European Accessibility Act as of 12-23, so it gives no presumption of conformity. https://usableaccess.io/en-301-549-eaa-citation-status.html [O, secondary]
- **WCAG 3.0 is still a Working Draft** (09-10) with "several years of work" left and no contrast algorithm chosen. https://www.w3.org/TR/wcag-3.0/ [O]
- **A proposed charter** targets Q4 2027, with a Candidate Recommendation Snapshot as the minimum. https://www.w3.org/2026/12/ag-wg-charter.html [O]

## Contested advice
- **All-caps labels:** design-bench calls them the top sign. Another test found them on 42% of AI-builder pages and 42% of other submitted sites (12-11). https://www.clunky.ai/blog/five-ai-tells-tested [O]
- **Banning centred heroes:** 34% of curated and 41% of AI-built pages have one, so it barely separates them.
- **Letting the model write its own direction first:** Anthropic recommends a plan. In TasteBench, model-made direction won only 35% of votes, while designer direction won 65%. https://tastelabs.com/benchmark [O, undated]
- **Heading case:** Vercel wants Title Case; Anthropic and Google want sentence case.
- **Numbered markers:** Anthropic limits them to real sequences, but design-bench found numbered steps more often on human sites.
- **At least eight sections:** only Taste Skill asks for this among the skills I read.

## Recommended changes

| Change | What speaks against it |
|---|---|
| 1. Correct the platform table. | Statuses change monthly, so link the source. |
| 2. Rank signs by evidence: raise caps labels and pills; lower purple, glass and shadcn. Drop "gradient soup is #1". | The AI pages were landing-page briefs, which inflates some gaps. |
| 3. Add a check for untouched defaults: easing, 150ms hovers, font, 8–16px radius. | The curated sample leans towards award sites. Defaults are fine in dense tools. |
| 4. Put the one-line rule near the top of `SKILL.md`. | No effect on GPT-6.2 Sol. Accessible labels must stay. |
| 5. Base direction on user material or opened references, not model invention. | Slower, and references can cause copying. |
| 6. Update the WCAG 3 date in both `color-system.md` files (they say 2026-07-07). | Little practical effect. |
| 7. Don't import Taste Skill or Impeccable whole. | Impeccable ranked second on GPT-6.2 Sol. |

Keep the full-bleed first screen: the image-coverage gap supports it, though it doesn't prove cause.

## Not found or blocked
- No independent human-judged test of dev-design or the current Taste and Impeccable versions.
- No merged change to Anthropic's or Vercel's design rules since 11-21.
- ISO's page for the new WCAG 2.2 edition returned 403. A search excerpt lists it as a draft: https://www.iso.org/standard/94018.html [N]
- I did not check Apple or Material guideline changes, so native app coverage is thin.

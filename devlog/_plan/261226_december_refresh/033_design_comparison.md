**Verdict:** ours is worse where it matters most, which is getting to a distinctive first build. An agent reads 55 KB before building, and our linter misses obvious slop. Our real leads are Korean copy, the fact sheet, SEO checks, and comparing against a "habit version" layout.

## Measurements

Stars are from GitHub search on 2026-12-26. "Last change" is the skill's own path, in UTC. "Rules" is an approximate count of bullets, table rows and prose sentences in the pre-build read, so treat it as volume, not quality. "Testable" means the skill ships code that checks the output.

| Skill | Stars | Licence | Last change | Bytes before build | Rules | Testable |
|---|---:|---|---|---:|---:|---|
| Ours (`cc765f93`) | 59 | MIT | 12-24 | **55,360** | ~510 | 43 lint IDs |
| Taste | 133,618 | MIT | 12-17 | 10,292; ~24,100 with starter files | ~130 | Browser check; total not counted |
| Impeccable | 130,943 | Apache-2.0 | 12-24 | ~65,600 (new project, code-led) | ~330 | 63 |
| frontend-design | 212,270 (whole repo) | Apache-2.0 | 09-03 | **9,390** | ~75 | 0 |
| UI/UX Pro Max | 171,884 | MIT | 12-25 | ~26,900 (one sample query) | ~110, plus 141 searchable guidelines | 0 page checks found |
| Hallmark | 72,777 | MIT | 11-10 | ~116,000 | ~620 | 77 of 90 gates, fully or partly |
| Unslop | 33,850 | CC-BY-4.0 | 12-18 | 59,779 | ~430 | 0 |
| Huashu | 32,845 | MIT | 12-25 | 26,324 minimum | ~150 | ~21 findings |

Our figure includes the 12,169-byte `dev/SKILL.md` that the entry file requires. After the first capture, the route adds another 52,256 bytes.

**Two specialists over 20,000 stars, neither a landing-page builder:**
- **Emil Kowalski:** 68,204 stars, MIT, 27,918 bytes. Its motion advice is based on how often an action happens, which is sharper than ours.
- **Vercel web-design-guidelines:** 36,372 stars, MIT per its README, 10,132 bytes, 104 bullets. It is a cleaner code-review checklist than ours.

I excluded awesome-design-md and Google's design.md (not design skills), open-design (an app), frontend-slides (slides), and general skill collections. GitHub search can miss repositories.

## Same-page test

I built one page with a purple-blue hero, an italic headline word, an eyebrow, invented stats, 01/02/03 labels and three identical cards.

- **Ours:** one warning, for the eyebrow. `copy-lint` passed "12,480 teams" and "4.9/5". `--render` did not run because `playwright-core` was missing.
- **Hallmark (static):** 27 failures. Many are its own house rules, such as the missing stamp and literal colours, but it caught the gradient, eyebrow, numbering and italic.
- **Taste:** opened installed Chrome at five widths. It caught the overflow, eyebrow, italic, numbering and card trio, but missed the gradient.

This is one synthetic page, not a benchmark.

## Head to head

| Skill | Better than ours | Ours is better |
|---|---|---|
| Taste | Small entry file, usable starter compositions, browser check that works immediately | Clearer prose, explicit fact sheet, Korean |
| Impeccable | Refine versus redesign contract, page modes, 63 detectors | No decision-page machinery; easier to follow |
| frontend-design | Says most of what matters in 9 KB; "Spend your boldness in one place" | Verification, record keeping, automated checks |
| UI/UX Pro Max | Searches for guidance instead of loading it; exports tokens | Less templated: my SaaS query returned flat design, teal and orange |
| Hallmark | Rule tiers with waivers, build log, far stronger linter, evaluation harness | Half the reading; fewer house-style mandates |
| Unslop | Ordered repair passes, exact values, "no slop" is a valid result | Automated checks, independent critique |
| Huashu | Real images before layout, only two default stops, record of past looks | English and Korean coverage; does not require user approval by default |

## 1. Delete these first

Paths are under `references/`.

1. **`build/anti-slop.md`:** "Same date on all blog posts → randomize". This tells the agent to fabricate data and contradicts our own fact-sheet rule.
2. **`build/anti-slop.md`:** "Static grid for 8+ logos → CSS marquee". It prescribes a template effect.
3. **`build/anti-slop.md`:** "Pure black (#000000) backgrounds or text → off-black (`#0a0a0a`, Zinc-950)". The same file calls a `#0a0a0a` page "stock shadcn dark".
4. **`build/layout-discipline.md`:** "Maximum 1 eyebrow per 3 sections (hero counts as 1)". Five of the seven rivals tell agents to drop them, and our linter warns on a hero eyebrow.
5. **`build/layout-discipline.md`:** the section "App Bento (FE-BENTO-APP-01…". Dashboard rules do not belong in the landing route.
6. **`build/aesthetics.md`:** the section "Print Styles". It says itself that for landing pages "print is rarely needed".
7. **`build/aesthetics.md`:** "No generic circular spinners." `SKILL.md` allows a "spinner/progress for short unknown waits".
8. **`copy/copy-process.md`:** the section "Worked example (Korean, owner register)". Every client's landing page is primed with GOAT's copy.
9. **`copy/copy-registers.md`:** the section "Apple Korea reference (measured 2026-11-21)". This is research evidence, not an instruction.
10. **`build/asset-requirements.md`:** "`source.unsplash.com/800x600/?coffee`". It returned 503 today. The next row suggests `picsum.photos`, which `anti-slop.md` bans.

## 2. What we are missing

I found no controlled proof that any of these improve results. "Useful" here means that several skills use them and the mechanism is plausible.

- **A preserve-or-replace contract** (Impeccable, Unslop, Hallmark). We never state what a refinement must keep and what a redesign may discard.
- **One memorable element, chosen before building** (frontend-design, Unslop, Hallmark). Ours appears only in a post-capture file and has no field in the design record.
- **Memory of past designs** (Hallmark, Huashu; frontend-design suggests notes). Without it, repeated builds can converge.
- **Visual starting material** (Taste, Hallmark, Huashu). We offer a React scaffold and grey boxes.
- **Asking for real material up front** (Hallmark, Huashu). We mostly discover missing assets later.
- **Concrete type choices** (UI/UX Pro Max, Hallmark, Impeccable). "Choose a face for that job" is not enough help.
- **Rendering without extra setup** (Taste and Huashu ship it). A check that usually reports `NOT_RUN` is weak protection.

## 3. Ideal entry file (6,000 bytes maximum)

| Section | Bytes | Content |
|---|---:|---|
| Frontmatter | 450 | Name, triggers, exclusions |
| Priority | 450 | Brief, then existing system, then this skill. Never invent facts |
| Scope | 650 | Fix, refine, redesign or new; what each preserves |
| Surface | 450 | Persuade, operate or read; one line each |
| Material | 600 | Facts, real images, missing proof; one round of questions at most |
| Direction | 1,100 | One product-specific scene, habit version, three structures, one memorable element, type and colour roles |
| Build | 700 | Whole page with real content; responsive, focus, contrast, reduced motion |
| Look | 700 | Capture at 1440 and 390; independent critique; fix the three worst problems |
| Check | 400 | One command; report anything not run |
| Routes | 500 | At most six conditional links: Korean, app UI, motion, SEO, assets, framework |

**Rules for the rewrite:**
- Inline the few lines needed from `dev`; do not require the whole file.
- Cap the landing route at 15 KB, including copy guidance.
- Move owner preferences into an owner profile, loaded only for owner work.
- Give each rule one home. Put anything a script can detect in the linter, not in prose.
- Fix the linter before adding rules. It should catch hero gradients, accented words, numbering, card trios and non-round proof figures.

## Sources

- https://github.com/lidge-jun/codexclaw
- https://github.com/Leonxlnx/taste-skill/blob/main/skills/taste-skill/SKILL.md
- https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md
- https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md
- https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/.claude/skills/ui-ux-pro-max/SKILL.md
- https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/SKILL.md
- https://github.com/heydamir/unslop/blob/main/skills/unslop/SKILL.md
- https://github.com/alchaincyf/huashu-design/blob/master/SKILL.md
- https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md
- https://github.com/vercel-labs/agent-skills/blob/main/skills/web-design-guidelines/SKILL.md

I changed no repository files. I cloned the rivals into scratch and ran some of their scripts there. Four `docs-site` files in your worktree became modified at about 12:02 KST while I was reading. My commands did not write there, so another process probably did.

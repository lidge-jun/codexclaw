# wp3: dev-design

Sources: 031_frontend_ledger.md (46 rows are the edit list), 032_design_research.md.

1. Apply the 46 ledger rows in references/stacks/*, stack-index.md, build/platform-2026.md, platform-runtime.md, scroll-interaction.md and motion.md. Gate Next.js 15 and 16, SvelteKit 2 and 3 and Astro 5 to 7 conventions by the installed major.
2. platform-2026.md: link the Baseline explorer as the live source and keep the guards.
3. slop-consensus-2026.md: order signs by measured evidence. Up: spaced all-caps labels, a pill above the headline, colored glow, one italic serif word, icon card grids. Down: purple, glass, stock shadcn. Mark all-caps labels as contested, because one test found no difference.
4. visual-audit-loop.md or the lint: one check for untouched defaults (easing curve, 150 ms hovers, default font, one radius everywhere). Dense tools are exempt.
5. SKILL.md: one sentence, "Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining. Accessible names stay."
6. direction-process.md: a direction comes from the user's material or an opened reference, never from invention alone. Check first whether the text already says so.
7. scripts/README.md:110 and init-artifact.sh disagree about Vite 7 and 8, and plugin-react is unpinned. Align both on 8 and pin the plugin's major. Run the script once in a scratch folder.
8. WCAG 3 draft date.

Accept: design-lint tests, prompt-architecture, a noslopdesign sync in a scratch clone succeeds without --check, no product names from the owner's own sites, size rule.

## Amendment, 2026-12-26

Owner request: the skill must be so concise and complete that it stands above the most-starred open-source skills, and a blind comparison must show where it really stands. 033_design_comparison.md found 55 KB of reading before the first build, contradictions between files, and a linter that missed an obviously generated page.

Compared options:

| Option | For | Against |
|---|---|---|
| Keep the text, fix facts only | Lowest risk. 002 warns that broad rewrites by a model can lower results | Leaves the reading cost and the contradictions |
| Shorter entry and landing route, details moved behind conditions, checks moved into scripts | Answers 033 directly, measurable in bytes and in the benchmark | A rewrite, so it needs the benchmark |
| Adopt another skill | Fast | Loses Korean, state coverage and records, licence and drift |

Decision: the second. The new version is accepted only if it does not lose to 0.3.0 in the blind benchmark. Otherwise the text returns to 0.3.0 with facts fixed.

- SKILL.md carries the procedure. Landing route at most 15 KB, app route at most 10 KB.
- Files that only routed or repeated are removed. Rule ids used by scripts stay defined.
- One command runs every check, with a browser that needs no extra package.
- The benchmark lives outside the repository. Seven conditions plus the new version, three briefs, Neon and Opus 5.6 as builders, judges that do not know the source.
- The draft was built in a copy before this phase so that the running phase stayed untouched.

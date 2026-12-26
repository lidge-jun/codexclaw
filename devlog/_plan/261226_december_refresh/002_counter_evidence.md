**Don't do a broad refresh.** The evidence supports a narrow change: take the security patches inside your current major versions, fix the version statements that are wrong, and leave the other skill text alone. It doesn't support freezing everything, because three of your locked versions have published vulnerabilities.

I read codexclaw at `7a8809de` (branch `dev`) without changing anything. I ran no builds or upgrades.

## Case against rewriting the skills
1. **Skills often don't help.** 92 of 98 public skills had no significant effect; harmful ones cost up to 17 points [S1]. In web development, adding the matching skill cut pass rates by 1.3–4.2% and raised token cost by 72–394% [S2].
2. **Model rewrites can do damage.** On a small model, success fell from 42.5% to 29.2–37.5%. Shortening that kept the original sentences did not lower it [S3].
3. **Agents are poor at updating skills.** Six frontier agents scored 29.9–69.7% F1, either missing stale text or over-editing [S4].
4. **AGENTS.md files rarely pay off.** They did not generally raise success, and cost rose by over 20% [S5].

**What speaks against this case**
- Curated skills raised pass rates by 16.6 points on average [S6]. In that study, the "comprehensive skills barely help" result rests on five tasks.
- An audit of S6 found that its raw loss counts cannot identify harmed tasks [S7].
- Length may not be the main problem. In a 202-skill library, choosing the wrong skill drove the loss, while context overhead was near zero [S8].
- Your library is already compact: 30 `SKILL.md` files, the largest about 12 KB. That weakens the case for mass trimming too.

## Version facts going stale
- Agents follow stale instructions. One stale test command cost about two extra tool calls per run; the other cases showed no detectable difference [S9].
- A version in a comment is noise, but a pinned dependency is an obligation [S10]. So fix executable pins first.
- Anthropic says to keep time-sensitive information out of skills [S11].

**Fix these in the repo**
- `dev-design/scripts/README.md:110` promises Vite 8, but `init-artifact.sh` installs `vite@^7`.
- That script leaves `@vitejs/plugin-react` unpinned. The latest, 6.4.0, requires Vite `^8` [S12], so new scaffolds risk a mismatch. I did not run it.
- `references/stacks/astro.md` covers Astro 5.x, while your docs site uses Astro 7.

## Package verdicts

| Package | Locked now | Wait? | Why |
|---|---|---|---|
| Vite 8 | GUI 6.4.3; docs 8.1.0 | **Wait on the GUI major; patch both now** | See the security section. |
| plugin-react 6 | 5.2.0 | **Wait; move with Vite 8** | It requires Vite 8. |
| React 19.3 | 18.3.1 | **Wait** | This is a major jump, and I found no deadline forcing it. |
| TypeScript 7 | 5.9.3 | **Wait** | 7.1.2 is nine days old, and the GUI has no typecheck script to speed up. |
| Astro 7.5 | 7.0.3 | **Don't wait for long** | You are already on 7.x; 7.4.14 is the security floor. |
| Starlight 0.43 | 0.41.1 | **Wait for a visual check** | It has a breaking CSS change. |
| Mermaid 13 | 11.16.0 | **Wait; patch 11.x now** | Your Astro plugin doesn't support 13. |

**Vite 8**
- One tester found that Vite 8.4.4 silently skips some Rollup plugin hooks and changes some CommonJS default imports [S13].
- A build hang on GitHub runners was reported on 11 Aug and closed as fixed on 2 Nov [S14].
- *Against waiting:* your GUI config is simple, and Vite 6.4 now gets security patches only [S15].

**plugin-react 6**
- Versions 6.0.3 and 6.0.4 took one build from 3 minutes to 2h54. 6.0.5 fixed it [S16].
- *Against waiting:* that bug was in the React Compiler preset, which your config doesn't use.

**React 19.3**
- Two bugs are open: a server-streaming error [S17] and a multi-root crash [S18].
- *Against waiting:* neither clearly applies. The first needs server rendering, and the second also affects 19.1 and 19.2.

**TypeScript 7**
- typescript-eslint 8.77.0 accepts only `<6.1.0`, and `@astrojs/check` accepts only 5 or 6 [S12].
- A 24 Dec test found that six of nine tools failed on 7.1.2 as installed [S19].
- *Against waiting:* I found neither blocked tool in your `package.json` files. One Astro blog moved on release day using a new content mapper [S20].

**Astro 7.5**
- 7.5.0 came out on 10 Dec, followed by three patch releases by 21 Dec. 7.5.2 fixed hydration under a content security policy and slow static builds [S21].
- *Against updating at once:* 7.5 is only 16 days old. 7.4.14 is the conservative choice.

**Starlight 0.43**
- The default style scoping now has higher CSS specificity, and the theme-picker API changed [S22]. Your `custom.css` is 1,030 lines.
- *Against waiting:* `scopedStyleStrategy: "where"` restores the old scoping, and I saw no component overrides in your config.

**Mermaid 13**
- `astro-mermaid` 2.2.2 supports Mermaid 10–12 only [S12].
- v13 is a rewrite. npm imports no longer render on page load, and default themes, curves and HTML labels changed [S23].
- A dark-theme contrast bug in sequence diagrams is open [S24], and your site uses the dark theme.
- *Against waiting:* the docs contain only two Mermaid blocks, so testing would be cheap once the plugin supports it.

## Patches that should not wait
- **Vite, critical (10 Nov):** remote code execution through the dev server, but only if it is exposed to the network. Both locked versions are affected. The fixes are 6.4.6 and 8.1.7 [S25].
- **Mermaid (5 Aug):** prototype pollution through untrusted diagrams, fixed in 11.16.1 [S26]. Your own docs diagrams are low risk.
- **Astro (3 Dec):** cross-site scripting through unescaped object values, fixed in 7.4.14 [S27]. A static docs site probably has little exposure.

## Sources
All opened. Papers were read as abstracts, except S6, where I also read parts of the full text. S5, S6, S8 and S10 first appeared more than six months ago. S13, S19 and S20 are secondary.

- S1 https://arxiv.org/abs/2603.15401 (v2, 27 Oct 2026)
- S2 https://arxiv.org/abs/2608.23067 (24 Aug 2026)
- S3 https://arxiv.org/abs/2607.03048 (Jul 2026)
- S4 https://arxiv.org/abs/2608.21964 (22 Aug 2026)
- S5 https://arxiv.org/abs/2602.11988 (Feb 2026, revised)
- S6 https://arxiv.org/html/2602.12670 (Feb 2026, revised)
- S7 https://arxiv.org/abs/2611.33943 (Nov 2026)
- S8 https://arxiv.org/abs/2605.24050 (May 2026)
- S9 https://arxiv.org/abs/2611.09802 (Nov 2026)
- S10 https://arxiv.org/abs/2605.10990 (9 May 2026)
- S11 https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices (undated)
- S12 npm registry, read 26 Dec 2026: https://registry.npmjs.org/@vitejs%2fplugin-react, https://registry.npmjs.org/typescript-eslint, https://registry.npmjs.org/@astrojs%2fcheck, https://registry.npmjs.org/astro-mermaid
- S13 https://www.ryuslog.com/blog/vite-8-rolldown-plugin-breakage-silent-output-changes (17 Dec 2026)
- S14 https://github.com/rolldown/rolldown/issues/10664
- S15 https://vite.dev/releases (undated)
- S16 https://github.com/vitejs/vite-plugin-react/issues/1349 (29 Jul 2026); https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/CHANGELOG.md
- S17 https://github.com/react/react/issues/38322 (19 Nov 2026)
- S18 https://github.com/react/react/issues/37762 (5 Oct 2026)
- S19 https://nihardaily.com/posts/typescript-eslint-still-fails-on-typescript-71-the-fix (25 Dec 2026)
- S20 https://zubin.dev/blog/typescript-7-1-astro (17 Dec 2026)
- S21 https://github.com/withastro/astro/releases/tag/astro%407.5.2 (15 Dec 2026)
- S22 https://github.com/withastro/starlight/releases/tag/%40astrojs%2Fstarlight%400.43.0 (13 Nov 2026)
- S23 https://mermaid.js.org/config/migration (undated)
- S24 https://github.com/mermaid-js/mermaid/issues/9451 (19 Dec 2026)
- S25 https://github.com/vitejs/vite/security/advisories/GHSA-p4f5-76q4-ffq7
- S26 https://github.com/mermaid-js/mermaid/security/advisories/GHSA-3rrr-jr9j-h3q3
- S27 https://github.com/withastro/astro/security/advisories/GHSA-r7x2-725f-h4m9

## Not found or blocked
- GitHub's API returned 403 for my Astro, Starlight, Vite and plugin-react issue searches. I found no user failure reports specific to Astro 7.5 or Starlight 0.43, but that search was incomplete.
- I found no study that isolates wrong version numbers in skills and measures task success.
- I dropped one apparent Vite 8 regression, https://github.com/vitejs/vite/issues/23030 (opened). It didn't reproduce as a Vite 8 difference, and the reporter closed it after a Storybook-side fix.
- I did not check Starlight 0.42's changes, or whether 0.41.1 works with Astro 7.4.14 or later. Check the second before patching Astro.

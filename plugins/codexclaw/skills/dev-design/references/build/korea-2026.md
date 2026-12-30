# Korea 2026 — Korean-First Frontend Rules

Use for Korean-first or Korea-facing UI judged against Korean product norms: dense scannable information, fast task completion, mobile-first sticky actions, trust-first finance/public/B2B flows, concrete assets over abstract gradients, and familiar low-friction Korean copy (never assume "Korean" means pastel or mascot-heavy).

## Visitor Needs by Domain

| Domain | Needs | Common failure |
|---|---|---|
| Fintech / payment | Exact amounts, plain explanation, undo | Vague trust claims |
| Public / gov | KRDS & KWCAG patterns, plain words, predictable steps | Low contrast, unclear next step |
| B2B / SaaS / ops | Repeatable workflows, work-density data | Sales page where work should start |
| Commerce / community | Real products, real people, local idioms | Translated global copy, fake reviews |
| Education / kids | Guidance, feedback, forgiving errors | Low contrast, unexplained symbols |
| AI tools | Provenance, process, undo, permission clarity | Missing error, retry, or cancel state |

**Regulated / public UI (KRDS + KWCAG):** predictable nav, consistent tokens, keyboard/focus/contrast/error-recovery from day one, reversible steps; `44×44px` mobile touch baseline (`24×24px` WCAG 2.5.8 AA floor, [wcag22-aa.md](wcag22-aa.md)).

## Korean Typography

- **UI/reading stacks:** Pretendard (`Pretendard Variable` 1.3.9), SUIT, Wanted Sans, Spoqa Han Sans Neo, Noto Sans KR, Apple SD Gothic Neo, system sans. Hangul leads; match Latin/figures to Hangul. Body line-height `1.55–1.75`; tracking `normal` (`0`) on body/UI text; test long Hangul labels.
- **Large display Hangul (DEFAULT):** dense near-square blocks read heavier than Latin. Measured live baselines (2026-07-08): Toss `66–72px / 700 / lh 1.3–1.4`, Daangn `64px / 700 / lh 1.31`, Kakao `70px / 700 / lh 1.27 / -3px`, Woowa `40px / 700`. Starting calm-brand range: `56–72px` desktop, `26–40px` mobile, weight `600–700` (a loud display direction may leave these).
  - **Line-height:** `1.25–1.4` for multi-line display Hangul (never Latin `0.9–1.0`).
  - **Breaks:** `word-break: keep-all` + manual `<br>` at 어절/meaning boundaries on large headlines; check `vw` sizes at 390 and 1440px.
  - **Tracking (`>=40px`):** default `-0.02em` to `-0.035em` (never tighter than `-0.045em`; verify 받침 and adjacent syllables do not touch).
  - **Headline face selection:** choose via [typeface.md](typeface.md) with the real headline (never claim Pretendard is "the standard of Toss/당근" without brand verification).
- **Myeongjo / serif display:** editorial/literary/cultural voice where it fits—not a universal Korean AI norm. Set display headlines at `400–600` paired with sans UI text; subset heavy CJK files; keep myeongjo out of dense tools/small UI text; never set light weight (`300–400`) below ~`40px`.
- **2026-11-21 live Korean site observations (30 sites):** known consumer brands (Toss, KakaoBank) often omit hero CTAs on brand films, whereas an unfamiliar offer must show its action; portals use dense photo grids + quick-menu docks; 0/30 hit High-tier AI slop (no hero eyebrow pill, no single-word font switch, no side/top colored stripe); short headlines often close on the brand.
- **Screenshot gate (KLREQ 2026-03-21):** verify rendered captures for `word-break: keep-all`, `text-wrap: balance` on short descriptors, and zero lone particles/endings (`합니다.`, `화.`)—no browser API detects Korean orphans.

## Formats, Mobile Patterns & Copy

- **Formats (use `Intl` where possible):** `2026년 5월 10일`, `오후 9:41`, `3개`, `1.2만`, `3억`, `1,234,567원`, `010-1234-5678`.
- **Mobile patterns:** bottom sheets for lightweight choices, full-screen steps for complex funnels, sticky bottom primary CTA, snackbar/toast for low-risk confirmations, pull-to-refresh on feeds, safe-area insets—avoid modals for every choice.
- **Copy (`ux-writing-ko.md`):** familiar words, direct error recovery, purpose over internal names, minimal honorifics, zero translationese, no childish tone in high-trust flows.

Sources: [Pretendard](https://github.com/orioncactus/pretendard), [W3C KLREQ](https://www.w3.org/TR/klreq/), [MDN word-break](https://developer.mozilla.org/en-US/docs/Web/CSS/word-break).

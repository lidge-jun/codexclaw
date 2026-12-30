# Report writing — storyline, headings, paragraphs, exhibits

Use for multi-page reports (progress reports, research syntheses, proposals, reviews). [reader-documents.md](reader-documents.md) points to the canonical `READER-DOC-01..05` contract; this file defines publication-grade `REPORT-*` rules. `STRICT` rules are checked before delivery; `DEFAULT` rules hold unless overridden by user or supplied template.
Sources inspected 2026-09-09: [print-provenance.md](print-provenance.md#report-writing) (Minto/McKinsey/Bain, KOFIA/Korean securities, KDI/BOK, 행안부 편람, Japanese 白書/analyst guidance, GAO/GOV.UK/World Bank, `patina` MIT Korean AI-tells).

## REPORT-STORY-00 Genre selects the structure (STRICT)

Pick genre before structure; never force a research synthesis, history, or reference into a decision memo's headline or closing ask.

| Genre | Reader leaves with | Ends at |
|---|---|---|
| Decision memo | Status quo, alternatives, tradeoffs, triggers | The decision being asked |
| Research synthesis | Questions, method, conflicting evidence, what is unresolved | What remains open |
| Explanation / history | Mechanism or chronology, competing readings | Understanding, not an action |
| How-to / reference | Steps or definitions | Task completion |

**REPORT-STORY-01 applies to decision memos and explanations; it is not universal.**

## REPORT-STORY-01 A decision document is one argument (DEFAULT for decision genres)

Answer-first (두괄식) opens the document; sections then walk from accepted facts to the decision requested. Build a dot-dash outline before HTML (dots = claim headings, dashes = proving exhibits/numbers) and verify Minto's three tests (summary, parallel siblings, deliberate order):

| Beat | Carries | Typical section |
|---|---|---|
| Situation | Facts the reader already accepts | 배경 / 지금 상황 |
| Complication | What changed or blocks the goal, with numbers | 확인된 문제 |
| Answer | Governing claim, stated once, early | 한 장 요약 |
| Reasoning | Evidence, mechanism, comparison | 본문 2–4개 절 |
| Plan | Actions, owners, timeline, success metrics | 실행 계획 / 지표 |
| Ask | Decisions required and cost of each | 요청 사항 |

Start from the reader's problem, never author activity ("커밋 67건"). Put input metrics in an appendix only if requested. State each beat once—do not repeat the same paragraph in summary, body, and captions. Chronological work-logs fail even when factually true.

## REPORT-STORY-02 Headings carry the unit's content (STRICT)

Every H2 and exhibit title states what its unit establishes:
- **Decision document**: a falsifiable finding; H2s read top-to-bottom narrate the argument and end at the ask.
- **Research synthesis**: states the question or finding and ends at what is unresolved.
- **History**: states what happened or what is contested.
- **Reference**: names the defined item—a topic label is correct, not a defect.

Never use empty headings ("Analysis", "Overview"). Keep headings ~1 line (~15 English words / ~30 Korean chars) with key number/period/scope when load-bearing. Section numbers aid reference but do not replace the claim.

**Review the content, not the length.** Check whether each section answers a distinct question, evidence supports the heading, and alternatives/uncertainty survive. A document with no numbers in it can pass all three; section count and page count answer none of them.

| Label heading (avoid outside reference) | Claim heading |
|---|---|
| 2. 지금 숫자가 말하는 것 | 2. 소재를 바꾸자 ROAS가 119%에서 220%로 올랐다 |
| 4. 도입 단계에서 확인된 제약 | 4. 제작은 되는데 저장·선별 자리가 없어 양산이 막힌다 |
| 9. 얼라인이 필요한 것 | 9. 이번 주에 정해야 할 결정은 세 가지다 |

## REPORT-SUMMARY-01 The summary decides alone (STRICT)

Immediately after Contents, one full page gives the entire argument for a reader who stops there: SCQA paragraph, one-sentence answer, 3–5 supporting claims with numbers/periods, and requested decisions (in decision genres) with cost of inaction. Write prose or numbered claims—never recycled heading bullets or four sparse stat boxes over half-empty space. Translate internal jargon (ACP, BM 로직, CDN) into reader-visible effects.

## REPORT-PARA-01 Paragraphs carry one idea, sentences one clause (DEFAULT)

- First sentence states the paragraph's claim; 3–6 sentences per paragraph; prose for arguments, bullets only for scannable parallel items.
- Korean sentences: <= 2–3 printed lines (~50–80 syllables; split at 100); prefer 한 문장 = 한 주장; no double passives (`되어진다`, `보여진다`), no >2 chained `~하고/~하며`, no repetitive template openers, no staccato 20-char runs.
- Anchor every number, comparison, or causal claim (`READER-DOC-04`); state baseline before change (`7.6%에서 10.6%로`), period, and denominator. Never lecture or hedge away missing targets—state what will be measured and when.
- **No em dashes (`—`)** in Korean prose/headings/captions (use comma, period, parentheses, colon; en dash `–` only for ranges). Avoid reflexive bold-label bullets (`**항목:** 설명`) and automatic three-item lists.

## REPORT-REGISTER-01 One register throughout (STRICT)

Hold one register across body, captions, tables, and cover subtitle (mixing is a defect):

| Register | Use when | Endings |
|---|---|---|
| 평서체 (해라체) | Research, analysis, policy, public/securities reports | `~다`, `~된다`, `~로 판단된다` |
| 합쇼체 | Addressed to a named reader or client | `~습니다`, `~입니다` |
| 개조식 | Administrative/gov reports (행안부 편람) | 명사형 (`~수립`, `~완료`) |

Dates: `2026. 9. 9.` (admin) or `2026년 9월 9일` / ISO. Keep Arabic numerals, spacing, and unit scale (`억 원`/`만 원`) consistent.

## REPORT-EXHIBIT-01 Numbered, claim-titled, sourced exhibits (STRICT)

- Number figures and tables separately (`그림 1`, `표 1` / `Figure 1`, `Table 1`) and cite each in prose.
- Title states the takeaway (`그림 2. 랜딩 교체 후 전환율이 7.6%→10.6%로 올랐다`), not the topic.
- Direct source line beneath: `자료: <source> (<period>), <processor>` with estimates/assumptions marked.
- Show units, denominators, and any truncated axis; never duplicate an adjacent table with a redundant chart.
- Print floor: `visual-design.md` `REPORT-VIZ-01` (>= 8.5pt printed SVG text, >= 4.5:1 contrast). Label data directly; reserve the sole strong accent for the claim-carrying series.

## REPORT-BRAND-01 Issuer named as the reader knows it (STRICT)

Cover names the issuing organization as recognized by the reader (brand/company), with internal team on the author line—never reversed. Keep brand tokens in one top block so house style swaps cleanly. Client reports carry issuer, recipient, version, date, and confidentiality; cover and running header must agree.

## REPORT-ANATOMY-01 Page furniture (> ~4 pages, DEFAULT)

Order: (1) **Cover** (issuer, claim title, scope/period subtitle, author, date, recipient, version, confidentiality; no header/page number) → (2) **Contents** (section numbers, claim headings, verified page numbers; figure/table lists if > ~6) → (3) **Summary** (`REPORT-SUMMARY-01`, 1 full page) → (4) **Body** (storyline order, claim headings) → (5) **Limits & next steps** (coverage gaps; owners/dates when decision genre) → (6) **Appendix** (evidence anchors, methods, data tables, glossary) → (7) **Notice** (sources, confidentiality, disclosures).
Running header on body pages (title left, date/section right), bottom page number, A4 unless Letter requested (`document-pdf.md` `REPORT-PRINT-01`).

| Tradition | Front / Summary | Headings & Exhibits |
|---|---|---|
| McKinsey / Bain / BCG | Cover, contents, answer-first / At-a-Glance | Action-title sequence; numbered claim exhibits + source line + method appendix |
| 한국 증권사 리서치 | 1쪽 대시보드 (rating/target) + Investment Summary | 주장형 문장; `<표 1>`/`<그림 1>`, `자료:`, 금투협 컴플라이언스 고지 |
| 한국 정책·공공 | 시리즈 표지, 목차, 요약 1–3쪽 | 주제형(연구)/개조식(행정); `자료:`, 공공누리·개인견해 고지 |
| 日本 셀사이드·白書 | 통합 대시보드 / 総目次 + 要旨 | 주장형(애널리스트)/주제형(白書); 図表 번호, 出所:, 免責事項 |
| US GAO / GOV.UK / World Bank | Doc-ID cover, contents, GAO Highlights | Declarative (GAO) / topical (multilateral); numbered exhibits, source notes |

Use a rating-dashboard cover only when the report carries a rating verdict; otherwise use the consulting cover.

## REPORT-POLISH-01 Polish after structure, preserving numbers (DEFAULT)

Order: storyline/headings → paragraphs → sentence polish (`$cxc-kwrite` for Korean) → layout → render check. Check `patina` Korean AI-tells: inflated significance, `~적` stacking, reflexive triads, connector openers (`이러한 맥락에서`, `이를 통해`), bold-label bullets, throat-clearing, excessive hedging. Roll back any polish pass that alters a number, polarity, or causal strength.

## REPORT-FRESH-01 Stranger reads rendered pages (STRICT for delivered reports)

Per `READER-DOC-05`, a fresh reader (no task context) reads the **rendered PDF pages** (not HTML) and reports: answer, reason to believe, ask (or unresolved items per genre), any page where they stalled, and any non-claim heading. Fix structure before sentences; record reviewer, stumbles, and fixes in evidence.

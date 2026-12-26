---
name: cxc-kwrite
description: "Use for Korean prose polishing. Skip for new content, restructuring and other languages. Triggers: Korean polish, proofread Korean, 윤문, 다듬어, 다듬어줘, 자연스럽게, 매끄럽게, 교정, 고쳐줘, AI투, 번역투."
metadata:
  last-verified: "2026-07-07"
  short-description: "Make Korean text read naturally without changing what it says."
---

# Korean prose polishing (윤문)

Revise Korean text that reads as translated or machine-written. Change how it reads and never what it says. For a report whose order is wrong, fix the structure first with [Reader documents](../dev/references/reader-documents.md). In mixed text, leave code and other languages alone.

## Limits

1. Keep every fact, claim, number, name, quote and cause. Do not resolve an ambiguity by guessing.
2. Edit only the spans that show a pattern below.
3. If more than about 30% of the text changes, stop and check: you are probably rewriting.
4. Keep the register. 문어체, 구어체, 반말 and 존댓말 stay as they are.

## Passes

Run them in order. After a fix, repeat that pass. Always fix passes 1 and 2. In passes 3 and 4 fix what piles up, and leave a single harmless case.

1. **Register.** The first and last sentence use the same speech level. No 합니다체 sentence inside 반말 or 평서문, no "~해/~야" inside 존댓말, no sudden "~하겠습니다" in informal text.
2. **Translated and stock phrases.** "~에 대해", "~를 통해", "~함으로써", "~것이 중요하다", "~라는 점에서", stock AI phrases, and sudden changes of tone. The [pattern list](references/ai-tell-taxonomy.md) has a correction for each in both registers. Read it before you polish more than a paragraph.
3. **Mechanical structure.** "첫째/둘째/셋째" lists, repeated "A, B, 그리고 C", identical sentence frames, and restating with "즉" or "다시 말해". Delete 또한, 한편, 더불어, 아울러 and 이에 따라 at the start of a sentence unless the meaning needs them.
4. **Rhythm and endings.** Break up three equal sentence lengths or three equal endings in a row. Replace "기대된다", "주목된다", "~할 것으로 보인다" and "귀추가 주목된다" with a concrete statement, or end one sentence earlier.

## Example

Before: 캐시를 사용함으로써 속도를 개선하는 것이 중요하다. 또한 이를 통해 비용 절감이 기대된다.

After: 캐시를 써서 속도를 높여야 한다. 비용도 줄일 수 있다.

Return the text when all four passes are clean. If the user asked for 윤문, add a short note on the main changes. If you polished your own reply, say nothing.

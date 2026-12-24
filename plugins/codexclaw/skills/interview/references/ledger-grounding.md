## Grounding questions in state (INTERVIEW-GROUND-01)

Question quality is a STATE problem before it is a wording problem. A question generated with
no accumulated knowns and no recorded gaps comes out vague no matter how the prompt is phrased
— that is the failure mode behind questions like "이어서 어느 방향으로 진행할까요?".

The loop that prevents it:

1. Record the question and the user's reply with a short id, and fold them into the tracker
   before asking again:
   `cxc scan record --asked fmt="Which export format?" --answer fmt="CSV" --derive --map fmt=goal`.
   The dimension is one of `goal`, `constraint`, `success` or `ontology`. Rows go to
   `.codexclaw/interviews/<sessionId>.jsonl`. Repeating a command adds no question or answer.
   Record what the user really said. The gate proves that a record exists, not who wrote it.
2. When the reply comes later, record `--asked fmt="..." --derive --map fmt=goal` once the
   host accepts the question, and `--answer fmt="..." --derive --map fmt=goal` when the
   reply arrives. Until then the question is an open gap and I -> P stays closed.
   Each answered question becomes a `known[]` fact on its dimension; each asked-but-unanswered
   one becomes an explicit `unknown[]` gap, and answering it later retires the gap.
   Unmapped questions are skipped rather than guessed, so pass `--map` for every question that
   should count.
3. Read `.codexclaw/sessions/<id>.json` back and let the weakest dimension choose the next
   question. This is also what makes Mind routing adaptive: `selectMinds` ranks by dimension
   level, so with an empty tracker all four tie and it degrades to a fixed order.

**Readiness is reached through these records, not through an assertion.** A dimension counts
toward I -> P when the session's interview ledger shows a question that was ASKED, an
answer that was RECORDED, and a `--map` attributing that question to that dimension.
That is why `--map` matters: an answered question nobody attributed proves nothing about
any dimension.

`--known <dimension>=<text>` records a fact you already hold. It moves a dimension off
`low` and can carry it to `high`, but it can NOT make it count for readiness — a typed
fact is not an answered question, and four `--known` flags would otherwise be a complete
interview in one command.

`--dim <dimension>=<low|mid|high>` records an explicit level assertion when coverage alone
understates what you know. It deliberately cannot set `max`: that level bypasses the ledger
check entirely, so it stays out of the writer's reach.

When the interview genuinely is not complete, the sanctioned way past the gate is the attested
`cxc orchestrate P --attest-file <path>` carrying
`{"from":"I","to":"P","did":"<why the interview is complete>","override":true}`,
which leaves a ledger row. (The file flag is required on Windows: PowerShell cannot pass
inline JSON as a single argument.) `from`/`to` are not optional here — the parser
coerces them before the override is ever read, so `{"override":true}` alone is
refused (ATTEST-SHAPE-01 in `cxc-pabcd`).

# Finding a direction (UX-DIRECTION-01, DEFAULT)

Read this before building a surface whose look or layout is still open: a landing page, a brand
page, a new product, a new main screen, a data-heavy app screen. Skip it for a small fix, and for a
screen whose layout an existing design system settles. The brief, the brand and an existing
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

## 2. Get the habit version

Send one fresh low-cost subagent only the brief, without this skill, the record or your ideas. Ask
for the box layout it would build at 1440 and 390 px, positions and order only. Render its answer
in grey and do not correct it. Without a subagent, draw the layout you would have built if you had
not read this file, and say so in the record.

## 3. Draw three directions

Each direction starts from the scene and answers five questions in a line each:

1. What does the visitor see first?
2. What decides the order of everything after it?
3. What can the visitor do or change?
4. What carries the proof?
5. What does color mean here, and what does motion show, if anything?

On a data-heavy app screen, first write the working order of the job: what the person looks for,
decides and does. The main object of the screen comes from that order.

Render the first viewport of each direction as a grey box layout at 1440 and 390 px, with real
labels. The three must differ in where the main regions sit, not only in picture, copy or color.

## 4. Choose one

Compare each direction with the layout from step 2, region by region. The same main regions in the
same places, even mirrored, are the habit version. Rework a direction once when any answer is yes:

- Is it the habit version?
- Could another product use it after changing only the name, the words and the colors?
- Could someone guess it from the category, or from the obvious opposite of its usual look?

Choose the direction whose skeleton comes from the scene while the main task stays clear, even when
another feels safer. If all three still fail after the rework, choose the most specific one and
record its weakness. Do not blend them, because blending returns to the average. Show the user all
three with your choice and its reason. Continue without waiting unless they asked to decide.

On a data-heavy screen usefulness wins: if the scene does not justify another skeleton, keep the
familiar one and record that openly instead of calling it new.

## 5. Study one reference

Open one real example and look at it rendered. A reference from the user comes first. Otherwise
pick one that solves the same structural problem, preferably outside the product's category.

Write three to five decisions in this form: what it does, why that works there, what we do for our
scene instead. Take the reasoning only. Never copy its layout, words, palette values, assets or
signature element. Captures follow [reference capture](../build/reference-capture.md). If nothing
can be opened, record "no reference" with the reason and continue.

## 6. Keep a short record

Put this in `DESIGN.md` or the plan. When the plan has a numbered research record, link
this record from there. `DESIGN.md` alone does not replace it.

```text
Scene or fact:      <sentence> (source)
Habit version:      <box layout files>, <subagent or self-drawn>
Structure:          <first view, order, action, proof>, <box layout files>
Rejected:           <direction and reason> / <direction and reason>
Weakness:           <what still fails step 4, or none>
Reference:          <URL or file, date opened>, <decisions>
Color means:        <one meaning>
Motion shows:       <one thing, or none>
Must not break:     <language, accessibility, performance, existing system>
```

## 7. Build, look, get it criticized

Build the whole surface with real content before polishing any part. Then run rounds:

1. **Capture** the first viewport and the full page at 1440 and 390 px wide. Confirm
   `innerWidth`.
   Open every image with `view_image`.
2. **Critique** by an agent that did not build it. If you cannot spawn,
   return the same material to your parent, which sends them to a critic.
   Give the critic the brief, the record, the habit layout and the captures.
   Leave out your reasoning and the lint rules. Ask, in this order:
   - Does the first viewport still have the habit skeleton? If yes, and neither the user nor the
     record keeps it on purpose, the build returns to step 3 before any polishing.
   - From the first viewport, what is this and what can I do?
   - Where do I see the scene or fact?
   - Which parts could move to another product unchanged?
   - What is broken, unreadable or untrue at each width?
   - Which three changes matter most, and where exactly?
3. **Change** the page, or reject a point with a reason tied to the brief or the scene.
4. **Capture again** and compare with the previous round.

Do at least two rounds and at most four. A return to step 3 counts as a round. After round two, stop
when no important change is left. After round four, stop and report what is still open. If no
second agent is available, answer the questions yourself in writing and report "not independently reviewed".

## 8. Lint last

When the direction holds, run the [lint scripts](../../scripts/README.md) and the accessibility and
overflow checks, and read [anti-slop](../build/anti-slop.md) once against the captures. Fix
defects without changing the scene or the structure, and capture again if a fix is visible.

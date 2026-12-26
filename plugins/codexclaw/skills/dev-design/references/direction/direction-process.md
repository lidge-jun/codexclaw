# Finding a direction (UX-DIRECTION-01, DEFAULT)

For a surface whose look or layout is open. The brief, the brand and an existing `DESIGN.md` win. A
finished design from the user replaces steps 1 to 4. If only an adjective is given, ask one question
when the answer would change the structure. Otherwise state your assumption and continue.

## 1. Find one scene or fact

Write one sentence that is true of this product and hard to say about another: a moment in the
user's day, an object they handle, the order in which things happen, a number that matters to them.

- Put a competitor's name in it. If it still holds, look again.
- Take it from the brief, the repository or a source you opened. Never invent it.
- If nothing specific exists, use the product's main task, step by step.

## 2. Write down the habit version

Send one fresh low-cost subagent only the brief, without this skill, the record or your ideas. Ask
for the box layout it would build at 1440 and 390 px, positions and order only. Without a subagent,
draw the layout you would have built if you had not read this file, and say so in the record.

## 3. Draw three structures

Each starts from the scene and answers in one line each:

1. What does the visitor see first?
2. What decides the order after it?
3. What can the visitor do or change?
4. What carries the proof?
5. What is the one memorable element?

On a data-heavy app screen, start from the working order of the job: what the person looks for,
decides and does.

Sketch the first viewport of each as a grey box layout at 1440 and 390 px with real labels. The
three must differ in where the main regions sit, not only in picture, copy or color.

## 4. Choose one

Compare each with the habit version region by region. The same main regions in the same places, even
mirrored, are the habit version. Rework a structure once if it is the habit version, if another
product could use it after changing the name, words and colors, or if someone could guess it from the
category or from the opposite of the category's usual look.

Choose the structure that comes from the scene while the main task stays clear. If all still fail,
choose the most specific one and record its weakness. Do not blend them. Show the user the choice
and its reason, and continue unless they asked to decide.

On a data-heavy screen usefulness wins: keep the familiar structure when the scene does not justify
another, and record that openly instead of calling it new.

## 5. Give it a look

- **Type**: say what the type must do here (read quickly, sound like a voice, carry numbers). Pick
  two or three licensed faces that do it, set the real headline in each, and choose from the render.
  Check scripts and weights. One family is enough when its sizes and weights have clear roles.
- **Color**: take it from the material (the product, the photographs, the place) and give it one
  meaning. A default accent on grey is not a decision.
- **Reference**: open one real example that solves the same structural problem, preferably outside
  the category. Write what it does, why it works there and what you do instead. Take the reasoning,
  never the layout, words, palette or assets. If none could be opened, record that.
- **Past work**: if the project keeps earlier design records, do not repeat their structure and
  type pairing for a different product.

## 6. Keep a short record

In `DESIGN.md` or the plan. A numbered research record links to it.

```text
Scene or fact:     <sentence> (source)
Habit version:     <layout>, <subagent or self-drawn>
Structure:         <first view, order, action, proof>
Memorable element: <one thing>
Rejected:          <structure and reason> / <structure and reason>
Weakness:          <what still fails step 4, or none>
Type, color:       <face and job>, <color and meaning>
Reference:         <URL or file, date opened>, <decision>
Must not break:    <language, accessibility, performance, existing system>
```

## 7. Get it criticized

After the whole page is built, capture 1440 and 390 px and confirm `innerWidth`. Give a critic that
did not build it the brief, the record, the habit layout and the captures, without your reasoning or
the lint rules. Ask, in this order:

- Does the first viewport still have the habit skeleton? If yes, and nobody kept it on purpose, the
  build returns to step 3 before any polishing.
- What is this and what can I do?
- Where do I see the scene and the memorable element?
- Which parts could move to another product unchanged?
- What is broken, unreadable or untrue at each width?
- Which three changes matter most, and where exactly?

Make the change or reject it with a reason tied to the brief. If you cannot spawn, return the
material to your parent, or answer in writing yourself and report "not independently reviewed".

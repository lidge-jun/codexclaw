# What the two trials showed

2026-12-27, macbookpro2, GOAT's browser. Request outside the bench: a workshop that repairs accordions and bandoneons. One page
per model, opening and two scenes, built alone, about 90 minutes allowed. The brief was that of the full comparison. It did not
mention the type sheet, the shot list or the finishing list. The skill was that of commit 61fa088a. While they worked, both
builders got the rebuilt scroll-sheet.mjs (73a11ddd, then 5328b94b), because the first one used frames that this browser refuses.

| | Opus 5.6, page A | gpt-6.3-astra, page B |
|---|---|---|
| Time | 44 minutes | 50 minutes |
| Subject | bandoneon, modelled in Blender, 132 frames for desktop and 94 for the phone | piano accordion as a two-ink print, drawn in code with generated engravings |
| Shot list with place, ground and words | written for three films, one built | written for three films, one built |
| Typeface | three type sheets. Gasoek One, against three faces that came to mind first, with a reason in the letters | four type sheets. Hahmlet 800, against Nanum Myeongjo that came to mind first, with a reason in the letters |
| Finishing | sheets at both widths, a list of seven repairs, all frames rendered again after a look at double size | sheets at both widths in three rounds, a list of repairs per round |
| Guides opened | scroll-motion, scroll-interaction, motion, typeface, Unfinished | the same, and Material |
| check.mjs | 0 FAIL, 0 WARN | 0 FAIL, 0 WARN |

## Beside the four CNC sheets

| Question | Page A | Page B |
|---|---|---|
| Does every scene stand as a finished screen without the opening? | Yes. The mouth of the bellows, and the reed plate, fill the window as the first one does | Yes for the hands. The parts scene stands, and is the weakest: the row of reeds floats between two closed fronts |
| Can the scenes be told apart at thumbnail size? | Yes: blue bench, dark room with a glowing frame, pale maple | Yes: whole instrument, parts at both edges, white hands on dark blue |
| Does the subject do what the list says? | Yes. One end comes off, the view goes in, one reed is replaced. One canvas, so the measured box stays 50/50 and only the captures show it | Yes on the desktop. The drawn instrument goes from middle 50/62 and 72 x 64 % to 65/50 and 169 x 109 % (measured by the tester on the drawing itself, the sheet prints the wider drawing area), one plate flies on into the hands. On the phone the plate does not fly |
| Words | below, then low left, then below in two groups | above centre, then a list in the middle, then left |

Neither builder copied the code of the guide. A renders the travel, B measures its own places from the layout, as the guide
teaches. So the trials show that the shot list and the finishing step work. They say little about the code, which 031_proof.md covers.

## What a tester who had not built them still found

- **A**: pictures of 1600 px stretched to 2880 at double size, so soft beside sharp text. Stepped edges on the glowing slits. Folds that look like
  wood. A gold bar that does not meet its frame. Rivets over the edge of their clamps. Headlines cut through while they leave.
- **B**: three ways of drawing side by side. A hard edge between paper and blue. No gap where the plate leaves the row. Two phone positions
  without any picture.
- **Contact**: the brief gave none. On A both buttons lead to the section in which the second one already stands. On B the button opens a
  form that writes an enquiry and offers it as a text file, which cannot be sent from the page.

Seen in review besides:

- The opening of B is a headline and a sentence centred above a picture, which opening.md lists as a habit that needs a reason. Its plan gives
  one: a full width lets the instrument open.
- A says how leaks are found. That is general practice of the trade and no statement of the client, and its own notes say so. Both names are
  invented working names, reported as such.
- Hahmlet, chosen on B, stands among the first thoughts of A. So the draw does not keep a known face away. It puts others beside it.

Both builders were told to use no other agent, so the look with fresh eyes, which the skill asks for, did not take place. These
findings are the kind it is for. Four signs were added to "Unfinished": too few pixels for double size, several ways of drawing side by side,
something that is taken away and leaves no gap, and a button that does nothing. No trial was run with these four.

## Limits

One run per model shows what can happen and proves no rate. The owner has not seen the pages. gemini-4-neon was not tried. One proposal
in 44 to 50 minutes does not show that three fit into 120. The skill says what to do if they do not.

Sheets first, then the rest: ~/.cache/codexclaw/bench/next-2612/trial-results/captures/trial-a-1440.png, trial-a-390.png, trial-b-1440.png,
trial-b-390.png. Pages: trial-results/page-a.html and page-b.html.

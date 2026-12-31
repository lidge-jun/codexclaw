# Interaction craft

Read before you build or change a text field, search, a sheet, a header, a chat or a permission prompt in an app.
A capture shows none of these defects. They appear when a person taps, types and goes back, so every rule ends in
a test on the running app.

One idea carries all eight: **a tap changes what the person asked for, and everything that stays keeps its place.**

## 1. A field takes the text where it stands (UX-FOCUS-01, DEFAULT)

- What looks like a text field puts the cursor there. Screen, header and list stay.
- Leave a tab bar below the field alone: the keyboard
  [covers it](https://m3.material.io/components/navigation-bar/guidelines). Take the bar away only together with the
  rising keyboard, never on focus (`:focus`, `onFocus`): the field would slide from under the finger and lose the tap.
- What opens an editor or a search page is a button. It looks like one and says what it opens.

**Test:** tap the field, with a real tap and not by `focus()`, and type at once. Same screen, same number of steps
back, the text in this field.

## 2. The keyboard has a way out (UX-KEYBOARD-01, DEFAULT)

- The focused field and its send or save button stay visible above the keyboard. Tie them to its real position
  (layout guide, insets), never to a computed height or a second animation.
- Every field can be left without sending. iOS: drag the content down, or tap an empty place. Android: go back, or
  tap an empty place. The app has to add the tap, the system
  [does not](https://developer.android.com/develop/ui/views/touch-and-input/keyboard-input/visibility).
- On Android a drag must still scroll to what the keyboard hides. One chat app
  [turned closing by drag off](https://github.com/a-ghorbani/pocketpal-ai/blob/433b645fb8dddfa8bba4726e47d0f0d7546a53cb/src/components/ChatView/ChatView.tsx#L1080-L1088)
  there for that reason.
- With the keyboard open, a row or button works at the first tap. The draft survives every way out.

**Test:** with a draft in the field, use each way out, then tap a row once. The keyboard leaves, the draft is
there, the row reacts once.

## 3. One input at a time (UX-INPUT-MODE-01, STRICT)

- The bottom of a chat holds one thing: composer, search controls, selection, or the reason why writing is blocked.
  Store it as one value, never as two booleans.
- Opening search in a chat takes the composer away. [Signal](https://github.com/signalapp/Signal-iOS/blob/8bbac7867195482f5f91d51aa5f2d93d323adeda/Signal/ConversationView/ConversationViewController%2BBottomBar.swift#L69-L71)
  and [Telegram](https://github.com/TelegramMessenger/Telegram-iOS/blob/4334a025cfdfcbf10ed5d98d5f07914797e7c19f/submodules/TelegramUI/Sources/ChatInterfaceStateInputPanels.swift#L72)
  do so. Closing search brings the composer back with its draft.
- Follow "search is open", not "search has the focus". It
  [can lose the focus and stay open](https://developer.apple.com/documentation/swiftui/managing-search-interface-activation).
- Back closes the innermost layer first: keyboard, search, sheet, screen.

**Test:** write a draft and open search in the chat. One text field is left. Close it. The draft is back.

## 4. Search opens in place (UX-SEARCH-01, DEFAULT)

- The field grows out of the control that was tapped, or a layer covers the list. No row is pushed down to make room.
- Two controls with two jobs. **Clear** appears with the first letter, empties the field and keeps the focus.
  **Cancel**, on Android the back arrow, is there as soon as the field is open. It ends search and closes the keyboard
  ([Apple](https://developer.apple.com/videos/play/wwdc2026/292/),
  [Material](https://m3.material.io/components/search/guidelines)). Title, list and scroll position are as before.
- iOS puts the field at the bottom if there is room, and at the top if the bottom is taken, as in a chat
  ([HIG](https://developer.apple.com/design/human-interface-guidelines/search-fields)). Material puts it at the top.
- No defect: a field that is always visible, a list that a finger pulls down to show search, a search tab with its
  own page, and the system search of iOS, which moves the field to the keyboard and may hide the title.

**Test:** note the top of the first row, open search and wait until all rests. The row moved by 3 px at most, or it
is covered. A layout-shift score does not help: it [leaves out](https://web.dev/articles/cls) what moves within
500 ms after a tap.

## 5. One header for all sheets (UX-SHEET-HEADER-01, DEFAULT)

- One component owns title, alignment, height and both sides. A screen passes words and actions, never styles.
- Left or centered is your choice, made once. Good apps differ. The mix is the defect.
- iOS: Cancel on the leading side, Done on the trailing side, never Done alone
  ([HIG](https://developer.apple.com/design/human-interface-guidelines/sheets)). Material's full-screen dialog: a
  close icon and a verb such as Save ([M3](https://m3.material.io/components/dialogs/guidelines)). Where nothing is
  entered, a close icon is enough.
- Swiping down and going back do what Cancel does. They ask only if something would be lost. An approval that is
  swiped away has no answer yet.

**Test:** open every sheet of the app and lay the captures side by side. Titles and buttons stand in the same place.

## 6. A header has a budget (UX-HEADER-BUDGET-01, DEFAULT)

- On a phone: one control to go back or open the menu, the title, and two actions at most. The "…" menu counts as
  one. Two is our number. Material says "[one action, two if necessary](https://m3.material.io/components/app-bars/guidelines)",
  Apple "[a maximum of three](https://developer.apple.com/design/human-interface-guidelines/toolbars)" groups.
- For the rest, in this order: drop it if it repeats another control, move it to the thing it acts on (row,
  selection, composer), use a bottom toolbar, then one "…" menu with three entries or more. No function gets lost.
- Never in the menu: the main action, what people use on every visit, stopping work that runs, an approval that
  waits, consent, payment. Delete stands last in it, marked as such. People [often cannot guess](https://www.nngroup.com/articles/contextual-menus-guidelines/) what a menu hides.
- An action has one home, not the header, the tab bar and a floating button at once.

**Test:** one table with every header of the app and its controls. None has more than two actions.

## 7. New is the same screen, still empty (UX-CONTINUITY-01, DEFAULT)

- A new chat is the chat screen without messages: the same header, the same composer in the same place, the same
  list. Only the middle differs. What stays into the next step "[should remain consistent](https://benji.org/family-values)".
- Suggestions lie in the empty middle, so nothing moves when they go.
- Choices before the first message (model, machine, folder) have the place that they keep afterwards. If set-up
  needs a screen of its own, the chat replaces it, so that back leads to the list.
- Create the id on the device. Saving the first message never replaces or remounts the screen
  ([traps by framework](../stacks/mobile-native.md#7-defaults-that-cause-interaction-defects)).

**Test:** send the first message. Header and composer keep their place, the message is there at once, back leads
to the list, and the new chat stands in it.

## 8. Ask once (UX-ASK-ONCE-01, STRICT)

- A question is the same if the one who asks, the action, the target, the scope and the exact content (amount, text,
  diff) are the same. Build its key from fixed ids, never from a name that loads later.
- A yes covers one run, unless the person chose to have it remembered. What cannot be undone or leaves the app asks
  for every new run. Only a retry of the same request reuses the answer. If the person asks for the same thing again, that
  is a new request: ask, then do it. Never reply that it was already approved.
- One place keeps the answer, yes or no, and how long it holds. Every surface reads it before it shows a prompt.
- A second request for the same question waits for the same answer. An answer on one device closes the prompt on
  the others.
- Ask again if anything in the key changed, the answer ran out or was withdrawn, or the prompt was closed without an
  answer. If you cannot tell whether it is the same question, ask.
- Offer "always allow" only if the prompt [shows everything](https://code.claude.com/docs/en/permissions) that it
  will allow. It also settles the same requests that already wait.
- No screen of your own before a system prompt by habit. iOS accepts one with
  [a single button](https://developer.apple.com/design/human-interface-guidelines/privacy) that leads to the prompt.
  Android wants one [when the system says so](https://developer.android.com/training/permissions/requesting) or the
  reason is unclear, with a way to decline.

**Test:** deliver the same request twice at once, and again after a restart. One prompt, one effect, both callers
answered. Then change its content. It asks again. What an approval has to show is in [agent action UX](../direction/agent-action-ux.md).

## Run the tests

Test on a device or a simulator with its hardware keyboard off. Report each rule as passed, failed, not run or not
applicable. A browser at 390 px shows no keyboard, so rule 2 is not run there. On the web, run this before and after
one tap and compare. With empty `rows`, put in the selector of your own rows:

```js
JSON.stringify((() => {
  const box = (e) => e.getBoundingClientRect(), all = (s) => [...document.querySelectorAll(s)];
  const seen = (e) => { const b = box(e), hit = document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2); return b.height > 0 && !!hit && e.contains(hit); };
  const tops = (s) => all(s).filter(seen).slice(0, 5).map((e) => Math.round(box(e).top) + " " + (e.innerText || e.ariaLabel || "").trim().slice(0, 24));
  return { url: location.href, back: history.length, focus: document.activeElement.outerHTML.slice(0, 90),
    fields: all("input:not([type=checkbox], [type=radio], [type=range], [type=submit], [type=button], [type=file]), textarea, [contenteditable]:not([contenteditable=false]), [role=textbox]").filter((e) => !e.disabled && seen(e)).length,
    heads: tops("header, h1, h2, [role=heading]"), rows: tops("li, tr, [role=listitem], [role=option], article") };
})())
```

Use the platform's own search field, sheet and keyboard parts first. One that you make has to do all of the above.

## Where to look it up

Read 2026-12-31. Check again by 2027-06-30. Open the page before you quote it.

- **iOS**: [HIG](https://developer.apple.com/design/human-interface-guidelines), pages toolbars, search fields, tab bars,
  sheets, modality, virtual keyboards, privacy. WWDC on [search](https://developer.apple.com/videos/play/wwdc2026/292/)
  and on [fluid interfaces](https://developer.apple.com/videos/play/wwdc2018/803/).
- **Android**: [Material 3](https://m3.material.io/components), pages search, app bars, navigation bar, dialogs, bottom
  sheets. The guides on keyboard and permissions above, and on
  [back](https://developer.android.com/guide/navigation/custom-back/predictive-back-gesture).
- **Why**: NN/g on [modes](https://www.nngroup.com/articles/modes/) and menus, [Family values](https://benji.org/family-values),
  [Rauno Freiberg](https://rauno.me/craft/interaction-design), [Emil Kowalski](https://github.com/emilkowalski/skills),
  [Vercel](https://vercel.com/design/guidelines). The last three write mostly for the web.
- **How good apps do it**: the code of Signal and Telegram above, [Bluesky](https://github.com/bluesky-social/social-app),
  [Element X](https://github.com/element-hq/element-x-ios).

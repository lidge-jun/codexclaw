# Form Design Patterns

Validation timing, multi-step wizards, auth forms, file upload, and search/filter.

## 1. Validation Timing

| Strategy | When | Use For |
|----------|------|---------|
| **On blur** (default) | User leaves the field | Most fields — email, name, phone |
| **On submit** | Form is submitted | Short forms (≤ 4 fields), payment |
| **Real-time** | As user types, debounced 300ms | Username availability, search |
| **On blur + on change after first error** | First error on blur, subsequent on keystroke | Long forms |

- Never show errors on empty fields before first interaction
- Error appears below the field, not in a top-level alert
- Error state: red border + error icon + message text (never color alone)
- Success state: green check on field, NOT green border (a11y)
- Clear error when user starts correcting

## Multi-Step Form (Wizard)

- Step indicator always visible (horizontal bar or numbered pills)
- Back button preserves all entered data
- Validate current step before allowing Next
- Final step shows summary before Submit
- Save partial state to sessionStorage (refresh-safe)
- Mobile: full-width steps, no horizontal scroll for indicator
- Max 5 steps — break longer flows into separate forms

## Auth / Password Forms

Sign in: email or username, password with show/hide, "Forgot password?", the action, then other providers. Sign up:
email, password with a strength meter below, confirmation, terms, the action.

- Show/hide toggle as icon button inside the password field
- Strength meter: visual bar (red → yellow → green) + text label
  - Weak: < 8 chars or common password
  - Medium: 8+ chars, mixed case
  - Strong: 12+ chars, mixed case + number + symbol
- Never disable paste on password fields
- `autocomplete`: `username`, `current-password`, `new-password`
- Passkey/WebAuthn: offer as primary when supported
- Wrong credentials: "Invalid email or password" (never reveal which)

## File Upload

- `accept` attribute: specify allowed types
- Max file size visible in drop zone text
- Individual progress bar per file
- Preview: thumbnails for images, icon + filename for documents
- Failed files: red highlight + retry button
- Multiple files: drag handles if order matters
- Drop zone is `<button>` or `role="button"`, keyboard-activatable
- Mobile: tap opens file picker, camera option for images

## Search / Filter

Filter dropdowns, sort menus, and search comboboxes use the project's unified
dropdown design layer (build mode `dropdown-layer.md`
FE-DROPDOWN-LAYER-01): one skin, behavior-correct primitive per pattern.

Show the number of results, the number of active filters and one way to clear all of them. How the field opens, clears
and closes in an app is in [interaction craft](../build/interaction-craft.md#4-search-opens-in-place-ux-search-01-default).

- Debounce search input 300ms before querying
- Empty: show suggestions or recent searches
- Filter state reflected in URL query params (shareable, back-button works)
- Loading: skeleton results, not blank screen
- No results: helpful message + suggest clearing filters

## Cross-references

- Mobile form rules: `dev-design/references/build/mobile-ux.md`
- Validation UX states: `ux-states.md` §9
- Schema validation: build mode [React stack](../stacks/react.md) (Zod + react-hook-form)

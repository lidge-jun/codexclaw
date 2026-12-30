# UX States — Onboarding, Empty, Error, Loading & Disclosure

## 1. Onboarding & First-Run

- Enable a valuable action before profile completion; deliver core value within 60s.
- Collect only Day-1 essentials; make every tutorial/walkthrough skippable; seed starter templates/sample data so the first view is never empty.
- Ask for permissions at the moment of need with a one-line explanation, never during onboarding.

| Pattern | Use when | Avoid when |
|---|---|---|
| Contextual tooltip | Feature appears for first time | Already discovered |
| Coach mark / spotlight | Complex multi-step workflow | Self-explanatory UI |
| Multi-step tour | Major new release | First-time onboarding (too heavy) |
| Empty-state onboarding | Data-backed dashboard/list | Views that always have data |
| Progressive profiling | Preferences gathered over time | One-time setup |

## 2. Empty States

Every major view needs a deliberate empty state (never blank or bare `"No data"`):

| Type | Scenario | Copy tone |
|---|---|---|
| Informational | User hasn't acted yet | Neutral guide (`"Add your first project to get started"`) |
| Action-oriented | Needs user input | CTA-forward (`"Create your first workspace"`) |
| Celebratory | All items resolved | Positive (`"All caught up!"`) |

- Tailor copy to exact scenario (first-use vs zero-search-results vs completed); use one clear primary CTA + optional secondary link.
- Zero-search: suggest filter/spelling alternatives. First-use: offer templates/samples. Announce state transitions via ARIA live regions.

## 3. Error State Taxonomy

Every error answers: **(1) what happened, (2) why, (3) what to do next.** Never blame the user (`"Enter a valid email"` not `"You entered an invalid email"`), never use color alone (pair icon + text), never expose stack traces.

| Pattern | Trigger | Recovery | Severity |
|---|---|---|---|
| Inline validation | Structured fields (email, password) | Live/per-step feedback | Preventative |
| Toast | Low-severity transient error | 3–5s non-modal + optional retry | Ambient |
| Banner | Maintenance, degraded, rate limit | Persistent, dismissible, wait time/status link | Ambient |
| Empty-state error | Zero search/filter results | Suggest broader filters or creation | Informational |
| Permission denied | Missing role/scope | Request Access or role info | Informational |
| Timeout (`>10–15s`) | Slow response | Cancel + Keep Waiting | Interrupting |
| Network failure | Offline / dropped connection | Offline mode + auto-retry on reconnect | Interrupting |
| Full-page error | Critical load failure | Branded Try Again + escape hatch | Interrupting |

### Dedicated Error Pages

| Page | Required elements |
|---|---|
| **404** | Brand mark + search + top nav + popular links (never a dead end) |
| **500** | Branded reassurance + status page link + retry button + backoff (`2s, 4s, 8s`) |
| **Maintenance** | Static HTML (independent of broken backend) + ETA + status link |
| **Offline** | Service-worker cached `/offline.html` + cached content list |

```js
self.addEventListener('install', (e) => e.waitUntil(caches.open('offline-v1').then((c) => c.add('/offline.html'))));
self.addEventListener('fetch', (e) => {
  if (e.request.mode === 'navigate') e.respondWith(fetch(e.request).catch(() => caches.match('/offline.html')));
});
```

## 4. Loading States

| Scenario | Pattern | Rules |
|---|---|---|
| Initial load | Skeleton matching real layout | Left-to-right `background-position` shimmer (`1.5–2s`), >=300ms min display, 200ms fade into content |
| Refresh | Stale-while-revalidate | Keep prior data + subtle indicator |
| Action | Optimistic update | Apply immediately; revert visibly on failure |
| Long op (`>3s`) | Progress bar / % | Show real progress + ETA if known |
| Background job | Toast / status badge | Non-blocking |
| Infinite scroll | 3–5 bottom skeleton rows | Reserve height to prevent jump |

## 5. Progressive Disclosure

Show essential controls first; reveal advanced/optional controls via step-by-step wizards, conditional toggles (`"Advanced Settings"` collapsed by default), contextual fields, accordions, tabs, popovers, or lazy-loaded detail.
- **Rules:** hidden options must stay discoverable; save progress across steps; never hide simultaneous comparison data, critical safety notices, or destructive warnings.

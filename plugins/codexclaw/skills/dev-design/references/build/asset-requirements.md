# Asset Requirements

Visual surfaces need real visual evidence. A picture is one means; a subject that turns, opens, or changes is made as 3D, film, or drawing in code. Abstract backgrounds, blobs, and generic icons never substitute when users must understand a product, place, object, workflow, game, or state.

## Asset Decision Table

| Surface | Required Asset Type |
| --- | --- |
| Product / object / venue / person | The subject itself: photo, film, model, or drawing |
| Marketing / landing page | The subject going through the page, in the medium its idea chooses |
| Dashboard / tool | Real state preview, chart, table, workflow screenshot, or diagram |
| AI tool | Process state, provenance, result preview, permission boundary, or diagram |
| Education / kids / community | Illustration, character, or guided visual allowed |
| Fintech / gov / B2B | What explains the service: real screen, true data, object, or scene (idea decides) |
| Game | Game assets mandatory |
| Documentation | Screenshots or diagrams when they clarify a task |

**Does not count:** abstract gradient mesh, decorative blob/orb, generic icon row, fake dashboard with random numbers, low-polish AI image, unrelated stock photo, unadapted public 3D icon pack, or generic icons in place of brand SVGs (`brand-asset-sourcing.md`).

## Material (FE-MATERIAL-01, DEFAULT)

The idea decides whether a screen has a material, a light or a texture. That choice is direction and
stays open. This section is craft and starts after the choice: how well it is made, in code, rendered,
photographed or generated. Run one heavy rendering job at a time. The others wait and do not skip it. Give all pictures of one page one
treatment, such as one light, one ink or one material. Look at normal size and at double size:

- **One light**: direction, color, softness and contact shadows agree. No glow that such a light would
  not have.
- **The surface** has the grain and wear of that material at a believable size, and no even noise over
  everything.
- **The words belong to it**: they follow its perspective, take its light and grain, and have the edge
  of the way they were made. They stay real text with enough contrast.
- **Interface text and button** have a clear place, on an object or on a calm area that is plainly the
  page.
- **Detail is even**: nothing rich beside something accidentally empty or blurred, and no shape copied.

A picture and its ground belong to one light and one place. Two ways are complete, and the idea chooses
between them:

- **The whole scene is finished** to the same detail. Ground, light and tone take the object in, best from one scene in which the subject can still change.
- **The object stands on a plain ground** that does not pretend to be a place, and holds at double size. A
  ground in strong contrast shows every flaw of a made object.

A half-blended picture is a defect to repair. So is a glossy render on a loud color that gives it neither
light nor shadow.

When a check fails, work on it in this order:

1. Refine it.
2. Change the technique: 3D rendering, a real photograph, a scan, cut-outs, image generation, vector
   work by hand.
3. Bring the detail of the other parts up to it.

That it is hard to make is no reason to change the idea. If it still falls short, show it to the person
and name the weak point. Never replace it silently with something simpler.

### Sketch (FE-ASSET-SKETCH-01, DEFAULT)

A few plain shapes in CSS or SVG in place of a real object, place or person are a sketch and no finished version.
Take another way to make it from the list above. The check warns about a page without picture, canvas, video or 3D
whose drawing has only a few shapes. It cannot see whether the drawing is itself the idea. That is not for the builder or the
coordinator to say: either a reader who did neither is convinced at double size, or it is made again by other means or reported as open.

## Asset Sourcing Workflow

Applies to shipped content assets (photos, illustrations, textures, motion clips, screenshots, diagrams, brand SVGs). Try sources in order; stop at the first usable asset. A changing subject is modeled, filmed, or drawn first.

| Priority | Source | When to Use |
|---|---|---|
| 1 | Project existing assets | `images/`, `public/`, `assets/` in the repo |
| 2 | `ima2` CLI (canonical) or `$imagegen` fallback | Probe `ima2 status` (try `ima2 serve` before falling back). Use `ima2 gen`, `ima2 edit`, `ima2 video` per prompt protocol below |
| 3 | Licensed photo | Keyless: `https://api.openverse.org/v1/images/?q=<words>` or Wikimedia Commons API (checked 2026-12-26). With key: Unsplash or Pexels API. Always add `alt` |
| 4 | CSS device frame + real screenshot | App mockup heroes: pure CSS frame wrapping a real product capture |

When one source fails, try the next, then ask the person.

### Mockup Pipeline & Concept Boundary (FE-ASSET-CONCEPT-01, DEFAULT)

- **Device mockups:** map a real current UI screenshot onto a 3D frame (Rotato/MockRocket/Figma) or composite it into a generated scene; extract video frames for scroll playback (`motion.md`). Never ship AI-generated product UI pixels.
- **Pre-code concept mockups:** legal for exploration before code, never shipped as UI pixels. Generated photographic, texture, illustration, or motion content assets may ship when they pass provenance, license, a11y, perf, and visual QA.

### Provenance & Delivery Rules

- Keep the source and license of every photo that was not supplied, and credit it where the license asks for it. Record photo licenses and generated-asset origin in the asset manifest, dev note, or PR.
- Captured third-party references follow `reference-capture.md` with an adjacent manifest and **never** enter shipped project assets.
- Verify mobile + desktop rendering, intrinsic dimensions, aspect ratio, crop, `alt`, loading behavior, and that visuals never obscure text or primary actions.

## Agent Image Prompt Protocol (FE-ASSET-PROMPT-01, DEFAULT)

Write exhaustive, senior-brief prompts (never vague one-liners). Prefer real photography, generated bitmaps, textures, illustrations, or `ima2 video` over decorative CSS gradient washes.

**Required fields** (omit only if inapplicable): `Use case`, `Asset type`, `Primary request`, `Scene/backdrop`, `Subject` (material, color, shape, posture), `Style/medium`, `Composition/framing` (angle, crop, negative space), `Lighting/mood` (source, direction, color temp), `Color palette`, `Materials/textures`, `Text (verbatim)` (exact string, style, placement), `Dimensions`, `Constraints`, `Avoid`.

| Purpose | Quality | Size |
|---|---|---|
| Draft / iteration | `low` | `1024x1024` |
| Final hero / product shot | `high` | `1536x1024` (or target aspect) |
| OG / social card | `high` | `1200x630` (nearest 16px multiple) |
| Mobile hero | `high` | `1024x1536` |
| Print / 4K | `high` | `3840x2160` or `2160x3840` |
| Texture / tile | `medium` | `1024x1024` |
| Icon / avatar | `medium` | `512x512` or `256x256` |

**Specificity bar:** specify exact object, surface, light direction, framing, palette, and open copy space (e.g. `"wide landscape product shot of a matte black thermos on wet granite, soft morning window light from left, shallow DOF, warm neutral tones, open space for words"` — never `"a nice hero image"`).

**Korean text in images:** quote the exact string (`"오늘의 추천"`), specify `고딕체` or `명조체`, placement, and size; inspect rendered output—garbled Hangul must be regenerated or edited.

**Reference images:** attach existing brand/style assets via `--ref style.png` (label each image's role in the prompt: composition vs style).

### Parallel Generation, Selection & Routing

- **FE-ASSET-PARALLEL-01 (DEFAULT):** Choose strategy by intent:
  - Same-prompt batch: `ima2 gen "<prompt>" -n 4 -d ./candidates --quality high`
  - Structural variants (SSE): `ima2 multimode "<prompt>" --max-images 4 -d ./candidates`
  - Distinct prompts/providers: background `ima2 gen ... &`, monitor via `ima2 ps --json`, cancel via `ima2 cancel <id>`, `wait`. Server cap defaults to 24 concurrent jobs (`TOO_MANY_JOBS` HTTP 429)—check `ima2 ps --json` before large batches.
- **FE-ASSET-SELECT-01 (DEFAULT):** Inspect all candidates with `view_image` before picking. Score on subject fidelity, composition, palette, text render, asset-type fit, and technical quality. Pick **one** winner, record why, and fix weak spots with targeted single-change iterations or `ima2 edit` (repeat invariants every pass).
- **FE-ASSET-PROVIDER-01 (DEFAULT):** Route by job (`--provider <p>`): GPT OAuth (`oauth`, `--mode direct` for Korean text, `--quality high` for product detail); Grok (`grok`) for trending/web-grounded references; Gemini (`gemini-api`) for cheap drafts.
- **`$imagegen` fallback:** single-provider sequential calls; same prompt specificity, candidate inspection, and solid-background rules apply.

## Asset Background Strategy (FE-ASSET-BG-01, DEFAULT)

Never request `"transparent background"` or `"PNG with alpha"` in prompts—models burn in fake checkerboards or ignore it. Generate on a **pure solid background** using `--mode direct`, explicit hex (`#000000` for light/reflective chrome/glass, `#ffffff` for dark/opaque subjects, or exact page bg hex), and explicit bans (`"PURE SOLID #000000 background. No checkerboard, transparency pattern, gradient, floor plane, shadow, vignette, or ambient glow"`).

| Method | When to Use | How |
|---|---|---|
| CSS `mix-blend-mode` | Black bg → dark page | `mix-blend-mode: screen` (black becomes transparent) |
| CSS `mix-blend-mode` | White bg → light page | `mix-blend-mode: multiply` (white becomes transparent) |
| `ima2 edit` / Canvas Mode | Targeted cleanup | `ima2 edit asset.png --prompt "remove the background completely, keep only the [subject]"` |
| Programmatic removal | Batch pipeline | `sharp` / ImageMagick / `rembg` |

```css
.chrome-asset { mix-blend-mode: screen; }   /* black bg on dark page */
.product-asset { mix-blend-mode: multiply; } /* white bg on light page */
.asset-container { isolation: isolate; }     /* stop blend leaking to parent */
```

## Image-Set Continuity (FE-IMAGE-SET-CONTINUITY-01, DEFAULT)

As few as the shots need. Show the same subject in a new state before you add another picture, and add one only for what the present one cannot show. Never one picture per section by default. Anchor multi-image sets to the first frame with `--ref`.

- **Hold constant:** brand world, palette/accent logic, type-scale & spacing discipline, CTA family, icon/illustration mood & grade, copy tone, border-radius language.
- **Vary freely:** composition anchor, background mode (solid/full-bleed/duotone/atmospheric), section size/density, second-read placement.

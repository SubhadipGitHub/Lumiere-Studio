# Lumière Studio — Design & Architecture Review

> **Status:** Phase 0 (v0.1.0) fixed #1, #3, #5, #6, #7, #9, #10, #13, #16, #19, #24 and the interim part of #4.
> Phase 1 (v0.2.0) delivered the §5 state split (doc/session/prefs), UI-from-state, undo/redo and browser-saved preferences.
> Phase 2 (v0.3.0) delivered the §5 persistence + editable-download design, and fixed #21 (seeded rendering). #11 is partly addressed
> (object URLs, no base64 copies); downscaling and pre-baked filters remain in Phase 3.
> Phase 3 (v0.4.0) fixed #4, #8, #11, #12, #14, #15, #20 and the §4 accessibility gaps, and delivered the §5 target
> architecture (build, modules, pure renderer, CI). Phase 4 (v0.5.0) fixed #2 (frame-exact WebCodecs MP4) and #22 (seamless loop).
> Phase 5 (v0.6.0) fixed #17 (shape/rotation-aware hit-testing), #18 (wheel only over a slot), #23 (sticky mobile preview, pinch,
> touch hints) and the §4 design items (layout thumbnails, one selected state, type scale, custom colours, safe zones,
> countdown, reduced motion). Text snapping to safe positions was replaced by a warning chip.
> Still open: the §4 "Text" row (alignment, per-line size, auto-fit), now in Phase 6.
> Line numbers below refer to the original file (the baseline commit), not the current `index.html`.

**Reviewed:** 2026-12-01 · **Subject:** `source_code/Lumiere Pre-Wedding Reel Studio.html` (2,316 lines, single file)
**Lens:** senior product designer and senior front-end architect, reviewing against the target of a public
GitHub Pages app with versioned releases, editable project downloads and browser-saved preferences.

---

## 1. Verdict

The visual direction is strong and the core renderer is well built for a single-file prototype. The palette and
typography read as wedding editorial, and the layout geometry is cleanly parameterised. The effects stack is
ordered sensibly (matte → panels → leak → particles → vignette → grain → type), and privacy comes for free
because nothing leaves the browser.

It is not yet ready to ship as a product. Three things block that:
1. **Export reliability.** Video is real-time and stops depending on playback state. Pausing during export hangs it,
   and most browsers produce WebM, which Instagram mobile upload does not accept.
2. **The state architecture blocks the owner's goals.** UI selection lives in CSS classes, not in `state`. Without
   a state→UI sync layer, preferences, project files and undo can't be built.
3. **Production hygiene.** It relies on the unpinned Tailwind Play CDN, has a self-XSS through file names, never
   waits for webfonts, and has no git repo, version or deploy pipeline.

---

## 2. Feature inventory (what exists today)

| Area | Capability |
|---|---|
| Canvas | 9:16 (1080×1920), 4:5 (1080×1350), 1:1 (1080×1080). CSS-scaled live preview |
| Photos | 5 slots, batch upload, per-slot zoom 0.8–2.5× / pan X / pan Y sliders, drag-to-pan, wheel-to-zoom, reset framing, generated placeholder portraits |
| Layouts (10) | 3-panel split, 2 vertical, 2 horizontal, 2×2 grid, 4 filmstrip (sprockets), 5 mosaic, polaroid stack (tilted, blurred backdrop), archway duo, heart cameo inset, single full-bleed |
| Frame | Border/gap 0–32, corner radius 0–48, 5 matte colours + "Photo Blur" matte (slot-1 photo blurred) |
| Quote | Eyebrow, multi-line headline (auto-wrap), couple names, date/venue. 7 fonts incl. Noto Serif Bengali. 5 backdrops (radial, glass, gradient, hairline, none). 5 colours. Position, size, letter-spacing, glow. Staggered fade-in |
| Presets | 7 quote presets in Countdown / Poetic / Bengali categories |
| FX | 7 particle styles + none, 6 tints (incl. iridescent), density, size. 6 colour grades. Light leak, vignette, film grain |
| Motion | Duration 5/8/10/15 s. 4 Ken Burns styles. Intensity. Play/pause/replay/scrub timeline |
| Export | PNG snapshot of the current frame. Video via MediaRecorder (MP4 if supported, else WebM, 7 Mbps, 30 fps) |

---

## 3. Issues: bugs and defects (severity-ranked)

Severity: **P0** blocks shipping · **P1** clearly wrong behaviour users will hit · **P2** polish/edge cases.

### P0
| # | Issue | Where | Failure scenario |
|---|---|---|---|
| 1 | **Video export never finishes if paused.** Stopping depends on `elapsed >= duration`, and the play/pause button still works during recording. | L1610–1619, L2265 | Start Export → press Pause. `elapsed` freezes, MediaRecorder records a still frame forever, and no file is ever saved. Replay or scrubbing during export likewise stretches or corrupts the clip. |
| 2 | **WebM output where MP4 recording isn't supported (notably Firefox and older Chromium).** The MP4 path only works where `video/mp4;codecs=avc1` recording is supported. *Update 2026-12-01: current desktop Chrome produced an MP4 in testing. Since v0.1.0 the WebM case warns the user.* | L1954–1971 | A user downloads a `.webm` "reel" that Instagram's app and many phones won't import. That is the core job of the product. |
| 3 | **Self-XSS via file name.** `p.name` comes from `file.name` and is interpolated into `innerHTML`. | L1662, L1741 | A file named `<img src=x onerror=alert(1)>.jpg` runs script. This becomes a real XSS once project files (which carry names) can be shared and imported. |
| 4 | **Tailwind Play CDN in production.** It is unpinned, runs the JIT in the browser, Tailwind documents it as not for production, and it can't use SRI. | L7 | Upstream changes can break or alter the UI with no deploy on our side. It also causes a flash of unstyled content and a console warning. |

### P1
| # | Issue | Where | Failure scenario |
|---|---|---|---|
| 5 | **The UI and the canvas disagree on first load.** The subcaption input shows "December 2026 • Kolkata", but `state` renders "Counting every heartbeat…". | L295 vs L855 | The user edits the field thinking it's what's on screen. The canvas shows different text until the first keystroke. |
| 6 | **PNG snapshot captures a mid-animation frame.** It uses the current `elapsed`, so text fade alpha, Ken Burns zoom and particle positions are whatever they happen to be. | L1927–1930 | Save PNG right after Replay gives faded or invisible quote text and framing that differs from what the user set. |
| 7 | **Fonts are never awaited.** Sample portraits are rasterised to JPEG at `onload` (possibly with fallback fonts, baked in permanently). Canvas text may render with fallback faces, especially Bengali subsets, which only load on demand. | L936–945, L2298 | Placeholder cards show system serif. The first video frames may flash with a fallback font. |
| 8 | **Forced `italic 600` on every headline font.** Cinzel, Noto Serif Bengali and Plus Jakarta have no italic, and Great Vibes/Pinyon have only 400 weight, so the browser synthesises fake oblique/bold. | L1408, L1500 | "Cinzel Royal Serif" renders as a skewed faux-italic. Script fonts look smeared. Bengali conjuncts can degrade. |
| 9 | **Unclamped frame delta.** `dt` after a hidden tab or a long GC pause can be many seconds. | L1607 | Switching tabs during export makes the clip end early with a frozen tail. Preview playback jumps. |
| 10 | **Image upload has no error path.** No `img.onerror` or `reader.onerror`. HEIC (the iPhone default) fails silently outside Safari. | L1735–1751 | The user picks a photo and nothing happens, with no message. |
| 11 | **Full-resolution data URLs everywhere.** Photos are read as base64 and drawn every frame at full size with `ctx.filter`. | L1750, L1119, L1143 | A 12 MP photo means about 16 MB of base64 per slot, plus per-frame filtered draws. Preview stutters and real-time export drops frames on mid-range phones. |
| 12 | **Per-frame full-canvas `blur(36px)`** for the Photo Blur matte and the polaroid layout. | L1562 | The most expensive operation runs 60×/s even though its result never changes. `ctx.filter` also has limited or recent Safari support, so grading and blur may silently no-op on older iOS. |
| 13 | **Bengali preset switches the font but never switches it back.** | L1810–1813 | Apply a Bengali preset, then a Poetic preset, and English text renders in Noto Serif Bengali. |
| 14 | **No Bengali fallback in other font stacks.** | L304–310 | Typing Bengali with Great Vibes/Cinzel selected falls back to an arbitrary system font. |
| 15 | **Only the headline wraps.** Eyebrow, names and subcaption are single `fillText` calls. | L1491, L1525, L1540 | Long venue lines or Bengali subcaptions run off both edges of the 1080 px canvas. |
| 16 | **Controls stay live during export.** Layout, ratio, text and drag are all still interactive. | L1943–2014 | Changes made mid-export get recorded into the video. A ratio change resizes the canvas mid-stream. |

### P2
| # | Issue | Where |
|---|---|---|
| 17 | Hit-testing ignores rotation (polaroids) and shape (heart/arch), so drag can target the wrong slot near edges. | L1853–1864 |
| 18 | The wheel handler always calls `preventDefault`, so page scroll is blocked whenever the cursor is over the canvas. | L1907–1908 |
| 19 | The batch upload input isn't reset, so re-selecting the same files doesn't fire `change`. | L2065 |
| 20 | `ctx.font`/`letterSpacing` are set outside `save()` and leak across frames. | L1408–1411 |
| 21 | `Math.random()` particles and grain mean renders aren't reproducible. That blocks visual tests and "reopen project, get identical output". | L967–984, L1350 |
| 22 | The reel doesn't loop seamlessly. Zoom and text fade snap back at the end, which shows as a jump-cut when Instagram auto-loops. | L1043–1072 |
| 23 | Header copy says "8 sparkle styles" (7 + None). The hint pill says "scroll wheel" on touch devices. | L103, L548 |
| 24 | A placeholder and a Bengali preset used real personal names. *Fixed in v0.1.0: replaced with fictional names.* | L291, L797 |
| 25 | The default colour grade is "Warm Golden Hour" while the copy promises "Original photo untouched". It reads as contradictory. | L865, L175, L1663 |
| 26 | Hit-test and render each call `template.getRects` separately. That's harmless now but would drift if layouts gain randomness. | L1583, L1856 |

---

## 4. Design (UX/UI) review

**What works**
- The editorial palette (cream/sand/champagne/charcoal) and serif/script pairings suit the category.
- Tabbed controls mirror the creative workflow (photos → layout → words → mood → motion).
- Direct manipulation on canvas, with sliders as the precise fallback, is the right pattern.
- The privacy message ("photos never altered or uploaded") is a real differentiator. Keep it prominent.

**Gaps and recommendations**
| Area | Finding | Recommendation |
|---|---|---|
| Layout picker | Text-only cards ("1 wide top hero + 2 bottom split") make users read instead of see. | Mini SVG thumbnails generated from `getRects()` at small size, so there's one source of truth. |
| Mobile editing | The canvas sits above the controls. While typing a quote, the preview scrolls out of view. | Sticky, shrinking preview at the top, or a bottom-sheet control panel. Collapse the 5 tabs into an icon bar. |
| Touch | No pinch-to-zoom. The hint text is desktop-only. | Pointer Events with 2-pointer pinch. Copy that adapts to input type. |
| Instagram safe zones | Text and key faces can land under Reels UI (top bar, caption, action rail). | Toggleable safe-zone overlay (preview only, never exported). Snap text to safe positions. |
| Selection states | Each control group has its own "selected" style (gold ring, charcoal ring, filled pill, white tab). | One selected token: 2 px charcoal ring + cream fill, with `aria-pressed`. |
| Type scale | Heavy use of 9–11 px labels. They're hard to read on phones, and so is the 10 px tab text. | Minimum 12 px for UI labels. Use 11 px only for metadata. |
| Countdown | "10 DAYS TO FOREVER" is hard-coded. | Wedding-date field that computes "N days to go" (with Bengali numerals). This is the app's signature feature. |
| Colour | Fixed swatches only. | Keep the curated swatches and add a custom picker plus "pick from photo". |
| Text | Centre alignment only, one size ratio. | Alignment, a per-line size ratio, and an "auto-fit to width" option. |
| Feedback | The toast has no `aria-live` and success-only styling (always shows a check). | Success/error variants with `role="status"`. Errors must not show a check mark. |
| Destructive actions | "Clear all text" has no undo. Neither does uploading over a slot. | Global undo/redo (Ctrl+Z), plus Reset All. |
| Motion sensitivity | Autoplay with no reduced-motion handling. | Respect `prefers-reduced-motion` for the UI preview (export is unaffected). |

**Accessibility (WCAG 2.2 AA) gaps**
- `role="tablist"` has no `role="tab"`, `aria-selected`, `aria-controls` or arrow-key navigation (L142–163).
- Colour swatches are icon-only buttons with `title` only. Add `aria-label` and `aria-pressed`.
- Slider `<label>`s aren't associated with their inputs (`for`/`id` missing).
- Inputs use `focus:outline-none`, and the border-only focus change is weak. Add a visible `focus-visible` ring.
- The canvas has no text alternative. Add `aria-label` with a summary of the current design.

---

## 5. Architecture review

### Current shape
One global mutable `state`, an imperative DOM, class-toggling event handlers, and a renderer that reads globals
(`ctx`, `state`, `particles`, `grainPattern`). Fine for a prototype, but it prevents:
- **Persistence and project files.** There is no path from `state` to the UI.
- **Offline, frame-accurate export.** The renderer is coupled to the live canvas and the rAF clock.
- **Testing.** The output isn't deterministic and nothing can be imported.
- **Variants.** You can't render the same design at 3 ratios without mutating the live canvas.

### Target shape (incremental, still static-hostable)
```
index.html
src/
  main.js                 # bootstrap, wiring
  version.js              # APP_VERSION, SCHEMA_VERSION
  model/
    defaults.js           # default ProjectDoc + Prefs
    schema.js             # validate + migrate(vN → vN+1)
    store.js              # tiny store: get/set/subscribe, undo/redo stack
  render/
    renderFrame.js        # PURE: (ctx, doc, tSeconds, assets, rng) → draws
    layouts.js  effects.js  typography.js  shapes.js
    assets.js             # decode → downscale → ImageBitmap; cache filtered + blurred variants
  ui/
    panels/*.js           # each panel: render(doc) + emits actions; no class-toggling from handlers
    canvasInteraction.js  # pointer events, pinch, hit-test incl. rotation/shape
  persistence/
    prefs.js              # localStorage 'lumiere:prefs' {schemaVersion, ...}
    autosave.js           # IndexedDB: current doc + photo Blobs
    projectFile.js        # .lumiere export/import (zip: manifest.json + photos/*)
  export/
    png.js                # renders at chosen poster time, text fully visible
    video.js              # WebCodecs VideoEncoder + mp4 muxer (offline, frame-exact); MediaRecorder fallback
```

### Key decisions
| Decision | Recommendation | Why |
|---|---|---|
| Build tooling | **Vite (vanilla JS) + Tailwind CLI**, deployed with GitHub Actions to Pages | Removes the Play CDN, adds hashed assets and ES modules, and keeps a static output. Fallback with zero tooling: commit a compiled `tailwind.css` and use native ES modules. |
| State model | Split **ProjectDoc** (design: layout, photos refs, quote, effects, motion, seed) from **Prefs** (UI preferences) from **Session** (playback, drag) | Each one is persisted differently. Only ProjectDoc goes into project files and undo. |
| UI ↔ state | One-way: `store → render panels`. Handlers dispatch actions only | Required for load-prefs, load-project, undo and reset. Removes the "UI shows X, canvas shows Y" class of bugs (#5). |
| Renderer | Pure function of `(doc, t, assets, seededRng)` | Enables offline export, PNG poster frames, multi-ratio variants, layout thumbnails and visual regression tests. |
| Video export | **WebCodecs + MP4 muxer** (render each frame at `t = i/fps`, encode, mux) behind feature detection. Keep MediaRecorder as the fallback | Guaranteed MP4/H.264 output, faster than real-time on capable devices, and immune to pause, tab-switch and frame-drop bugs (#1, #2, #9, #16). |
| Assets | Decode once to `ImageBitmap`, downscale to ≤ 2× the largest panel, pre-bake grade + blur into offscreen canvases. Invalidate on change | Fixes per-frame cost (#11, #12) and sidesteps Safari `ctx.filter` gaps (grade once using pixel ops if `filter` is unsupported). |
| Fonts | `await Promise.all(FONTS.map(f => document.fonts.load(f)))` before first render and before export. Per-font config `{family, style, weight, hasItalic, script}` | Fixes #7 and #8. Ensures Bengali glyphs are loaded. |
| Randomness | Seeded PRNG (e.g. mulberry32) with `seed` stored in ProjectDoc | Reproducible exports and tests (#21). |
| Security | `escapeHtml` / `textContent` only. CSP `<meta>`. Pin CDN versions with SRI. Validate imported project JSON against the schema | Required once project files circulate (#3). |

### Persistence design (owner goal #4)
| Data | Store | Key / shape | Notes |
|---|---|---|---|
| Preferences | `localStorage` | `lumiere:prefs` → `{schemaVersion, lastTab, defaultRatio, favFont, favTextColor, favTint, favFilter, showSafeZones, reducedMotion, lastQuoteCategory}` | Small and sync. Write debounced at 300 ms. try/catch with in-memory fallback. A "Reset preferences" button. |
| Autosave draft | IndexedDB `lumiere` db → `drafts` store | `{id:'current', doc, updatedAt}` plus a `photos` store of `Blob`s keyed by hash | Restore on load with a "Continue your last design?" prompt. Ask for `navigator.storage.persist()`. |
| Recent projects (later) | IndexedDB | List of `{id, name, thumbnail, updatedAt}` | Lightweight "My designs" gallery. |

Privacy copy: "Saved only in this browser on this device. Clearing site data removes it."

### Editable download (owner goal #3)
Interpretation: a downloadable file the user (or someone they send it to) can reopen and keep editing.
1. **`.lumiere` project file (recommended first).** A ZIP containing `manifest.json`
   (`{schemaVersion, appVersion, createdAt, doc}`) and `photos/slot-N.<ext>` with the original bytes.
   Import via button and drag-and-drop. Validate it, migrate it, and escape every string.
2. **"Editable HTML" variant (the cool one).** A single self-contained `.html` file: the app bundle plus an embedded
   `<script type="application/json" id="lumiere-project">`. Opening it launches the studio pre-loaded and works offline.
   This is feasible because the app is fully static. The file is large (it includes photos), so offer it as "Share editable copy".
3. **Variant pack.** One click exports the same design at 9:16, 4:5 and 1:1 (PNG and/or MP4) as a ZIP.
   The pure renderer and `getRects` make this nearly free.

### GitHub Pages & versioning (owner goals #1–2)
- `git init`. Default branch `main`. Rename the entry file to `index.html` (no spaces). Add `.nojekyll`.
- GitHub Actions: `build` (Vite) → `actions/upload-pages-artifact` → `actions/deploy-pages`, on push to `main`.
- **SemVer** with `APP_VERSION` shown in the footer/about. `CHANGELOG.md` (Keep a Changelog). Tags `vX.Y.Z` → GitHub Releases
  with the built `dist.zip` attached. Optionally publish each release frozen at `/releases/vX.Y.Z/` so older
  versions stay reachable.
- **`schemaVersion` is separate from `APP_VERSION`.** Bump it only when the ProjectDoc/Prefs shape changes, and ship a migration each time.
- Add a Social/OG meta image, a favicon, `<meta name="description">`, and later a PWA manifest plus service worker for offline/install.

---

## 6. Product gaps (beyond current scope)
- **Music.** Audio track upload, a trim/start offset, and fade-out, muxed into the MP4. This is the biggest gap for reels.
- **Story mode.** A sequence of scenes (collage → single photo → closing card) with transitions, not just one animated collage.
- **Beat-synced cuts and motion.** Later, once audio is in.
- **Date-driven countdown series.** Generate "7 days / 6 days / … / Today" variants from one design.
- **Photo tools.** Rotate/flip per slot, swap slots by dragging, a per-slot grade override, face-aware auto-framing (on-device).
- **Localisation.** Bengali UI strings, Bengali numerals in the countdown, and Hindi/Devanagari fonts as a next market.
- **More templates.** Template packs (Bengali wedding motifs: alpona borders, shola, topor silhouettes) as SVG overlays.

---

## 7. Testing strategy (none exists today)
- **Unit tests (Vitest).** `getRects` invariants (inside canvas, no overlap except insets), `migrate()` chains, `escapeHtml`, the countdown maths.
- **Visual regression (Playwright).** Render each layout × ratio at `t=0` and `t=duration/2` with a fixed seed and compare screenshots.
- **E2E (Playwright).** Upload → edit → save PNG; prefs persist across reload; project export → import round-trip is byte-identical in `doc`.
- **Manual matrix per release.** Chrome/Edge desktop, Safari macOS, iOS Safari, Android Chrome. Verify the export plays in the Instagram app.

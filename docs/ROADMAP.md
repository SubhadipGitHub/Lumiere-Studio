# Lumière Studio — Roadmap

The order follows dependencies: each phase unblocks the next. Issue numbers (#n) refer to [REVIEW.md §3](REVIEW.md#3-issues-bugs-and-defects-severity-ranked).
Tick boxes as items ship and note the release tag beside each phase.

---

## Phase 0: Ship-safe hotfixes + GitHub Pages (target `v0.1.0`)
*Goal: a public, versioned URL with no known P0s, still a single file.*

- [ ] `git init`, `main` branch, `.gitignore`, move/rename the app to `index.html` at the repo root (no spaces in the path)
- [ ] Add `.nojekyll`, favicon, `<meta name="description">`, Open Graph/Twitter card image
- [ ] GitHub Actions workflow deploying to Pages on push to `main` (static upload for now)
- [ ] `APP_VERSION = '0.1.0'` constant shown in a small footer/about. `CHANGELOG.md`. Tag `v0.1.0` → GitHub Release
- [ ] **#3** Escape file names and all user strings (`textContent` / `escapeHtml`)
- [ ] **#1 / #16** Lock controls during export. Ignore pause, replay and scrub while recording. Add a Cancel export button
- [ ] **#9** Clamp `dt` (e.g. `Math.min(dt, 0.1)`)
- [ ] **#5** Initialise every input from `state` at boot (fixes the subcaption mismatch)
- [ ] **#6** The PNG renders at a poster time with text fully visible (temporarily set `elapsed` = duration and restore it)
- [ ] **#10** Error toasts for failed image decodes (HEIC hint: "convert to JPG or use Safari")
- [ ] **#7** `await document.fonts.load(...)` for every family (incl. a Bengali sample string) before first render
- [ ] **#13** The Bengali preset font switch is reversible (non-Bengali presets restore the previous Latin font)
- [ ] **#4 (interim)** Pin the Tailwind CDN to an exact version, or commit a compiled `tailwind.css`
- [ ] Confirm the placeholder names are OK to publish (#24)

**Done when:** the Pages URL is live, `v0.1.0` is tagged, and exporting a video while clicking Pause, Replay and switching tabs still produces a correct file.

---

## Phase 1: State architecture + saved preferences (target `v0.2.0`)
*Goal: the UI is derived from state, which unlocks everything after it. Delivers owner goal #4.*

- [ ] Split `state` into `doc` (design), `prefs` (UI preferences) and `session` (playback/drag)
- [ ] Add a small store (`get / set / subscribe`). Panels re-render their selected states from the store (remove class-toggling in handlers)
- [ ] `syncUIFromState()`: every control reflects the store on load and after any external change
- [ ] `prefs.js`: `localStorage['lumiere:prefs']` with `schemaVersion`, a 300 ms debounce, try/catch fallback
  - Persist: last tab, default ratio, favourite font/colour/tint/filter, quote category, safe-zone toggle
- [ ] Settings: "Reset preferences" and "Reset design" actions
- [ ] Undo/redo (Ctrl/Cmd+Z, Shift+Z) over `doc` changes, coalescing slider drags
- [ ] Privacy note in the UI: "Saved only in this browser"

**Done when:** a reload restores preferences, private-mode browsing doesn't throw, and undo works for text, layout and framing.

---

## Phase 2: Editable downloads + autosave (target `v0.3.0`)
*Goal: owner goal #3, the "download a cool editable variant" feature.*

- [ ] `schema.js`: `ProjectDoc` validator + `migrate()` chain. `SCHEMA_VERSION = 1`
- [ ] Seeded PRNG for particles/grain, with `seed` stored in the doc (#21), so reopened projects render identically
- [ ] **Export `.lumiere`**: ZIP (JSZip, pinned) with `manifest.json` + original photo bytes
- [ ] **Import `.lumiere`**: button + drag-and-drop onto the canvas. Validate, migrate, escape. Version-mismatch message
- [ ] IndexedDB autosave of the current doc + photo Blobs. "Continue your last design?" on load. `navigator.storage.persist()`
- [ ] **Variant pack**: export 9:16 + 4:5 + 1:1 PNGs as a ZIP from one design
- [ ] **Editable HTML**: download a self-contained `.html` with the embedded project that opens pre-loaded and works offline

**Done when:** export → import round-trips the `doc` exactly, and an editable HTML opened from the Downloads folder renders the same design.

---

## Phase 3: Modularise, build and harden (target `v0.4.0`)
*Goal: a maintainable codebase and production-grade delivery.*

- [ ] Migrate to Vite (vanilla) + Tailwind CLI. Split into `src/` modules per [REVIEW.md §5](REVIEW.md#5-architecture-review) (removes #4 fully)
- [ ] Actions workflow: install → test → build → deploy to Pages. Optionally keep frozen `/releases/vX.Y.Z/`
- [ ] Pure `renderFrame(ctx, doc, t, assets, rng)`. Asset pipeline: `ImageBitmap`, downscale, pre-baked grade + blur (#11, #12)
- [ ] Per-font config (style/weight/italic availability, Bengali fallback stack) (#8, #14). Wrap all text lines (#15)
- [ ] CSP meta, SRI on remaining CDN assets
- [ ] Tests: Vitest units, Playwright visual snapshots (layouts × ratios, seeded), E2E for prefs and project round-trip
- [ ] Accessibility pass: tabs ARIA + keyboard, `aria-pressed` swatches, label associations, focus-visible, `aria-live` toast

---

## Phase 4: Export quality (target `v0.5.0`)
*Goal: a reliable Instagram-ready MP4 on every major browser.*

- [ ] WebCodecs `VideoEncoder` (H.264) + MP4 muxer, rendering frame-exact offline at 30 fps (#2). Progress + cancel
- [ ] Fallback: MediaRecorder (current path). If the result is WebM, offer a clear note or an optional ffmpeg.wasm transcode
- [ ] Seamless loop option: motion eases back to start, text holds (#22)
- [ ] Poster-frame picker for PNG. Optional GIF/short MP4 for WhatsApp status

---

## Phase 5: Design & UX upgrade (target `v0.6.0`)
- [ ] SVG layout thumbnails generated from `getRects`
- [ ] Mobile: sticky shrinking preview or bottom-sheet controls, pinch-to-zoom, touch-aware hints (#23)
- [ ] Instagram safe-zone overlay (preview-only)
- [ ] Wedding-date field → auto countdown text (Bengali numerals option) + "countdown series" batch export
- [ ] Unified selected-state token. 12 px minimum UI label size. Custom colour picker + pick-from-photo
- [ ] Hit-testing that respects rotation and shapes (#17). Wheel only blocks scroll over a slot (#18)
- [ ] Respect `prefers-reduced-motion` in the preview

---

## Phase 6: Growth features (`v1.0.0` and beyond)
- [ ] Music track (upload, trim, fade) muxed into the MP4
- [ ] Story mode: multi-scene sequences with transitions
- [ ] Per-slot rotate/flip/swap, per-slot grade override, on-device face-aware auto-framing
- [ ] Bengali UI localisation. Devanagari font support
- [ ] Template packs (alpona borders, shola/topor motifs as SVG overlays)
- [ ] PWA: manifest + service worker, installable, fully offline
- [ ] "My designs" gallery from IndexedDB

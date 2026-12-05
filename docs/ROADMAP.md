# Lumière Studio — Roadmap

The order follows dependencies: each phase unblocks the next. Issue numbers (#n) refer to [REVIEW.md §3](REVIEW.md#3-issues-bugs-and-defects-severity-ranked).
Tick boxes as items ship and note the release tag beside each phase.

---

## Phase 0: Ship-safe hotfixes + GitHub Pages (target `v0.1.0`)
*Goal: a public, versioned URL with no known P0s, still a single file.*

- [x] `git init`, `main` branch, `.gitignore`, `.gitattributes`, app moved to `index.html` at the repo root
- [x] `.nojekyll`, `favicon.svg`, `<meta name="description">`, Open Graph/Twitter tags
- [x] GitHub Actions workflow `.github/workflows/pages.yml` (publishes only `index.html`, `favicon.svg`, `.nojekyll`)
- [x] `APP_VERSION = '0.1.0'` shown as a header badge. `CHANGELOG.md`
- [x] **#3** File names and preset/template strings escaped (`escapeHtml`)
- [x] **#1 / #16** Controls, playback bar and canvas locked during export (`inert` + handler guards). Cancel button, and the header button becomes "Cancel Export"
- [x] **#9** Hidden tab: the recorder pauses and the clock restarts on return. Preview `dt` is clamped to 0.25 s. **Export is deliberately not clamped**: real-time capture needs wall-clock time, or slow devices get a longer slow-motion file
- [x] **#5** `SLIDER_BINDINGS` + `syncFormFromState()` fill every input from `state` at boot
- [x] **#6** `renderFrame({ poster: true })` for PNG: the user's framing, fully visible text. Saved via `toBlob`
- [x] **#10** Error toasts (distinct icon) for undecodable images, with a HEIC hint. Non-image files rejected
- [x] **#7** `loadCanvasFonts()` awaits every face (incl. a Bengali sample) before first render, with a 3 s offline timeout
- [x] **#13** The Bengali preset auto-switch is reversible. An explicit font choice wins
- [x] **#4 (interim)** Tailwind Play CDN pinned to `3.4.17`
- [x] **#24** Placeholder names replaced with fictional ones
- [x] Headless-Chrome smoke test: 18/18 checks (XSS, fonts, poster PNG, pause/replay/scrub during export, cancel, MP4 download)

**Release:**
- [x] Repo `SubhadipGitHub/Lumiere-Studio` (public), `main` pushed
- [x] Pages Source: GitHub Actions. Live at https://subhadipgithub.github.io/Lumiere-Studio/
- [x] `og-image.png` (1200×630) + absolute `og:url`/`og:image`, `summary_large_image` (shipped in v0.2.1)
- [x] CHANGELOG dated, tag `v0.1.0` + GitHub Release. Frozen copy at `/releases/v0.1.0/`
- [ ] Manual check on iOS Safari + Android Chrome: export plays in the Instagram app (owner)

**Done when:** the Pages URL is live, `v0.1.0` is tagged, and exporting a video while clicking Pause, Replay and switching tabs still produces a correct file.

---

## Phase 1: State architecture + saved preferences (target `v0.2.0`)
*Goal: the UI is derived from state, which unlocks everything after it. Delivers owner goal #4.*

- [x] `state` split into `doc` (design, plain JSON, photos by `assetId`), `session` (playback, tab) and `prefs`
- [x] Single write path `commitDoc(mutate, { key, coalesceMs })` instead of a subscribe-store. Handlers only commit; no class-toggling
- [x] `syncUIFromState()` / `syncSessionUI()` repaint every control (with `aria-pressed` / `aria-selected`). Slot cards update in place unless their structure changes
- [x] Prefs in `localStorage['lumiere:prefs']` as `{schemaVersion, prefs}`, with a migration hook, per-field validation, a 300 ms debounce, a flush on `pagehide`, and a try/catch fallback
  - Persisted: ratio, font, text colour, sparkle tint, colour grade (these follow the doc), last tab, quote category
  - *Safe-zone toggle deferred to Phase 5, where the overlay itself is built*
- [x] Settings menu: "Reset design" (undoable) and "Reset preferences"
- [x] Undo/redo (buttons, Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y), 100 steps. Slider/canvas drags and typing bursts merge into one step. Disabled during export
- [x] Privacy note in the settings menu, with a "storage blocked" variant
- [x] Mobile header fits at 375 px (logo-only brand, icon-only Save PNG)
- [x] `tests/smoke-test.js`: 34 headless-Chrome checks incl. reload persistence, tampered/corrupt/blocked storage, undo for text/layout/framing

**Done when:** a reload restores preferences, private-mode browsing doesn't throw, and undo works for text, layout and framing. ✅ Verified by the smoke test.

---

## Phase 2: Editable downloads + autosave (target `v0.3.0`)
*Goal: owner goal #3, the "download a cool editable variant" feature.*

- [x] §4d `sanitizeDoc()` + `migrateDoc()` chain, `DOC_SCHEMA_VERSION = 1`. It rebuilds untrusted input field by field (allow-lists, slider ranges, asset-id regex)
- [x] Seeded PRNG (`mulberry32`) for particles and grain jitter, with `doc.seed` (#21). Shuffle button. A determinism check runs in the smoke test
- [x] **Export `.lumiere`**: ZIP with `manifest.json` + original photo bytes + README. *Changed: a dependency-free ZIP writer/reader (§4e; stored entries, deflate read via `DecompressionStream`) instead of JSZip*
- [x] **Import `.lumiere`**: Save menu + drop onto the canvas. Undoable. Clear messages for not-a-project, damaged, partial and newer-version files
- [x] IndexedDB autosave (drafts keyed by projectId, max 5, photo GC, thumbnail). "Welcome back" prompt. `navigator.storage.persist()`. Autosave switch in settings
- [x] **Variant pack**: 9:16 + 4:5 + 1:1 PNGs as a ZIP
- [x] **Editable HTML**: self-contained copy, project embedded as JSON. Offline styling via embedded Tailwind CSS (plus a safelist). Remembers its own edits
- [x] Bonus: drop a single photo onto a specific panel. Photos held as original Blobs + object URLs (helps #11)
- [x] Smoke test: 53 checks (round-trip byte equality, tampered/foreign/newer files, size pack dimensions, autosave/restore/start-fresh/off, editable copy online + offline)

**Done when:** export → import round-trips the `doc` exactly, and an editable HTML opened from the Downloads folder renders the same design. ✅ Verified (offline too).

---

## Phase 3: Modularise, build and harden (target `v0.4.0`)
*Goal: a maintainable codebase and production-grade delivery.*

- [x] Vite 8 + Tailwind 3 CLI, **single-file** build (`vite-plugin-singlefile`), so editable copies still clone the page. 18 ES modules under `src/`, split with an AST tool (removes #4 fully)
- [x] Actions: unit → build → smoke (headless Chrome) on every push/PR. Deploy only from `main` after tests. Frozen `/releases/vX.Y.Z/` kept (Vite-era tags built in a worktree)
- [x] Pure `drawDesign(target, design, t, {poster})` + `stage.js` for the live preview. Asset pipeline: downscale to 2400 px + pre-baked grade + cached blur backdrop (#11, #12). *Offscreen canvases instead of `ImageBitmap`: same effect, synchronous.* ~2 ms/frame with five 12 MP photos
- [x] Per-font config (no faux italic/bold, #8), Bengali fallback in every stack (#14), all text lines wrap (#15), no text-state leak (#20). Colour-matrix fallback where `ctx.filter` is unsupported
- [x] CSP meta with build-time script hashes, `default-src 'none'`, `connect-src 'none'`. *SRI: nothing left to apply it to. The Tailwind CDN is gone, and Google Fonts CSS is user-agent-specific, so it can't carry SRI*
- [x] Tests: Vitest (209: layout geometry for every layout × ratio × border, schema/prefs, ZIP incl. deflate, colour matrices, fonts, utils). Smoke 61 incl. structural render checks for every layout × ratio. *Changed: kept the dependency-free CDP smoke test instead of Playwright, and replaced pixel-golden snapshots (which differ between Windows and Linux CI) with structural pixel checks*
- [x] Accessibility: WAI-ARIA tabs + keyboard, menu keyboard/focus management, accessible names for every control, group labels, `aria-valuetext`, live canvas description, focus-visible, keyboard-reachable uploads

**Done when:** CI runs tests before every deploy, rendering is fast with large photos, and the keyboard and screen-reader basics work. ✅

---

## Phase 4: Export quality (target `v0.5.0`)
*Goal: a reliable Instagram-ready MP4 on every major browser.*

- [x] WebCodecs `VideoEncoder` (H.264 High→Main→Baseline) + MP4 muxer, frame-exact offline at 30 fps (#2). Progress + cancel, immediate feedback. *Muxer: our own `src/video/mp4.js` (~11 KB) instead of mediabunny (210 KB, which would bloat every editable copy); mediabunny is a test-only devDependency that independently verifies the output*
- [x] Fallback: MediaRecorder (previous path) where WebCodecs H.264 is missing, with the WebM note. *ffmpeg.wasm transcode dropped: ~25 MB, and it needs `wasm-unsafe-eval` + workers, which the CSP forbids. WebCodecs covers current Chrome, Edge, Safari and Firefox*
- [x] Seamless loop option (#22): `motion.loop` (schema v2 + migration). Ken Burns eases back, oscillations get whole cycles per reel, the quote holds. Verified frame T == frame 0
- [x] "PNG of this moment" (frame at the playhead) next to the clean poster PNG. 720p "Smaller MP4" for WhatsApp. *GIF dropped: large and banded for photos, and WhatsApp/Instagram take MP4*
- [ ] Manual check on iOS Safari + Android Chrome: exported MP4 plays and uploads in Instagram/WhatsApp (owner)

**Done when:** every current browser exports a frame-exact MP4. ✅ Verified in Chrome (smoke: mediabunny parses AVC, 150 frames, keyframes 0/60/120, exactly 5 s; decoded frames within 1 level of the renderer). Phone upload check pending.

---

## Phase 5: Design & UX upgrade (target `v0.6.0`)
- [x] SVG layout thumbnails generated from `getRects` (`render/thumbnail.js`), redrawn on aspect change
- [x] Mobile: sticky shrinking preview, pinch-to-zoom (Pointer Events), touch-aware hints (#23). *Sticky preview chosen over a bottom sheet: no new interaction model, and every control stays reachable*
- [x] Instagram safe-zone overlay (preview-only, 9:16), with a warning chip when the quote is covered. *No auto-snap of the text: the chip points to Vertical Pos, and the default quote moved to posY 0.2*
- [x] Wedding-date field → `{days}` token in any quote line (Bengali numerals option) + "countdown series" batch export (JPEG zip, ≤30 days). Schema v3
- [x] Unified selected-state token (`option` / `swatch` in `SELECT_STYLES`; tabs and filter pills keep their own). 12 px for buttons and labels, 11 px floor for hints (smoke-audited). Custom colour picker + pick-from-preview. *Pick samples the live preview (5×5 average) instead of the EyeDropper API, which Safari and Firefox lack*
- [x] Hit-testing that respects rotation and shapes (#17, `render/geometry.js`). Wheel only blocks scroll over a slot (#18)
- [x] Respect `prefers-reduced-motion` in the preview (starts paused, transitions off)

**Done when:** the studio works one-handed on a phone and the countdown reel is one click. ✅ Verified in the smoke test at 1366 px and 375 px (85 checks).

---

## Phase 6: Growth features (`v1.0.0` and beyond)
- [x] Template gallery: 50 ready-made designs (17 Wedding, 17 Countdown, 16 Save the Date, 5 in Bengali), as a Templates tab
  with search, category filters and real-render thumbnails. A preview dialog animates the template with the couple's own photos
  (prev/next, arrow keys, 9:16 / 4:5 / 1:1). Applying is one undo step that keeps uploaded photos, the wedding date and
  (optionally) the couple's names. 15 illustrated sample scenes are painted on the device (`sample-<scene>`, never stored), so
  templates look finished before any upload. *Shipped in `v0.7.0`*
- [x] Full-screen preview: the live preview mirrored (one `drawImage` per frame) into a modal at the largest size that fits
  the design's ratio, edge to edge on phones. Browser full screen where allowed (iPhone: the modal alone). Own auto-hiding
  play / replay / timeline, safe-zone toggle (shared preference), keys F, Space/K, R, S, Esc. *Shipped in `v0.7.1`*
- [x] Layer effects + "Studio Cuts" template pack as optional, removable content (`src/packs/`): 12 effects (cut-outs:
  heart, jharokha arch, moon gate, postage stamp, torn paper · fades: edge fade, dip to colour · reveals: iris, curtains ·
  overlays: letterbox, double exposure, colour wash), 16 templates, one config file to switch anything off. Schema v4.
  *Shipped in `v0.8.0`*. Popularity can't be measured in-app (no analytics by design): decide by asking the audience.
- [ ] Music track (upload, trim, fade) muxed into the MP4
- [ ] Story mode: multi-scene sequences with transitions
- [ ] Per-slot rotate/flip/swap, per-slot grade override, on-device face-aware auto-framing
- [ ] Quote text: alignment, per-line size ratio, auto-fit to width (review §4 "Text")
- [ ] Bengali UI localisation. Devanagari font support
- [x] "Floral Invites" pack: invitation-card reels (floral-invite effect, Invitation Card layout, 6 templates).
  *Shipped in `v0.8.1`*
- [ ] Template packs (alpona borders, shola/topor motifs as SVG overlays)
- [ ] PWA: manifest + service worker, installable, fully offline
- [ ] "My designs" gallery from IndexedDB

# Lumière Studio — Pre-Wedding Collage & Reel Studio

A client-side web app that turns up to 5 couple photos into a 9:16 / 4:5 / 1:1 collage with
animated sparkles, colour grading, Ken Burns motion and a 4-line quote. It exports a PNG or a
5–15 s video. Everything runs in the browser: no backend, and photos never leave the device.

## Product intent (owner's goals)
1. **Host on GitHub Pages**, a static site deployed from this repo by `.github/workflows/pages.yml`.
2. **Version control on GitHub**, with SemVer tags `vX.Y.Z`, `CHANGELOG.md` and the visible `APP_VERSION`.
3. **Download an editable variant**, a `.lumiere` project file (and later a self-contained HTML) that can be reopened and edited.
4. **Save the user's preferences in the browser** (localStorage for prefs, IndexedDB for photos/autosave).

The full review is in [docs/REVIEW.md](docs/REVIEW.md) and the phased plan is in [docs/ROADMAP.md](docs/ROADMAP.md).
Read them before starting feature work. Tick the roadmap checkboxes when an item ships.

## Repo layout
```
index.html                  # the whole app: HTML + pinned Tailwind Play CDN + one inline <script>
favicon.svg  .nojekyll       # published with index.html
.github/workflows/pages.yml  # deploys ONLY index.html, favicon.svg, .nojekyll (docs stay out of the site)
CHANGELOG.md                 # Keep a Changelog; one entry per release tag
docs/REVIEW.md  docs/ROADMAP.md
```
When you add a public asset, also add it to the `cp` line in `pages.yml`.

## Architecture map of `index.html` (line numbers approximate)
| Area | Where |
|---|---|
| Head: meta/OG, pinned Tailwind `3.4.17`, theme tokens (cream, sand, champagne, charcoal…) | L1–50 |
| Control panel `#controlPanel`: 5 tabs (Photos, Layouts, Quotes, Sparkles & FX, Motion) | ~L152–552 |
| Canvas stage, recording overlay (Cancel button), `#playbackBar` | ~L555–610 |
| `APP_VERSION`, `escapeHtml` | ~L620 |
| `LAYOUT_TEMPLATES` (10 layouts, `getRects(w,h,pad)`) | ~L635 |
| `QUOTE_PRESETS`, `SPARKLE_TINTS`, `FILTER_PRESETS` | ~L792–865 |
| `state`: the single mutable global (document + playback mixed) | ~L866 |
| Renderer: `getMotionTransform`, `drawPhotoInRect`, `drawAtmosphereEffects`, `drawEmotionalTypography`, `renderFrame(opts)` | ~L1071–1630 |
| rAF loop `animationLoop` drives `state.playback.elapsed` | ~L1635 |
| Imperative UI builders (slots, layouts, presets, filters) | ~L1681–1900 |
| Canvas drag-to-pan / wheel-to-zoom | ~L1906–1985 |
| Export: `exportSnapshotPNG`, `setExportLock`, `start/stop/cancelVideoRecording`, `visibilitychange` | ~L1987–2160 |
| `SLIDER_BINDINGS` + `syncFormFromState()` + `bindAllEvents()` | ~L2197–2440 |
| Bootstrap: `loadCanvasFonts()` then `window.onload` | ~L2441 |

Key mechanics:
- Canvas is always 1080 px wide (1920/1350/1080 tall) and CSS-scaled for preview.
- Photo framing is per slot: `scale` 0.8–2.5, `panX/panY` −0.5…0.5 as fractions of the panel size.
- `renderFrame({ poster: true })` gives the PNG still: no Ken Burns offset and fully visible text.
- Video export is **real-time** (MediaRecorder on `canvas.captureStream(30)`). While recording:
  - `setExportLock(true)` makes the panel and playback bar `inert`, and the handlers also guard on `state.playback.isRecording`.
  - Wall-clock `dt` drives the timeline. **Do not clamp `dt` while recording**: it turns slow frames into a longer, slow-motion file.
  - A hidden tab pauses the recorder, and returning resets `lastTimestamp`.
- Range sliders are declared once in `SLIDER_BINDINGS` (`get`/`set`/`fmt`). Add new sliders there, not as ad-hoc listeners.
- Button-group selection styles (swatches, layout cards, tabs) are still toggled imperatively. They are **not** derived from
  `state` yet. Phase 1 adds `syncUIFromState()` for prefs/project loading.

## Conventions & guardrails
- **Never put user-supplied strings (file names, quote text, imported project fields) into `innerHTML` unescaped.**
  Use `textContent` or `escapeHtml()`.
- User-facing failures call `showToast(msg, 'error')`. Never show a success check for an error.
- Keep photos local. Do not add analytics, remote uploads or third-party image hosts without the owner's explicit decision.
- Remote images must be CORS-clean, or `toBlob`/`captureStream` will throw on a tainted canvas.
- Any persisted shape (prefs, autosave, project file) carries a `schemaVersion` and goes through a `migrate()` step.
- Pin exact versions for every CDN dependency (Tailwind is pinned at 3.4.17 until the Phase 3 build step).
- Release: bump `APP_VERSION`, move the CHANGELOG entry from "Unreleased" to a date, commit, then tag `vX.Y.Z`.
- Placeholder/preset names must be fictional (the site is public).
- Test any rendering change at all 3 aspect ratios and with the Bengali font/presets.

## Running & verifying locally
Serve the folder (`npx serve .` or `python -m http.server`) and open `http://localhost:…/`.
There is no committed test tooling yet (Phase 3). A headless-Chrome CDP smoke test was used for Phase 0.
Until Playwright lands, verify export changes by exporting a 5 s video while clicking Pause/Replay, and by switching tabs mid-export.

# Lumière Studio — Pre-Wedding Collage & Reel Studio

A client-side web app that turns up to 5 couple photos into a 9:16 / 4:5 / 1:1 collage with
animated sparkles, colour grading, Ken Burns motion and a 4-line quote. It exports a PNG or a
5–15 s video. Everything runs in the browser: no backend, and photos never leave the device.

## Product intent (owner's goals)
1. **Host on GitHub Pages**, a static site deployed from this repo.
2. **Version control on GitHub**, with tagged releases and a visible app version.
3. **Download an editable variant**, a project file (and later a self-contained HTML) that can be reopened and edited.
4. **Save the user's preferences in the browser** (localStorage for prefs, IndexedDB for photos/autosave).

The full review is in [docs/REVIEW.md](docs/REVIEW.md) and the phased plan is in [docs/ROADMAP.md](docs/ROADMAP.md).
Read them before starting feature work. Update the roadmap checkboxes when an item ships.

## Current layout
```
source_code/Lumiere Pre-Wedding Reel Studio.html   # the whole app: HTML + Tailwind CDN + one inline <script>
```
The repo is not yet under git. The file name contains spaces; Pages needs `index.html` (see ROADMAP Phase 0).

## Architecture map (single file, line numbers approximate)
| Area | Where |
|---|---|
| Tailwind Play CDN + theme tokens (cream, sand, champagne, charcoal…) | L7–38 |
| Control panel: 5 tabs (Photos, Layouts, Quotes, Sparkles & FX, Motion) | L140–540 |
| Canvas stage + playback/timeline bar | L543–591 |
| `LAYOUT_TEMPLATES` (10 layouts, `getRects(w,h,pad)`) | L607–760 |
| `QUOTE_PRESETS`, `SPARKLE_TINTS`, `FILTER_PRESETS` | L764–834 |
| `state`: the single mutable global (document + playback mixed) | L838–886 |
| Renderer: `renderFrame`, `drawPhotoInRect`, `drawAtmosphereEffects`, `drawEmotionalTypography` | L1043–1599 |
| rAF loop (`animationLoop`) drives `state.playback.elapsed` | L1603–1625 |
| Imperative UI builders + `bindAllEvents` | L1645–2295 |
| Canvas drag-to-pan / wheel-to-zoom | L1843–1920 |
| Export: PNG via `toDataURL`, video via `canvas.captureStream` + `MediaRecorder` | L1927–2020 |
| Bootstrap `window.onload` | L2298–2314 |

Key mechanics:
- Canvas is always 1080 px wide (1920/1350/1080 tall) and CSS-scaled for preview.
- Photo framing is per slot: `scale` 0.8–2.5, `panX/panY` −0.5…0.5 as fractions of the panel size.
- Video export is **real-time**: the rAF loop renders while MediaRecorder captures at 30 fps.
- UI selection state is toggled with class lists inside event handlers. **The UI is not derived from `state`**,
  so loading saved state needs a `syncUIFromState()` (see ROADMAP Phase 1).

## Conventions & guardrails
- **Never put user-supplied strings (file names, quote text, imported project fields) into `innerHTML`.**
  Use `textContent` or an `escapeHtml()` helper. Today `p.name` from `file.name` is injected unescaped at ~L1662.
- Keep photos local. Do not add analytics, remote uploads or third-party image hosts without the owner's explicit decision.
- Remote images must be CORS-clean, or `toDataURL`/`captureStream` will throw on a tainted canvas.
- Any persisted shape (prefs, autosave, project file) carries a `schemaVersion` and goes through a `migrate()` step.
- Pin exact versions for every CDN dependency. Prefer a build step over the Tailwind Play CDN for production.
- Bump `APP_VERSION` and `CHANGELOG.md` with every release tag (once those exist, Phase 0).
- Wrap `localStorage`/IndexedDB access in try/catch. Private mode and full quotas must degrade gracefully.
- Test any rendering change at all 3 aspect ratios and with the Bengali font/presets.

## Running locally
Open the HTML file directly, or serve the folder (`npx serve .` / `python -m http.server`).
There is no build or test tooling yet.

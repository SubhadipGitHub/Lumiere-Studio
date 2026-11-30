# Lumière Studio — Pre-Wedding Collage & Reel Studio

A client-side web app that turns up to 5 couple photos into a 9:16 / 4:5 / 1:1 collage with
animated sparkles, colour grading, Ken Burns motion and a 4-line quote. It exports a PNG or a
5–15 s video. Everything runs in the browser: no backend, and photos never leave the device.

## Product intent (owner's goals)
1. **Host on GitHub Pages**, a static site deployed from this repo by `.github/workflows/pages.yml`.
2. **Version control on GitHub**, with SemVer tags `vX.Y.Z`, `CHANGELOG.md` and the visible `APP_VERSION`.
3. **Download an editable variant**, a `.lumiere` project file (and later a self-contained HTML) that can be reopened and edited.
4. **Save the user's preferences in the browser.** Done in v0.2.0 (localStorage). IndexedDB autosave of photos and the design is Phase 2.
5. **About dialog with credits.** Done in v0.2.1 (see guardrails).

The full review is in [docs/REVIEW.md](docs/REVIEW.md) and the phased plan is in [docs/ROADMAP.md](docs/ROADMAP.md).
Read them before starting feature work. Tick the roadmap checkboxes when an item ships.
Live: https://subhadipgithub.github.io/Lumiere-Studio/ · Repo: https://github.com/SubhadipGitHub/Lumiere-Studio (public, `origin`).

## Versions & releases (one minor version per roadmap stage)
| Version | Stage |
|---|---|
| 0.1.x | Phase 0 |
| 0.2.x | Phase 1 (0.2.1 = About dialog + versions page) |
| 0.3.x | Phase 2 |
| 0.4.x | Phase 3 |
| … | … |

Release steps:
1. Bump `APP_VERSION`, add a dated CHANGELOG section plus its compare link, and commit.
2. `git tag -a vX.Y.Z -m "<stage>: <summary>"`. The tag subject is shown on the versions page.
3. `git push --follow-tags origin main`. Pages deploys only from `main` (the environment rejects tag refs), and
   `scripts/build-site.sh` publishes `/` (main) plus a frozen copy of every tag at `/releases/vX.Y.Z/` and an index at `/releases/`.
4. `gh release create vX.Y.Z --notes-file <that CHANGELOG section>`.

## Repo layout
```
index.html                  # the whole app: HTML + pinned Tailwind Play CDN + one inline <script>
favicon.svg  og-image.png  .nojekyll   # public assets
scripts/build-site.sh        # assembles _site/: current + /releases/ snapshots (run locally to preview)
.github/workflows/pages.yml  # runs build-site.sh and deploys on push to main
tests/smoke-test.js          # headless-Chrome CDP smoke test, no deps (Node 22+, Chrome)
CHANGELOG.md                 # Keep a Changelog; one section + compare link per release
docs/REVIEW.md  docs/ROADMAP.md
```
When you add a public asset, add it to `PUBLIC_FILES` in `scripts/build-site.sh`. Nothing else in the repo is published.

## State model (read this before touching the script)
- **`doc`**: the design. Plain JSON: layout, frame, `photos[{assetId, name, scale, panX, panY}]`, quote, effects, motion.
  Decoded images live in `photoAssets` (Map `assetId → HTMLImageElement`), resolved with `getPhotoImage(photo)`.
  Samples use the ids `sample-0..4`. Assets unreferenced by the doc or the undo history are pruned.
- **`session`**: transient state, never saved or undone: `activeTab`, `quoteCategory`, `playback{isPlaying, elapsed, lastTimestamp, isRecording}`.
- **`prefs`**: remembered choices in `localStorage['lumiere:prefs']` = `{schemaVersion, prefs}`.
  `DOC_TRACKED_PREFS` lists the prefs that follow a doc field (ratio, font, text colour, tint, filter).
  `lastTab` and `quoteCategory` are set directly. Loaded via `migratePrefs` → `sanitizePrefs` (per-field allow-list).
  Writes are debounced (`setPref`) and flushed on `pagehide`. Storage failures flip `prefsStorageOk` and never throw.

**The one rule:** change the design only with `commitDoc(d => { … }, { key, coalesceMs })`. It snapshots for undo,
merges same-`key` commits (typing: 1 s window; drags/sliders pass `coalesceMs: Infinity` and call `endCoalescing()` on
release), updates tracked prefs, prunes assets, and calls `syncUIFromState()`. Handlers never toggle classes or write
control values. Selection styling comes from `SELECT_STYLES` via `applySelection()`.
New sliders go in `SLIDER_BINDINGS` (`get(d)` / `set(d, v)` / `fmt`). New text fields go in `TEXT_FIELDS`.

## Architecture map of `index.html` (line numbers approximate)
| Area | Where |
|---|---|
| Head: meta/OG, pinned Tailwind `3.4.17`, theme tokens | L1–50 |
| Header: logo = About button, undo/redo, settings menu `#settingsMenu`, Save PNG, Export · `#aboutDialog` (`<dialog>`) | ~L150–310 |
| Control panel `#controlPanel` (5 tabs) · canvas stage · `#playbackBar` | ~L179–630 |
| §1–3 `LAYOUT_TEMPLATES`, `QUOTE_PRESETS`, `SPARKLE_TINTS`, `FILTER_PRESETS` | ~L660–890 |
| §4 `createDefaultDoc`, `session` · §4a assets · §4b prefs · §4c `commitDoc`/`undo`/`redo`/`onDocChanged` | ~L891–1175 |
| §5–7 sample portraits, shapes, renderer (`renderFrame(opts)`; `{poster:true}` = PNG still) | ~L1178–1878 |
| §8 rAF loop | ~L1879 |
| §9 UI from state (`SELECT_STYLES`, `SLIDER_BINDINGS`, `syncUIFromState`), §9a slot cards, §9b photo loading, §9c pickers/presets | ~L1925–2258 |
| §10 canvas drag/wheel (commit with coalescing) | ~L2260 |
| §11 export: PNG, `setExportLock`, video record/cancel, `visibilitychange` | ~L2335–2510 |
| §12 toast, history buttons, settings, `bindAllEvents` · §13 `loadCanvasFonts`, bootstrap | ~L2511–end |

Export mechanics:
- Video export is **real-time** (MediaRecorder on `canvas.captureStream(30)`). While recording:
  - `setExportLock(true)` makes the panel and playback bar `inert` and disables settings/undo/redo.
  - `commitDoc`, undo and redo all refuse to run.
- **Do not clamp `dt` while recording.** Wall-clock time must drive the timeline, or slow devices get a longer, slow-motion file.
- A hidden tab pauses the recorder, and returning resets `lastTimestamp`.

## Conventions & guardrails
- **Never put user-supplied strings (file names, quote text, imported project fields) into `innerHTML` unescaped.**
  Use `textContent` or `escapeHtml()`.
- Everything read from storage or an imported file is untrusted: migrate, then validate against allow-lists (see `sanitizePrefs`).
- Any persisted shape carries a `schemaVersion`. Add a migration step when it changes, and never reuse a version number.
- User-facing failures call `showToast(msg, 'error')`. Never show a success check for an error.
- Keep photos local. Do not add analytics, remote uploads or third-party image hosts without the owner's explicit decision.
- Remote images must be CORS-clean, or `toBlob`/`captureStream` will throw on a tainted canvas.
- Pin exact versions for every CDN dependency (Tailwind is pinned at 3.4.17 until the Phase 3 build step).
- Release: bump `APP_VERSION`, date the CHANGELOG entry, commit, then tag `vX.Y.Z`.
- Placeholder/preset names must be fictional (the site is public). The only real names are the owner-requested
  About credits: *Conceptualized by Sneha Khasnabis*, *Supported by Subhadip Dutta*, *Built with LOVE*. Keep them as written.
- Test rendering changes at all 3 aspect ratios and with the Bengali font/presets. Check the header at 375 px wide.

## Running & verifying locally
- Serve: `npx serve .` or `python -m http.server`, then open `http://localhost:…/`.
- **Test: `node tests/smoke-test.js`** (set `CHROME_PATH` if Chrome isn't at the default path). It must report all checks passing
  before any commit that touches `index.html`. Add checks to it for new behaviour (Phase 3 migrates it to Playwright).
- Only top-level `let`/`const`/functions are reachable from the test's `Runtime.evaluate` (`doc`, `session`, `prefs`, `undoHistory`, `commitDoc`…).
  Keep those names stable or update the test.

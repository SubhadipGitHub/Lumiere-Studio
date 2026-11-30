# Lumière Studio — Pre-Wedding Collage & Reel Studio

A client-side web app that turns up to 5 couple photos into a 9:16 / 4:5 / 1:1 collage with
animated sparkles, colour grading, Ken Burns motion and a 4-line quote. It exports a PNG or a
5–15 s video. Everything runs in the browser: no backend, and photos never leave the device.

## Product intent (owner's goals)
1. **Host on GitHub Pages**, a static site deployed from this repo by `.github/workflows/pages.yml`.
2. **Version control on GitHub**, with SemVer tags `vX.Y.Z`, `CHANGELOG.md` and the visible `APP_VERSION`.
3. **Download an editable variant.** Done in v0.3.0: a `.lumiere` project file, a self-contained editable `.html` copy, and an all-sizes PNG pack.
4. **Save the user's work in the browser.** Prefs in localStorage (v0.2.0). Design + photos autosaved in IndexedDB (v0.3.0).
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
- **`doc`**: the design. Plain JSON: layout, frame, `photos[{assetId, name, scale, panX, panY}]`, quote, effects, motion, `seed`.
  `photoAssets` maps `assetId → { img, blob, url }`. `blob` is the **original uploaded file** (exported byte for byte) and `url` is its
  object URL (revoked on prune). Resolve images with `getPhotoImage(photo)`. Uploaded ids are `photo-<uuid>`, samples are `sample-0..4`
  (`{img}` only). Assets referenced by neither the doc nor the undo history are pruned.
  `doc.seed` drives sparkles (`initParticles(seed)`) and grain jitter via `mulberry32`. **No `Math.random()` in rendering**: same doc + same time = same frame.
- **`session`**: transient state, never saved or undone: `activeTab`, `quoteCategory`, `projectId` (lineage id linking autosaves to
  their project or editable copy), `ready` (boot finished), and `playback{isPlaying, elapsed, lastTimestamp, isRecording}`.
- **`prefs`**: remembered choices in `localStorage['lumiere:prefs']` = `{schemaVersion, prefs}`.
  `DOC_TRACKED_PREFS` lists the prefs that follow a doc field (ratio, font, text colour, tint, filter).
  `lastTab` and `quoteCategory` are set directly. Loaded via `migratePrefs` → `sanitizePrefs` (per-field allow-list).
  Writes are debounced (`setPref`) and flushed on `pagehide`. Storage failures flip `prefsStorageOk` and never throw.
  `prefs.autosave` (default on) controls IndexedDB autosave; switching it off deletes all drafts.

## Persistence formats (bump `DOC_SCHEMA_VERSION` + add a `DOC_MIGRATIONS` step when `doc` changes shape)
- **Project manifest** `{format:'lumiere-project', schemaVersion, appVersion, createdAt, projectId, title, doc, assets:[{id,type,path|dataUrl}]}`.
- **`.lumiere`**: a ZIP (own writer/reader, §4e) with `manifest.json`, `photos/<id>.<ext>` (original bytes) and `README.txt`.
- **Editable copy**: `PRISTINE_HTML` (captured as the **first statement** of the script) + `<script type=application/json id=lumiere-embedded-project>`
  (photos as data URLs, `<` escaped) + `<style data-offline-tailwind>` (Tailwind's generated CSS, so it styles itself offline).
  `ensureTailwindSafelist()` makes the CDN generate JS-only classes. Add any class you toggle from JS to `DYNAMIC_CLASSES`.
- **Autosave**: IndexedDB `lumiere-studio`. `drafts` is keyed by projectId (max 5) and `assets` by asset id (ArrayBuffers, garbage-collected).
  Autosave starts only after `restoreOnBoot()` (the "Welcome back" prompt) is answered.
- Every load path goes through `parseProject()` → `migrateDoc()` → `sanitizeDoc()` (allow-lists, slider ranges, id/path regexes).

**The one rule:** change the design only with `commitDoc(d => { … }, { key, coalesceMs })`. It snapshots for undo,
merges same-`key` commits (typing: 1 s window; drags/sliders pass `coalesceMs: Infinity` and call `endCoalescing()` on
release), updates tracked prefs, prunes assets, and calls `syncUIFromState()`. Handlers never toggle classes or write
control values. Selection styling comes from `SELECT_STYLES` via `applySelection()`.
New sliders go in `SLIDER_BINDINGS` (`get(d)` / `set(d, v)` / `fmt`). New text fields go in `TEXT_FIELDS`.

## Architecture map of `index.html` (line numbers approximate)
| Area | Where |
|---|---|
| Head: meta/OG, pinned Tailwind `3.4.17`, theme tokens | L1–50 |
| Header: logo = About button, undo/redo, `#settingsMenu` (incl. autosave switch), `#saveMenu`, Export | ~L150–260 |
| `#aboutDialog`, `#restoreDialog` (`<dialog>`s), toast | ~L265–360 |
| Control panel `#controlPanel` (5 tabs) · canvas stage + `#dropOverlay` · `#playbackBar` | ~L367–830 |
| `PRISTINE_HTML`, `APP_VERSION`, `randomId`/`randomSeed`/`mulberry32`, `escapeHtml` · §1–3 data tables | ~L850–1118 |
| §4 `createDefaultDoc`, `session` · §4a assets · §4b prefs · §4c `commitDoc`/`undo`/`redo`/`onDocChanged`/`loadDocWithoutHistory` | ~L1119–1419 |
| §4d `sanitizeDoc`/`migrateDoc` · §4e ZIP · §4f project files, editable copy, import · §4g autosave + `restoreOnBoot` | ~L1420–2150 |
| §5–7 sample portraits, shapes, renderer (`renderFrame(opts)`; `{poster:true}` = PNG still) | ~L2152–2857 |
| §8 rAF loop | ~L2858 |
| §9 UI from state (`SELECT_STYLES`, `SLIDER_BINDINGS`, `syncUIFromState`), §9a slot cards, §9b photo loading, §9c pickers/presets | ~L2904–3237 |
| §10 canvas drag/wheel (commit with coalescing) | ~L3238 |
| §11 export: PNG, all-sizes pack, project file, editable copy, `setExportLock`, video record/cancel | ~L3313–3553 |
| §12 toast, menus, settings/autosave, safelist, drop handling, `bindAllEvents` · §13 fonts + bootstrap | ~L3554–end |

Export mechanics:
- Video export is **real-time** (MediaRecorder on `canvas.captureStream(30)`). While recording:
  - `setExportLock(true)` makes the panel and playback bar `inert` and disables settings/undo/redo.
  - `commitDoc`, undo and redo all refuse to run.
- `exportVariantPack()` is the one sanctioned direct `doc` write outside `commitDoc`: it switches `doc.aspectRatio` and restores it
  synchronously before any paint. `toBlob` snapshots at call time.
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
- Only top-level `let`/`const`/functions are reachable from the test's `Runtime.evaluate` (`doc`, `session`, `prefs`, `undoHistory`, `commitDoc`,
  `buildProjectZip`, `importProjectFile`, `loadDraft`, `clearAllDrafts`, `readZip`, `createZip`…). Keep those names stable or update the test.
- Pixel-comparison tests must warm up first: Chrome moves a canvas from GPU to CPU rasterisation after a few `getImageData` reads,
  which changes anti-aliasing slightly.

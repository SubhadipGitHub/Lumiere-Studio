# Lumière Studio — Pre-Wedding Collage & Reel Studio

A client-side web app that turns up to 5 couple photos into a 9:16 / 4:5 / 1:1 collage with animated
sparkles, colour grading, Ken Burns motion and a 4-line quote. It exports PNG, a size pack, video, a
`.lumiere` project file or a self-contained editable `.html` copy. Everything runs in the browser: no
backend, and photos never leave the device.

Live: https://subhadipgithub.github.io/Lumiere-Studio/ · Repo: https://github.com/SubhadipGitHub/Lumiere-Studio (public, `origin`).
Review and plan: [docs/REVIEW.md](docs/REVIEW.md), [docs/ROADMAP.md](docs/ROADMAP.md). Read them before feature work, and tick
roadmap boxes as items ship. Phases 0–5 are done (v0.6.0). Phase 6 (growth features) is under way: the template gallery
shipped in v0.7.0, full screen in v0.7.1, layer effects + packs in v0.8.0, Floral Invites in v0.8.1.

## Owner's goals (all delivered; keep them working)
GitHub Pages hosting · a version per roadmap stage · editable downloads (project file + editable HTML copy) ·
preferences and work saved in the browser · About dialog credits.

## Commands
```
npm ci              # install (exact pinned devDependencies)
npm run dev         # Vite dev server (CSP meta stripped in dev)
npm test            # Vitest unit tests (tests/unit, Node, pure modules only)
npm run build       # dist/index.html: ONE self-contained file (JS + CSS inline), CSP hashes filled in
npm run test:smoke  # headless-Chrome CDP test of dist/ (needs a build first; CHROME_PATH to override)
npm run check       # all three, in order: run this before every commit
```
CI (`.github/workflows/pages.yml`) runs unit → build → smoke on every push/PR, and deploys from `main` only after they pass.

## Repo layout
```
index.html               # page markup (Vite entry); CSP meta with a hash placeholder; module entry ./src/main.js
src/
  pristine.js            # MUST be main.js's first import: snapshots the untouched built page (editable copies)
  main.js                # bootstrap (fonts, samples, bindings, restore prompt); ?debug -> debug.js
  debug.js               # ?debug: every module export becomes a window getter (smoke test + devtools)
  styles.css             # Tailwind directives, :focus-visible, app CSS (dialogs, sliders, sparkles)
  core/  config.js (APP_VERSION from package.json, URLs) · util.js (ids, mulberry32, escapeHtml, slugify, relativeTime)
  data/  catalog.js (LAYOUT_TEMPLATES, QUOTE_PRESETS, SPARKLE_TINTS, FILTER_PRESETS, OPTIONS allow-lists) ·
         templates.js (TEMPLATES: 50 gallery designs as overrides of TEMPLATE_BASE) · scenes.js (SCENES: sample-scene ids/names)
  model/ defaults.js (default doc, prefs schema/validation) · schema.js (sanitizeDoc/migrateDoc) ·
         sliders.js (SLIDER_BINDINGS with min/max, TEXT_FIELDS) · countdown.js ({days} token, daysUntil, Bengali numerals) ·
         templates.js (templateDoc, filterTemplates, hasPersonalNames, templateSeed) ·
         store.js (doc/session/prefs, assets, commitDoc, undo)
  io/    zip.js · errors.js (ProjectError) · project.js (.lumiere, editable copy, import) · autosave.js (IndexedDB, restore)
  render/ renderer.js (drawDesign: pure core) · stage.js (live canvas, loop, renderToCanvas) ·
          assets.js (downscaled + graded photo cache, blur backdrop) · grade.js (colour matrices) · fonts.js (font config) ·
          geometry.js (panel shapes, rotation-aware hit-testing) · sizes.js (canvasSizeFor) · thumbnail.js (layout SVGs) ·
          color.js (hex parsing, luminance) · scenes.js (paints the 15 illustrated sample scenes, ensureSceneAsset, loadScenes)
  video/ mp4.js (pure H.264 MP4 muxer + box reader) · encoder.js (offline WebCodecs encode, presets)
  ui/    controls.js (UI-from-state, slot cards, photo loading, pickers) · interaction.js (Pointer Events drag/pinch, wheel) ·
         export.js (PNG, frame PNG, size pack, countdown series, project, editable copy, exportVideo + recorder fallback) ·
         app.js (toast, menus, settings, dialogs, colour pick, safe zones, sticky mobile stage, bindAllEvents) ·
         templates.js (Templates tab: grid, progressive thumbnails, preview dialog, applyTemplate) ·
         fullscreen.js (full-screen preview: mirrors the live canvas each frame, own playback controls, F key)
  packs/ OPTIONAL, removable content (see src/packs/README.md): config.js (on/off switches: layer effects, template
         packs, hiddenTemplates) · index.js (registry: LAYER_EFFECTS, LAYER_EFFECT_IDS, TEMPLATE_PACKS) ·
         layer-effects/<id>.js (one effect per file: cut-outs, fades, reveals, overlays; helpers.js = shared env maths) ·
         templates/studio-cuts.js (16-template pack = the "Studio Cuts" gallery category) ·
         templates/floral-invites.js (6 invitation-card templates: floral-invite effect + invite-card layout)
public/  favicon.svg og-image.png          # copied into dist/
scripts/build-site.sh    # _site/ = dist/ + /releases/<tag>/ for every v* tag (Vite-era tags built in a git worktree)
tests/unit/*.test.js     # Vitest
tests/smoke-test.cjs     # end-to-end in real Chrome (CommonJS: package.json is "type": "module")
```
Pure modules (`core/`, `data/`, `packs/`, `model/defaults|schema|sliders|countdown|templates`, `io/zip|errors`,
`render/grade|fonts|geometry|sizes|thumbnail|color`, `video/mp4`) must never touch the
DOM or storage: they are unit-tested in Node. Put DOM work in `ui/`, `render/stage|assets|renderer`, or `io/project|autosave`.

## State model (read before touching the code)
- **`doc`** (store.js): the design. Plain JSON: layout, frame, `photos[{assetId, name, scale, panX, panY}]`, quote, effects,
  motion, `seed`. `photoAssets` maps `assetId → { img, blob, url }`, where `blob` is the **original file** (exported byte for byte).
  Uploaded ids are `photo-<uuid>`; samples are `sample-0..4` (placeholders) and `sample-<scene>` (a template's illustrated
  scene, painted on first use by `ensureSceneAsset`). Anything `sample-*` is generated on the device and never saved into project
  files, editable copies or autosave. Schema v4 added `effects.layerEffect` (an enabled pack effect id or `'none'`) and
  `effects.layerStrength` (0..1). Schema v2 added `motion.loop`; v3 added `quote.weddingDate`
  (`YYYY-MM-DD` or ''), `quote.numerals` (`latin`|`bengali`) and custom `#rrggbb` frame/text colours.
- **`session`**: never saved or undone: `activeTab`, `quoteCategory`, `projectId`, `fontBeforeBengaliPreset`, `pickingColor`,
  `offlineExport`, `templateCategory`, `templateQuery`, `templatePreviewOpen` (the live preview pauses while the template dialog
  animates), `lastTemplateId`, `fullscreenPreview` (the animation loop copies each live frame into the full-screen view),
  `ready`, `playback{…}`.
- **Templates** (`data/templates.js`): each entry lists only what differs from `TEMPLATE_BASE`; `templateDoc()` expands it into a full
  doc. Applying one is a single `commitDoc` that keeps uploaded photos (slot + framing), the wedding date and, optionally, the
  couple's own names; the other slots get the template's scenes. The unit tests require every template to pass `sanitizeDoc`
  unchanged, so new templates may only use allow-listed values and whole-percent slider values. The gallery shows
  `GALLERY_TEMPLATES` (model/templates.js): built-in + enabled packs, minus `hiddenTemplates` and templates whose layer effect is off.
- **`namesJoin`** (template field): the template shows the couple in the headline ("Aarohi Weds Kabir") with an empty
  names line; kept names are written into the headline joined with that word.
- **Packs are optional by contract**: the app must work with any pack item switched off or deleted. Never import a
  `packs/layer-effects/*` or `packs/templates/*` file directly; go through `packs/index.js`. `sanitizeDoc` only accepts
  enabled effect ids, so a design that used a removed effect opens with `'none'`.
- **`prefs`**: `localStorage['lumiere:prefs'] = {schemaVersion, prefs}`, validated per field against `OPTIONS`.
  `DOC_TRACKED_PREFS` follow doc fields. `prefs.autosave` gates IndexedDB autosave.

**The one rule:** change the design only with `commitDoc(d => { … }, { key, coalesceMs })`. It records undo history (typing
merges within 1 s; drags and sliders pass `coalesceMs: Infinity` and call `endCoalescing()` on release), updates tracked prefs,
prunes assets, re-syncs the UI and schedules autosave. Handlers never toggle classes or write control values themselves;
`syncUIFromState()` does that, using `SELECT_STYLES`. Choice buttons use the one `option` style (charcoal border + ring-1 +
cream fill) and colour swatches the `swatch` ring; tabs and filter pills keep their own. Type scale: buttons and labels
`text-xs` (12 px), hints at least 11 px (the smoke test audits both).
Add sliders to `SLIDER_BINDINGS` (with `min`/`max` matching the HTML) and choice values to `OPTIONS`. The smoke test fails if the
HTML and those lists drift apart.

## Rendering
- **Countdown:** `{days}` in any quote line is filled by `fillCountdown` at draw time from `quote.weddingDate`, as of today
  (or the `asOf` draw option, used by the countdown series). Never write the number into the doc.
- **Hit-testing** goes through `render/geometry.js` (`panelAt`), which shares `heartCurves` with the renderer: change a panel shape
  in one place and both follow. Wheel/drag/pinch only act over a panel.
- **Safe zones** (9:16 only) and the colour-pick sampling are preview-only DOM/live-canvas features; never draw them into exports.
  The stage overlay and the full-screen one share `prefs.showSafeZones`: toggle with `toggleSafeZones()`, paint with `applySafeZones()`.
- `drawDesign(target, design, timeSec, {poster, fullText, asOf})` is pure: no globals except decoded photos and its caches. Use
  `renderToCanvas(design, t, opts)` for anything offscreen (exports, thumbnails; `{ scale }` draws a smaller copy via
  `drawDesignScaled`, which lays out at full size under a context transform); never draw exports into the live canvas.
- Photos are drawn from `gradedSource(img, css)` (downscaled to `MAX_SOURCE_SIDE` = 2400, grade baked once per filter); the matte
  uses `blurredBackdrop(img, w, h)`. **Never apply `ctx.filter` per frame.** Without `ctx.filter` support, `grade.js` matrices are used.
- Fonts come from `render/fonts.js` (`headlineFont`, `LINE_FONTS`). Only use loaded faces; keep the Bengali fallback in every stack.
- No `Math.random()` in rendering: sparkles and grain come from `doc.seed`, so the same doc and time give the same frame.
- **Seamless loop** (`doc.motion.loop`): every time-based term must go through `loopRate(omega, min)` or
  `loopTravel(v, t, phase)` in renderer.js, or the loop gets a jump. The smoke test checks that frame T equals frame 0.
  Layer effects get `env.loop` instead: timed reveals/dips are closed at both t = 0 and t = T (`revealAmount`), and the unit
  tests replay each effect's drawing calls at 0 and T to prove it.
- **Layer effects** draw after the photo panels and before sparkles/text (`drawLayerEffect` in renderer.js) through the `env`
  documented in `packs/layer-effects/helpers.js`; `env.fillMatte(rule)` paints the frame colour or the blurred-photo matte.

## Video export
- `exportVideo(preset)` (ui/export.js): locks the UI immediately, then `pickH264Config`. With WebCodecs H.264 it runs
  `encodeDesignVideo` (video/encoder.js): a doc **snapshot** drawn offline at t = i/30 → VideoEncoder → `muxH264`. That makes it
  frame-exact, always MP4, keyframes every 2 s, retried in `realtime` latency mode if B-frames appear (the muxer can't
  reorder). Without WebCodecs H.264 it falls back to `startVideoRecording()`: real-time MediaRecorder on the live canvas.
  **Do not clamp `dt` while recording.**
- During either export `session.playback.isRecording` is true (inert controls, `commitDoc`/undo refuse).
  `session.offlineExport` also stops live preview drawing.
- Presets: `VIDEO_PRESETS.reel` (1080p, 8 Mbps), `.small` (720p, 2.5 Mbps). Output dimensions must be even.
- mediabunny is a **test-only** devDependency: the smoke test parses the browser's MP4 with it. Don't import it into `src/`
  (it would add 210 KB to every editable copy).

## Persistence formats (bump `DOC_SCHEMA_VERSION` + add a `DOC_MIGRATIONS` step when `doc` changes shape)
- Manifest: `{format:'lumiere-project', schemaVersion, appVersion, createdAt, projectId, title, doc, assets:[{id,type,path|dataUrl}]}`.
- `.lumiere` = ZIP (own writer/reader) with `manifest.json`, `photos/<id>.<ext>`, `README.txt`.
- Editable copy = `PRISTINE_HTML` + `<script type=application/json id=lumiere-embedded-project>` (data URLs, `<` escaped).
  The archive banner on `/releases/` pages is stripped from copies.
- Autosave: IndexedDB `lumiere-studio`. `drafts` is keyed by projectId (max 5) and `assets` by id (ArrayBuffers, garbage-collected).
  It starts only after `restoreOnBoot()` resolves.
- Every load path: `parseProject()` → `migrateDoc()` → `sanitizeDoc(raw, prefs)`.

## Conventions & guardrails
- Never put user strings into `innerHTML` unescaped (`escapeHtml` / `textContent`). Treat storage and imported files as untrusted.
- CSP is `default-src 'none'`: no `fetch`, no inline event handlers, no new origins (Google Fonts only). Any new inline script
  needs to be in the built HTML so `vite.config.js` can hash it.
- Tailwind scans `index.html` and `src/**/*.js`: always write full class names (never build them by concatenation).
- Accessibility: every control needs an accessible name (label[for] / aria-label), and keyboard flows must keep working
  (tabs, menus, dialogs). The smoke test audits this.
- Exact devDependency versions only, each published at least two weeks before adoption.
- Placeholder/preset names must be fictional. The only real names are the owner-requested About credits:
  *Conceptualized by Sneha Khasnabis*, *Supported by Subhadip Dutta*, *Built with LOVE*. Keep them as written.
- Check UI changes at 375 px wide and all 3 aspect ratios, with the Bengali presets.
- Layout: below 1024 px the `#stage` is sticky under the header and gets `.stage-compact` on scroll (`initStickyStage`,
  phones only: never set `top` on desktop). From `lg` the body is viewport-high and the aside and stage scroll on their own.

## Versions & releases (one minor version per roadmap stage)
0.1.x Phase 0 · 0.2.x Phase 1 (+0.2.1 About) · 0.3.x Phase 2 · 0.4.x Phase 3 · 0.5.x Phase 4 · 0.6.x Phase 5 · 0.7.x Phase 6 (templates) · 0.8.x Phase 6 (layer effects, packs) …
1. Bump `"version"` in `package.json`, add a dated CHANGELOG section plus its compare link, run `npm run check`, commit.
2. `git tag -a vX.Y.Z -m "<stage>: <summary>"` (the subject is shown on `/releases/`), then `git push --follow-tags origin main`.
3. `gh release create vX.Y.Z --notes-file <that CHANGELOG section>`.

## Testing notes
- The smoke test drives the app through `?debug` globals (`doc`, `session`, `commitDoc`, `renderFrame`, `renderToCanvas`,
  `setDownloadHook`, …). Keep export names stable or update the test.
- Pixel tests must warm up first (Chrome moves a canvas from GPU to CPU after a few `getImageData` calls, which changes
  anti-aliasing), and they compare structure (panel centres, margins), not golden images. Golden images would differ
  between Windows and Linux CI.

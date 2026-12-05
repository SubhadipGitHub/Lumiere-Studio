# Changelog

All notable changes to Lumière Studio are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/). Bump `version` in `package.json` with every release tag (the app reads it at build time).

Each release stays usable at `https://subhadipgithub.github.io/Lumiere-Studio/releases/vX.Y.Z/`
([all versions](https://subhadipgithub.github.io/Lumiere-Studio/releases/)).

| Version | Roadmap stage |
|---|---|
| 0.1.x | Phase 0: ship-safe fixes + GitHub Pages |
| 0.2.x | Phase 1: state model, undo/redo, saved preferences |
| 0.3.x | Phase 2: editable downloads + autosave |
| 0.4.x | Phase 3: build, modules, render pipeline, accessibility |
| 0.5.x | Phase 4: frame-exact MP4 export, seamless loop |
| 0.6.x | Phase 5: design & UX upgrade |
| 0.7.x | Phase 6: growth features (template gallery, full-screen preview) |
| 0.8.x | Phase 6: layer effects + optional content packs (schema v4) |

## [0.8.1] - 2026-12-06

Floral Invites: invitation-card templates with watercolour florals (roadmap Phase 6).

### Added
- **Floral Invites** template pack: 6 invitation-card reels (Ivory Blossom Invite, Blossom Countdown, Bibaho Nimantran
  in Bengali, Sage Garden Save the Date, Blush Rose Invite, Wine & Gold Invite). The couple's names sit large on a
  paper band at the top, and the photo melts into the paper under watercolour florals and gold line-work.
- **Floral Invitation** layer effect (Overlay): the photo fades into the frame colour at the top and softly at the
  sides, with watercolour roses, leaves, gold vines and paisleys in the corners. The slider sets how far the paper fades in.
- **Invitation Card** layout: one portrait under a paper band (the top 20 %) for your names. It crops a normal phone
  portrait far less than the full-bleed layout.
- Applying one of these templates with *Keep our names* puts your names into the headline: "Mira & Rohit" becomes
  "Mira Weds Rohit".

### Changed
- Dark text colours no longer get a dark shadow: on light frames it looked like a grey smudge. Their shadow now follows
  the Text glow slider alone (light text is unchanged).

## [0.8.0] - 2026-12-04

Layer effects and the Studio Cuts template pack, as optional content you can switch off or delete (roadmap Phase 6).

### Added
- **Layer effects** (Sparkles & FX → Layer Effects): 12 effects that go over your photos, with a strength slider each.
  - *Cut-outs:* Heart Window, Jharokha Arch, Moon Gate, Postage Stamp, Torn Paper.
  - *Fades:* Soft Edge Fade, Dip to Colour (fades up from your frame colour at the start and back at the end).
  - *Reveals:* Iris Reveal (an old-film iris opening), Curtain Reveal (velvet curtains part for a big announcement).
  - *Overlays:* Cinema Letterbox, Double Exposure (your second photo blended over everything), Colour Wash.
  They use your frame colour (or the blurred-photo matte), keep the quote and sparkles on top, and work with the
  seamless loop. Stills and PNGs always show the finished look.
- **Studio Cuts**: 16 uncommon templates built on the new effects (Peekaboo Heart, Royal Jharokha, Moon Gate,
  Sealed with Love Stamp, Torn Diary Page, Widescreen Love Story, Silent Film Iris, Curtain Call and more), as their own
  category in the Templates tab.
- **Optional content packs** (`src/packs/`): every layer effect is its own file, and Studio Cuts is its own template
  pack. One config file switches any effect, pack or single template (built-in ones too) on or off, and each can be
  deleted on its own (see `src/packs/README.md`). Designs that used something you remove still open, with "None" in
  its place.

### Changed
- Project files are now saved as schema v4 (layer effects). Older projects open unchanged. v0.7.1 and earlier open v4
  files with a "made with a newer version" note and without the layer effect.

## [0.7.1] - 2026-12-04

A full-screen preview (roadmap Phase 6).

### Added
- **Full-screen preview** (the new button under the preview, or press **F**): your design as large as your
  screen allows, exactly as it will look when posted. A reel fills a phone screen edge to edge. It plays with
  its own controls that fade away while it runs (Space play / pause, R replay, S Instagram safe zones,
  F or Esc to exit), and uses the browser's real full-screen mode where available.

## [0.7.0] - 2026-12-04

The first growth feature (roadmap Phase 6): start from a template.

### Added
- **Template gallery** (the new first tab): 50 ready-made designs: 17 for the wedding itself (haldi, mehendi,
  sangeet, reception, thank-you), 17 countdowns and 16 save-the-dates, including trending formats like *Wedding
  Loading…*, *Plot Twist*, *POV* and *Soft Launch → Hard Launch*, and 5 in Bengali. Search them, filter by
  category, and see each one as a real thumbnail.
- **Template preview**: tap a template to watch it play with your own photos. Browse with the arrows (or ← →), and
  try it as a 9:16 reel, a 4:5 post or a 1:1 square before using it.
- **One-click apply, one-step undo**: using a template keeps your uploaded photos (and their framing), your wedding
  date and, if you like, your names. Everything else, from layout and fonts to sparkles, grade and motion, comes from
  the template and stays editable.
- **15 illustrated sample scenes** (sunset, beach, starry night, marigold mandap, haldi, rings, love letter and more)
  fill the slots you haven't uploaded yet, so every template looks finished from the start. They are drawn on your
  device and never saved into project files.

### Changed
- First-time visitors now open on the Templates tab. Returning visitors still open on the tab they used last.
- On phones the six tabs sit in two rows of three.

## [0.6.0] - 2026-12-01

A friendlier studio on phones and desktops, plus a wedding countdown (roadmap Phase 5).

### Added
- **Wedding countdown.** Set your wedding date in the Quotes tab and write `{days}` in any line of the
  quote: it shows the days left, updated every day you open or export the design. Choose English or
  Bengali numbers (১ ২ ৩). *Use a countdown title* adds one in a click, and one day left reads "1 Day".
- **Countdown series** (Save menu): one image per day from today until the wedding (up to 30), each with
  its own number, in one .zip. Post a new one every day.
- **Instagram safe zones** (button under the 9:16 preview): shows where the Reels header, buttons and
  caption cover the video, and warns if your quote sits underneath. Preview only, never in exports.
- **Pinch to zoom** a photo with two fingers on phones and tablets, and drag to reposition it.
- **Your own colours**: a custom colour for the frame and the text, or pick one straight from your photo
  on the preview.
- **Layout thumbnails** drawn from the real layout geometry, in the current aspect ratio.

### Changed
- **Phones**: the preview stays pinned under the header and shrinks while you scroll through the
  controls, so you see every change. Hints say "tap" and "pinch" on touch screens.
- Dragging and zooming follow each photo's real shape (rotated polaroids, arches, circles, the heart),
  and the mouse wheel only zooms over a photo: elsewhere it scrolls the page as normal.
- One consistent look for selected options, and larger text: nothing below 11 px, buttons and labels at 12 px.
- The preview respects your system's *reduce motion* setting (it starts paused, without transitions).
- The default quote sits a little lower (clear of the Reels header).
- Project files now use schema version 3 (wedding date, numbers, custom colours). Older projects open
  unchanged.

### Fixed
- On desktop the control panel now fills the window height exactly (it left a gap and the page scrolled).

## [0.5.0] - 2026-12-01

Reliable, Instagram-ready video (roadmap Phase 4).

### Added
- **Frame-perfect MP4 export.** Videos are now built frame by frame instead of recorded live, so they
  are always MP4, never drop frames on slower phones or laptops, aren't affected by switching tabs, and
  are usually ready faster than the video's own length. Progress and Cancel as before.
- **Two video sizes** in Save → Video: *MP4 for Reels (1080p)* and a *Smaller MP4 (720p)*, about a third of
  the size, for WhatsApp status and messages.
- **Seamless Loop** (Motion tab): for Reels that auto-repeat. The camera motion and sparkles return to
  exactly where they started and the quote stays on screen, so the loop has no visible jump.
- **PNG of this moment** (Save menu): saves the frame at the playhead, motion and sparkles included.
  Pause and scrub to choose it.

### Changed
- Browsers without the modern video encoder (WebCodecs H.264) still export by recording the preview,
  as before (MP4 or WebM, depending on the browser).
- Project files now use schema version 2 (adds the loop setting). Older projects open unchanged. A 0.4
  app opening a new project warns that it was made with a newer version.

## [0.4.0] - 2026-12-01

A rebuilt foundation: a real build, faster rendering, sharper type and a keyboard- and
screen-reader-friendly studio (roadmap Phase 3). Your designs, projects and editable copies carry over.

### Added
- **Accessibility**: full keyboard use (arrow keys between tabs, arrow keys in menus, Escape returns focus),
  a name for every control, sliders that announce their values, a live text description of the preview,
  visible focus outlines, and photo upload buttons you can reach with the keyboard.
- **Content-Security-Policy**: the page only runs its own verified script and loads nothing but Google Fonts.
- Automated checks on every change: 209 unit tests plus a 61-check browser test, run in GitHub Actions
  before each deploy.

### Changed
- **Much faster with big photos**: each photo is resized and colour-graded once, not on every frame
  (about 2 ms per frame with five 12 MP photos). Exports and thumbnails render off-screen, so the preview never flickers.
- **Better typography**: fonts without an italic or bold are no longer faked (Cinzel and the script fonts
  look right), Bengali text renders in Noto Serif Bengali whatever font you pick, and long eyebrow, name
  and venue lines wrap instead of running off the edge.
- Colour grades and the blurred backdrop also work in browsers without canvas filters (older Safari).
- The app is now built with Vite and Tailwind into a single self-contained page. The Tailwind CDN is gone.

## [0.3.0] - 2026-12-01

Take your design with you: save it, reopen it, share an editable copy, and pick up where you left off
(roadmap Phase 2).

### Added
- **Save menu** in the header (replaces *Save PNG*) with:
  - **PNG image**: the current size, as before.
  - **All sizes pack (.zip)**: the same design as a 9:16 reel, a 4:5 post and a 1:1 square, in one download.
  - **Project file (.lumiere)**: your original photos (byte for byte) plus every setting. Open it again to keep editing.
  - **Editable copy (.html)**: one self-contained file that opens the studio with your design in any browser.
    It's ideal for sharing, and it works offline (fonts fall back when there's no connection).
  - **Open a project…**: also works by dropping a `.lumiere` file onto the canvas. Opening is undoable.
- **Autosave**: your design and photos are kept in this browser (IndexedDB) as you work. Next visit, a
  *Welcome back* card with a preview offers to continue or start fresh. An editable copy remembers its own
  edits separately. You can switch autosave off in settings, which deletes what was saved.
- **Drag & drop**: drop a photo onto a panel to place it there, drop several to fill the slots, or drop a project.
- **Shuffle pattern** (Sparkles tab): a new random sparkle arrangement, saved with the design and undoable.

### Changed
- Sparkles and film grain are now seeded from the design, so a reopened project renders identically.
- Photos are kept as their original files (decoded via object URLs) instead of base64 copies, which lowers memory use.
- PNG downloads are named after the couple (e.g. `aarav-and-diya-9x16.png`).

### Fixed
- The sample placeholder portraits are decoded before the first frame, so early frames and exports never show empty panels.

### Security
- Everything loaded from a project, an editable copy or autosave is treated as untrusted: it is migrated to the
  current schema and rebuilt field by field against allow-lists and slider ranges. Photo paths and ids are
  validated, and names render as text. Projects from newer versions open with a warning.

## [0.2.1] - 2026-12-01

### Added
- **About dialog**, opened from the logo mark or the settings menu. It shows the credits (conceptualized by
  Sneha Khasnabis, supported by Subhadip Dutta, built with love), the version, and links to what's new,
  all versions and the source. It has animated sparkles and respects reduced-motion settings.
- **All versions page** at `/releases/`: every tagged release is published as a frozen, working copy, with a
  banner linking back to the latest.
- Social preview image (`og-image.png`) and canonical/Open Graph URLs for link previews.

## [0.2.0] - 2026-12-01

The studio remembers your preferences, and every design change can be undone (roadmap Phase 1).

### Added
- **Undo / Redo** for every design change, from the header buttons or with Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z and Ctrl+Y.
  A slider drag, a canvas drag or a burst of typing counts as a single step. Up to 100 steps.
- **Remembered preferences** (saved only in this browser): aspect ratio, quote font, text colour, sparkle tint,
  colour grade, last open tab and quote category. New designs start with them.
- **Studio settings menu** (gear icon): *Reset design* (undoable), *Reset preferences*, and a note on what is saved where.
- A batch upload of several photos is now a single undo step, with a summary when some files can't be opened.
- `tests/smoke-test.js`: a dependency-free headless-Chrome smoke test (34 checks).

### Changed
- On phones, the header shows the logo mark and an icon-only Save PNG button, so the Export button and settings menu fit on screen.
- Internals: the design (`doc`), transient state (`session`) and preferences (`prefs`) are now separate. Every
  control repaints from state, so what you see in the panel always matches the canvas.

### Fixed
- If storage is blocked or full (some private modes, strict privacy settings), the app keeps working and explains
  that preferences won't be remembered. Corrupt or hand-edited saved preferences are ignored field by field.

## [0.1.0] - 2026-12-01

First public release on GitHub Pages (roadmap Phase 0).

### Added
- Deployed with GitHub Pages via GitHub Actions (`.github/workflows/pages.yml`). Only the public site files are published.
- App version badge in the header. `APP_VERSION` constant.
- Favicon, meta description and Open Graph/Twitter tags.
- A **Cancel export** button on the recording overlay. The header button also becomes "Cancel Export" while recording.
- Error toasts (with a distinct icon) for photos that can't be opened, including a HEIC-specific hint.

### Fixed
- Video export hung forever if you pressed Pause, and Replay or scrubbing corrupted it. While exporting, the controls, playback bar and canvas are now locked.
- Switching tabs during an export no longer produces a frozen segment or a truncated clip. The encoder pauses while the tab is hidden, and frame time is clamped.
- Save PNG now captures a clean poster frame: fully visible quote text and your own framing, regardless of the playhead.
- The quote fields and sliders now match what the canvas renders on first load. The date/venue field used to show different text.
- Fonts (including the Bengali subset) are loaded before the first render, so placeholders and quotes no longer bake in fallback fonts.
- After a Bengali preset, a non-Bengali preset restores your previous font.
- Photo file names and preset text are HTML-escaped. A crafted file name could previously run script.
- Re-selecting the same files in the batch uploader now works.

### Changed
- The Tailwind Play CDN is pinned to 3.4.17. A real build step replaces it in Phase 3.
- The app moved to `index.html` at the repo root.
- Placeholder couple names are now fictional.
- WebM exports now say the file may need converting to MP4 for Instagram.

[0.8.1]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.8.0...v0.8.1
[0.8.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.7.1...v0.8.0
[0.7.1]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.7.0...v0.7.1
[0.7.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.6.0...v0.7.0
[0.6.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.5.0...v0.6.0
[0.5.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.4.0...v0.5.0
[0.4.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.3.0...v0.4.0
[0.3.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.2.1...v0.3.0
[0.2.1]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.2.0...v0.2.1
[0.2.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/compare/v0.1.0...v0.2.0
[0.1.0]: https://github.com/SubhadipGitHub/Lumiere-Studio/releases/tag/v0.1.0

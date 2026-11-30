# Changelog

All notable changes to Lumière Studio are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the project uses
[Semantic Versioning](https://semver.org/). Bump `APP_VERSION` in `index.html` with every release tag.

## [0.1.0] - Unreleased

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

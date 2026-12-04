// Entry point. Import order matters: pristine.js MUST come first (it snapshots the untouched page
// for editable copies before any other module runs).
import './pristine.js';
import './styles.css';
import { APP_VERSION, REPO_URL, SITE_URL } from './core/config.js';
import { restoreOnBoot } from './io/autosave.js';
import { SAMPLE_PHOTO_NAMES } from './model/defaults.js';
import { doc, initStore, photoAssets, prefs, session } from './model/store.js';
import { canvasFontLoads } from './render/fonts.js';
import { createSamplePortrait } from './render/renderer.js';
import { animationLoop, updateCanvasResolution } from './render/stage.js';
import { applyReducedMotion, applySafeZones, bindAllEvents, initStickyStage, updateHistoryButtons, updateInputHints, updateStorageNote } from './ui/app.js';
import { installDebugGlobals } from './debug.js';
import { renderFilterPresetsUI, renderLayerEffectsUI, renderLayoutTemplatesUI, renderQuotePresetsUI, syncFormFromState, syncSessionUI, syncUIFromState } from './ui/controls.js';
import { renderTemplateGalleryUI } from './ui/templates.js';

// --- BOOTSTRAP ---

// Canvas text doesn't wait for webfonts on its own, and Bengali glyphs live in an on-demand
// subset. Load every face the renderer uses before the first frame. Time out so the app
// still starts (with fallback fonts) when offline.
export const FONT_LOAD_TIMEOUT_MS = 3000;
export function loadCanvasFonts() {
  if (!document.fonts || typeof document.fonts.load !== 'function') return Promise.resolve();
  const loads = [
    ...canvasFontLoads().map(([font, sample]) => document.fonts.load(font, sample)),
    // Faces used by the generated placeholder portraits
    document.fonts.load('italic 600 46px "Cormorant Garamond"', 'Aa'),
    document.fonts.load('500 24px "Plus Jakarta Sans"', 'Aa')
  ];
  const timeout = new Promise(resolve => setTimeout(resolve, FONT_LOAD_TIMEOUT_MS));
  return Promise.race([Promise.allSettled(loads), timeout]);
}

window.onload = async function () {
  // ?debug exposes module exports as window globals (used by tests/smoke-test.js and handy in devtools).
  if (new URLSearchParams(location.search).has('debug')) await installDebugGlobals();

  document.getElementById('appVersion').textContent = `v${APP_VERSION}`;
  document.getElementById('aboutVersion').textContent = `v${APP_VERSION}`;
  document.getElementById('aboutChangelogLink').href = `${REPO_URL}/blob/main/CHANGELOG.md`;
  document.getElementById('aboutVersionsLink').href = `${SITE_URL}releases/`;
  document.getElementById('aboutSourceLink').href = REPO_URL;

  initStore();
  session.activeTab = prefs.lastTab;
  session.quoteCategory = prefs.quoteCategory;
  updateStorageNote();
  syncFormFromState();
  syncSessionUI();

  await loadCanvasFonts();

  // Decode the placeholder portraits before the first frame, so early frames and exports
  // never show empty panels.
  const samples = SAMPLE_PHOTO_NAMES.map((_, i) => createSamplePortrait(i));
  await Promise.all(samples.map(img => img.decode().catch(() => {})));
  samples.forEach((img, i) => photoAssets.set(`sample-${i}`, { img }));

  updateCanvasResolution();

  renderLayoutTemplatesUI();
  renderQuotePresetsUI();
  renderFilterPresetsUI();
  renderLayerEffectsUI();
  renderTemplateGalleryUI(); // cards now; thumbnails render a few at a time while the gallery is shown
  bindAllEvents();
  updateInputHints();
  applyReducedMotion();
  applySafeZones();
  initStickyStage();
  syncUIFromState();
  updateHistoryButtons();

  requestAnimationFrame(animationLoop);

  // Last: may ask "Continue your last design?". Autosave starts only after that is answered,
  // so the default design can never overwrite a saved one.
  await restoreOnBoot();
  updateStorageNote();
  session.ready = true;
};

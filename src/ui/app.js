import { randomSeed } from '../core/util.js';
import { autosaveOk, autosaveTimer, saveDraft, setAutosave } from '../io/autosave.js';
import { importProjectFile } from '../io/project.js';
import { createDefaultDoc } from '../model/defaults.js';
import { SLIDER_BINDINGS, TEXT_FIELDS } from '../model/sliders.js';
import { commitDoc, doc, endCoalescing, flushPrefs, prefs, prefsSaveTimer, prefsStorageOk, redo, replaceDocContents, resetPrefs, session, setPref, undo, undoHistory } from '../model/store.js';
import { canvas, ctx, syncTimelineUI } from '../render/stage.js';
import { normalizeHex, rgbToHex } from '../render/color.js';
import { getQuoteBounds } from '../render/renderer.js';
import { countdownEyebrow } from '../model/countdown.js';
import { isIsoDate } from '../model/schema.js';
import { loadImageIntoSlot, loadImagesIntoSlots, renderQuotePresetsUI, syncSessionUI } from './controls.js';
import { cancelVideoRecording, exportCountdownSeries, exportEditableHtml, exportFramePNG, exportProjectFile, exportSnapshotPNG, exportVariantPack, exportVideo } from './export.js';
import { bindCanvasGestures, findSlotAtPoint, getCanvasCoordinates } from './interaction.js';
import { bindTemplateEvents, showTemplateGallery } from './templates.js';
import { bindFullscreenEvents, openFullscreenPreview, syncFullscreenUI } from './fullscreen.js';

// --- 12. HELPER UI FUNCTIONS & EVENT BINDINGS ---

export let toastTimer = null;
export function showToast(msg, type = 'success') {
  const banner = document.getElementById('toastBanner');
  const isError = type === 'error';
  document.getElementById('toastMessage').textContent = msg;
  document.getElementById('toastIconSuccess').classList.toggle('hidden', isError);
  document.getElementById('toastIconError').classList.toggle('hidden', !isError);
  const iconWrap = document.getElementById('toastIconWrap');
  iconWrap.classList.toggle('bg-rose-500/25', isError);
  iconWrap.classList.toggle('text-rose-300', isError);
  iconWrap.classList.toggle('bg-champagne/20', !isError);
  iconWrap.classList.toggle('text-champagneLight', !isError);
  banner.classList.remove('translate-y-24', 'opacity-0');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    banner.classList.add('translate-y-24', 'opacity-0');
  }, isError ? 6000 : 3200);
}

export function updatePlayPauseIcons() {
  const playing = session.playback.isPlaying;
  document.getElementById('iconPause').classList.toggle('hidden', !playing);
  document.getElementById('iconPlay').classList.toggle('hidden', playing);
  document.getElementById('btnPlayPause').setAttribute('aria-label', playing ? 'Pause preview' : 'Play preview');
  syncFullscreenUI();
}

// Pick-from-preview: the next click/tap on the preview samples its colour (a 5x5 average, so
// film grain doesn't skew it). Escape or the same button cancels.
export function setColorPick(kind) {
  session.pickingColor = kind;
  canvas.classList.toggle('cursor-crosshair', !!kind);
  canvas.classList.toggle('cursor-grab', !kind);
  ['Frame', 'Text'].forEach(k => {
    const on = kind === k.toLowerCase();
    const btn = document.getElementById(`btnPick${k}Color`);
    btn.setAttribute('aria-pressed', String(on));
    ['ring-2', 'ring-champagne', 'bg-sand'].forEach(c => btn.classList.toggle(c, on));
  });
  if (kind) document.getElementById('canvasHint').textContent = `Click the preview to pick the ${kind} colour · Esc to cancel`;
  else updateInputHints();
}

export function pickColorAt(pos) {
  const kind = session.pickingColor;
  const x = Math.max(0, Math.min(canvas.width - 5, Math.round(pos.x) - 2));
  const y = Math.max(0, Math.min(canvas.height - 5, Math.round(pos.y) - 2));
  const px = ctx.getImageData(x, y, 5, 5).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < px.length; i += 4) { sum[0] += px[i]; sum[1] += px[i + 1]; sum[2] += px[i + 2]; }
  const hex = rgbToHex(sum[0] / 25, sum[1] / 25, sum[2] / 25);
  setColorPick(null);
  commitDoc(d => {
    if (kind === 'frame') d.frameColor = hex;
    else d.quote.color = hex;
  });
  showToast(`Picked ${hex} for the ${kind}. Undo (Ctrl+Z) to change it back.`);
}

// Instagram Reels safe zones: a DOM overlay on the preview (never drawn into exports). Only Reels
// (9:16) have the interface on top of the video, so the overlay is offered for 9:16 only.
export function applySafeZones() {
  const reel = doc.aspectRatio === '9:16';
  const on = !!prefs.showSafeZones && reel;
  // The stage button and its twin in the full-screen preview share one preference.
  [['btnSafeZones', ['ring-2', 'ring-rose-400', 'bg-rose-50']], ['fsBtnSafeZones', ['ring-2', 'ring-rose-400', 'bg-rose-500/30']]].forEach(([id, onClasses]) => {
    const btn = document.getElementById(id);
    btn.disabled = !reel;
    btn.title = reel ? 'Show Instagram Reels safe zones (preview only)' : 'Safe zones apply to 9:16 Reels';
    btn.setAttribute('aria-pressed', String(on));
    onClasses.forEach(c => btn.classList.toggle(c, on));
  });
  document.getElementById('safeZoneOverlay').classList.toggle('hidden', !on);
  document.getElementById('fsSafeZoneOverlay').classList.toggle('hidden', !on);
}

export function toggleSafeZones() {
  setPref('showSafeZones', !prefs.showSafeZones);
  applySafeZones();
}

// Called after each preview frame: warn when the quote sits under the Reels header or caption.
export function updateSafeZoneWarning() {
  if (document.getElementById('safeZoneOverlay').classList.contains('hidden')) return;
  const bounds = getQuoteBounds(canvas);
  const covered = !!bounds && (bounds.top < 0.13 || bounds.bottom > 0.8);
  document.getElementById('safeZoneWarning').classList.toggle('hidden', !covered);
  document.getElementById('fsSafeZoneWarning').classList.toggle('hidden', !covered);
}

// Phones: the preview sticks under the header and shrinks once you scroll into the controls, so
// you can see every change you make (hysteresis stops it flickering at the threshold).
export function initStickyStage() {
  const stage = document.getElementById('stage');
  const header = document.querySelector('header');
  // Only phones use a sticky stage: on desktop the stage is position:relative and `top` would shift it.
  const place = () => { stage.style.top = window.innerWidth < 1024 ? `${header.offsetHeight}px` : ''; };
  const update = () => {
    if (window.innerWidth >= 1024) { stage.classList.remove('stage-compact'); return; }
    if (window.scrollY > 80) stage.classList.add('stage-compact');
    else if (window.scrollY < 8) stage.classList.remove('stage-compact');
  };
  place();
  update();
  window.addEventListener('resize', () => { place(); update(); });
  window.addEventListener('scroll', update, { passive: true });
}

// The canvas hint follows the input: pinch on touch screens, scroll with a mouse or trackpad (#23).
export function updateInputHints() {
  const coarse = window.matchMedia('(pointer: coarse)').matches;
  document.getElementById('canvasHint').textContent = coarse
    ? 'Drag a panel to reposition · Pinch to zoom'
    : 'Drag a panel to reposition · Scroll over it to zoom';
}

// prefers-reduced-motion: the preview starts paused on a still where the quote is fully shown.
// Play still works, and exports are unaffected.
export function applyReducedMotion() {
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  session.playback.isPlaying = false;
  session.playback.elapsed = Math.min(2, doc.motion.duration);
  updatePlayPauseIcons();
  syncTimelineUI();
}

export function updateHistoryButtons() {
  const locked = session.playback.isRecording;
  document.getElementById('btnUndo').disabled = locked || undoHistory.past.length === 0;
  document.getElementById('btnRedo').disabled = locked || undoHistory.future.length === 0;
}

export function updateStorageNote() {
  const autosaveOn = prefs && prefs.autosave;
  let note;
  if (!prefsStorageOk && !autosaveOk) {
    note = 'This browser is blocking storage, so nothing will be remembered after you leave. Use Save → Project file to keep your work.';
  } else if (!autosaveOk && autosaveOn) {
    note = 'Your design couldn’t be autosaved (storage is blocked or full). Use Save → Project file to keep your work.';
  } else if (!prefsStorageOk) {
    note = 'This browser is blocking storage, so your preferences won’t be remembered after you leave.';
  } else {
    note = autosaveOn
      ? 'Your design, photos and preferences are saved only in this browser on this device.'
      : 'Autosave is off: only your preferences are saved in this browser. Use Save → Project file to keep your work.';
  }
  document.getElementById('storageNote').textContent = note;
  document.getElementById('btnToggleAutosave').setAttribute('aria-checked', String(!!autosaveOn));
  document.getElementById('autosaveSwitch').classList.toggle('bg-charcoal', !!autosaveOn);
  document.getElementById('autosaveSwitch').classList.toggle('bg-stone-300', !autosaveOn);
  document.getElementById('autosaveKnob').classList.toggle('translate-x-4', !!autosaveOn);
}


// Header dropdown menus. Only one is open at a time; clicking outside or Escape closes them.
export const MENUS = {
  settings: { button: 'btnSettings', menu: 'settingsMenu' },
  save: { button: 'btnSaveMenu', menu: 'saveMenu' }
};

export function setMenuOpen(name, open) {
  Object.entries(MENUS).forEach(([key, ids]) => {
    const isOpen = key === name && open;
    const menu = document.getElementById(ids.menu);
    const wasOpen = !menu.classList.contains('hidden');
    menu.classList.toggle('hidden', !isOpen);
    document.getElementById(ids.button).setAttribute('aria-expanded', String(isOpen));
    if (isOpen && !wasOpen) {
      const first = menu.querySelector('[role^="menuitem"]'); // keyboard users land inside the menu
      if (first) first.focus();
    }
  });
}

export function closeMenus() {
  setMenuOpen(null, false);
}


export function openAboutDialog() {
  closeMenus();
  const dialog = document.getElementById('aboutDialog');
  if (dialog.open) return;
  if (typeof dialog.showModal === 'function') dialog.showModal();
  else dialog.setAttribute('open', ''); // very old browsers: non-modal fallback
}

export function resetDesign() {
  const changed = commitDoc(d => replaceDocContents(d, createDefaultDoc(prefs)));
  session.fontBeforeBengaliPreset = null;
  session.playback.elapsed = 0;
  showToast(changed ? 'Design reset. Press Undo (Ctrl+Z) to bring it back.' : 'The design is already at its defaults.');
}

export function handleDroppedFiles(files, e) {
  if (session.playback.isRecording || !files.length) return;
  const project = files.find(f => /\.lumiere$/i.test(f.name));
  if (project) {
    importProjectFile(project);
    return;
  }
  const images = files.filter(f => (f.type ? f.type.startsWith('image/') : /\.(jpe?g|png|webp|gif|avif|heic|heif)$/i.test(f.name)));
  if (!images.length) {
    showToast('Drop photos, or a .lumiere project file, onto the canvas.', 'error');
    return;
  }
  if (images.length === 1) {
    const hit = findSlotAtPoint(getCanvasCoordinates(e));
    loadImageIntoSlot(images[0], hit ? hit.index : 0);
  } else {
    loadImagesIntoSlots(images.slice(0, 5));
  }
}

export function selectTab(tab) {
  session.activeTab = tab;
  setPref('lastTab', tab);
  syncSessionUI();
  if (tab === 'templates') showTemplateGallery(); // thumbnails render only when the gallery is on screen
}

export function bindAllEvents() {
  // Navigation Tabs (session state, remembered as a preference)
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', () => selectTab(btn.dataset.tab));
  });
  // WAI-ARIA tabs pattern: Left/Right (wrapping), Home/End move to and activate a tab.
  document.querySelector('[role="tablist"]').addEventListener('keydown', (e) => {
    const tabs = Array.from(document.querySelectorAll('.tab-btn'));
    const current = tabs.findIndex(t => t.dataset.tab === session.activeTab);
    const next = { ArrowRight: current + 1, ArrowLeft: current - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    const tab = tabs[(next + tabs.length) % tabs.length];
    selectTab(tab.dataset.tab);
    tab.focus();
  });

  // Photos: batch upload (one undo step) and per-slot cards (event delegation, since cards re-render)
  document.getElementById('batchUploadInput').addEventListener('change', (e) => {
    const files = Array.from(e.target.files).slice(0, 5);
    e.target.value = ''; // allow re-selecting the same files
    if (files.length) loadImagesIntoSlots(files);
  });

  const slots = document.getElementById('photoSlotsContainer');
  slots.addEventListener('input', (e) => {
    if (!e.target.classList.contains('slot-slider')) return;
    const idx = Number(e.target.dataset.slot);
    const prop = e.target.dataset.prop;
    const value = Number(e.target.value) / 100;
    commitDoc(d => { d.photos[idx][prop] = value; }, { key: `slot-${idx}-${prop}`, coalesceMs: Infinity });
  });
  slots.addEventListener('change', (e) => {
    if (e.target.classList.contains('slot-slider')) {
      endCoalescing();
    } else if (e.target.classList.contains('slot-file-input') && e.target.files[0]) {
      loadImageIntoSlot(e.target.files[0], Number(e.target.dataset.slot));
    }
  });
  slots.addEventListener('click', (e) => {
    const btn = e.target.closest('.reset-slot-btn');
    if (!btn) return;
    const idx = Number(btn.dataset.slot);
    if (commitDoc(d => Object.assign(d.photos[idx], { scale: 1.0, panX: 0, panY: 0 }))) {
      showToast(`Reset framing for Slot ${idx + 1}`);
    }
  });

  // All global range sliders (see SLIDER_BINDINGS). One drag = one undo step.
  SLIDER_BINDINGS.forEach(binding => {
    const slider = document.getElementById(binding.id);
    slider.addEventListener('input', (e) => {
      const raw = Number(e.target.value);
      commitDoc(d => binding.set(d, raw), { key: binding.id, coalesceMs: Infinity });
    });
    slider.addEventListener('change', endCoalescing);
  });

  // Discrete design choices
  document.querySelectorAll('.ratio-btn').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.aspectRatio = btn.dataset.ratio; }));
  });
  document.querySelectorAll('#frameColorSwatches button[data-color]').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.frameColor = btn.dataset.color; }));
  });
  document.querySelectorAll('#textColorSwatches button[data-color]').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.quote.color = btn.dataset.color; }));
  });
  document.querySelectorAll('.particle-btn').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.effects.particleType = btn.dataset.particle; }));
  });
  document.querySelectorAll('.tint-btn').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.effects.sparkleTint = btn.dataset.tint; }));
  });
  document.querySelectorAll('.dur-btn').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.motion.duration = Number(btn.dataset.dur); }));
  });
  document.querySelectorAll('.motion-btn').forEach(btn => {
    btn.addEventListener('click', () => commitDoc(d => { d.motion.style = btn.dataset.motion; }));
  });

  // Custom colours (any colour) and pick-from-preview
  const setColor = (kind, hex) => commitDoc(d => {
    if (kind === 'frame') d.frameColor = hex;
    else d.quote.color = hex;
  }, { key: `${kind}-custom-colour` });
  ['frame', 'text'].forEach(kind => {
    const input = document.getElementById(`${kind}ColorCustom`);
    input.addEventListener('input', () => { const hex = normalizeHex(input.value); if (hex) setColor(kind, hex); });
    input.addEventListener('change', endCoalescing);
    document.getElementById(`btnPick${kind === 'frame' ? 'Frame' : 'Text'}Color`).addEventListener('click', () => {
      setColorPick(session.pickingColor === kind ? null : kind);
    });
  });

  // Wedding countdown
  document.getElementById('weddingDateInput').addEventListener('change', (e) => {
    const value = isIsoDate(e.target.value) ? e.target.value : '';
    commitDoc(d => { d.quote.weddingDate = value; });
    renderQuotePresetsUI(); // preset cards show the real count
  });
  document.getElementById('numeralsSelect').addEventListener('change', (e) => {
    commitDoc(d => { d.quote.numerals = e.target.value; });
    renderQuotePresetsUI();
  });
  document.getElementById('btnUseCountdown').addEventListener('click', () => {
    commitDoc(d => { d.quote.eyebrow = countdownEyebrow(d.quote.numerals); });
    showToast(doc.quote.weddingDate
      ? 'The title now counts down to your wedding date.'
      : 'Countdown title added. Set your wedding date to start the count.');
  });

  // Instagram safe zones (preview only)
  document.getElementById('btnSafeZones').addEventListener('click', toggleSafeZones);

  // Full-screen preview (button under the stage, or F anywhere outside a text field)
  bindFullscreenEvents();

  // Quote category filter (session state, remembered as a preference)
  document.querySelectorAll('.qcat-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      session.quoteCategory = btn.dataset.cat;
      setPref('quoteCategory', btn.dataset.cat);
      renderQuotePresetsUI();
      syncSessionUI();
    });
  });

  // Quote text: a typing burst is one undo step; leaving the field ends it.
  Object.entries(TEXT_FIELDS).forEach(([id, field]) => {
    const input = document.getElementById(id);
    input.addEventListener('input', (e) => {
      commitDoc(d => { d.quote[field] = e.target.value; }, { key: id });
    });
    input.addEventListener('blur', endCoalescing);
  });

  document.getElementById('btnClearQuote').addEventListener('click', () => {
    commitDoc(d => Object.values(TEXT_FIELDS).forEach(field => { d.quote[field] = ''; }));
  });

  document.getElementById('fontFamilySelect').addEventListener('change', (e) => {
    commitDoc(d => { d.quote.fontFamily = e.target.value; });
    session.fontBeforeBengaliPreset = null; // an explicit choice wins over the preset auto-switch
  });

  document.getElementById('textBackdropSelect').addEventListener('change', (e) => {
    commitDoc(d => { d.quote.backdropStyle = e.target.value; });
  });

  document.getElementById('loopToggle').addEventListener('change', (e) => {
    commitDoc(d => { d.motion.loop = e.target.checked; });
  });

  document.getElementById('textFadeToggle').addEventListener('change', (e) => {
    commitDoc(d => { d.motion.textFade = e.target.checked; });
  });

  // Playback is owned by the exporter while recording; these guards back up the inert lock.
  document.getElementById('btnPlayPause').addEventListener('click', () => {
    if (session.playback.isRecording) return;
    session.playback.isPlaying = !session.playback.isPlaying;
    updatePlayPauseIcons();
  });

  document.getElementById('btnReplay').addEventListener('click', () => {
    if (session.playback.isRecording) return;
    session.playback.elapsed = 0;
    session.playback.isPlaying = true;
    updatePlayPauseIcons();
  });

  document.getElementById('timelineScrubber').addEventListener('input', (e) => {
    if (session.playback.isRecording) {
      syncTimelineUI();
      return;
    }
    const ratio = Number(e.target.value) / 1000;
    session.playback.elapsed = ratio * doc.motion.duration;
    syncTimelineUI();
  });

  // Undo / Redo (buttons + Ctrl/Cmd+Z, Ctrl/Cmd+Shift+Z, Ctrl+Y)
  document.getElementById('btnUndo').addEventListener('click', undo);
  document.getElementById('btnRedo').addEventListener('click', redo);
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeMenus();
      if (session.pickingColor) setColorPick(null);
    }
    // F: full-screen preview, unless typing or another dialog/menu is open (inside the view, F closes it).
    const typing = e.target instanceof Element && e.target.closest('input, textarea, select, [contenteditable="true"], [role="menu"], dialog');
    if (e.key.toLowerCase() === 'f' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing && !e.repeat) {
      e.preventDefault();
      openFullscreenPreview();
      return;
    }
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 'z' && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if ((key === 'z' && e.shiftKey) || key === 'y') {
      e.preventDefault();
      redo();
    }
  });

  // Header menus (settings + save)
  Object.entries(MENUS).forEach(([name, ids]) => {
    document.getElementById(ids.button).addEventListener('click', (e) => {
      e.stopPropagation();
      setMenuOpen(name, document.getElementById(ids.menu).classList.contains('hidden'));
    });
    // Menu keyboard: Up/Down move between items, Escape closes and returns focus, Tab leaves.
    document.getElementById(ids.menu).addEventListener('keydown', (e) => {
      const items = Array.from(e.currentTarget.querySelectorAll('[role^="menuitem"]'));
      const at = items.indexOf(document.activeElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length].focus();
      } else if (e.key === 'Escape') {
        e.stopPropagation();
        closeMenus();
        document.getElementById(ids.button).focus();
      } else if (e.key === 'Tab') {
        closeMenus();
      }
    });
  });
  document.addEventListener('click', (e) => {
    if (!e.target.closest('[role="menu"]')) closeMenus();
  });
  // Runs a menu action after closing the menu.
  const menuAction = (id, action) => document.getElementById(id).addEventListener('click', () => {
    closeMenus();
    action();
  });
  menuAction('btnResetDesign', resetDesign);
  menuAction('btnResetPrefs', () => {
    resetPrefs();
    updateStorageNote();
    showToast('Preferences cleared. Next time, the studio opens with its default settings.');
  });
  document.getElementById('btnToggleAutosave').addEventListener('click', () => setAutosave(!prefs.autosave));

  // Save menu: images, project files, editable copy, open
  menuAction('btnSnapshot', exportSnapshotPNG);
  menuAction('btnSnapshotFrame', exportFramePNG);
  menuAction('btnVideoReel', () => exportVideo('reel'));
  menuAction('btnVideoSmall', () => exportVideo('small'));
  menuAction('btnVariantPack', exportVariantPack);
  menuAction('btnCountdownSeries', exportCountdownSeries);
  menuAction('btnSaveProject', exportProjectFile);
  menuAction('btnSaveEditableHtml', exportEditableHtml);
  menuAction('btnOpenProject', () => document.getElementById('projectFileInput').click());
  document.getElementById('projectFileInput').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) importProjectFile(file);
  });

  // New random sparkle pattern (undoable; the seed is part of the design)
  document.getElementById('btnShuffleSparkles').addEventListener('click', () => {
    commitDoc(d => { d.seed = randomSeed(); });
  });

  // Drag & drop onto the canvas: a photo onto a panel, several photos, or a .lumiere project.
  const stage = document.getElementById('canvasStageWrapper');
  const dropOverlay = document.getElementById('dropOverlay');
  const hasFiles = e => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');
  let dragDepth = 0;
  // Stop the browser from navigating to a file dropped anywhere else on the page.
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', (e) => { if (hasFiles(e)) e.preventDefault(); });
  stage.addEventListener('dragenter', (e) => {
    if (!hasFiles(e) || session.playback.isRecording) return;
    dragDepth++;
    dropOverlay.classList.remove('hidden');
  });
  stage.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) dropOverlay.classList.add('hidden');
  });
  stage.addEventListener('drop', (e) => {
    e.preventDefault();
    dragDepth = 0;
    dropOverlay.classList.add('hidden');
    handleDroppedFiles(Array.from(e.dataTransfer ? e.dataTransfer.files : []), e);
  });

  // About dialog: logo mark + settings menu entry. Escape and the close button are native
  // to <dialog>; a click on the backdrop (outside the card) also closes it.
  document.getElementById('btnAbout').addEventListener('click', openAboutDialog);
  document.getElementById('btnMenuAbout').addEventListener('click', openAboutDialog);
  const aboutDialog = document.getElementById('aboutDialog');
  aboutDialog.addEventListener('click', (e) => {
    if (e.target === aboutDialog) aboutDialog.close();
  });

  // Don't lose a debounced save when the page is hidden or closed.
  const flushPendingSaves = () => {
    if (prefsSaveTimer) flushPrefs();
    if (autosaveTimer) {
      clearTimeout(autosaveTimer);
      saveDraft();
    }
  };
  window.addEventListener('pagehide', flushPendingSaves);
  document.addEventListener('visibilitychange', () => { if (document.hidden) flushPendingSaves(); });

  // Video export
  document.getElementById('btnExportVideo').addEventListener('click', () => {
    if (session.playback.isRecording) cancelVideoRecording();
    else exportVideo('reel');
  });
  document.getElementById('btnCancelExport').addEventListener('click', cancelVideoRecording);

  // Template gallery: search, categories, preview dialog
  bindTemplateEvents();

  // Canvas Drag-to-Pan & Wheel-to-Zoom
  bindCanvasGestures();
}

import { randomId } from '../core/util.js';
import { scheduleAutosave } from '../io/autosave.js';
import { DEFAULT_PREFS, DOC_TRACKED_PREFS, PREFS_KEY, PREFS_SAVE_DEBOUNCE_MS, PREFS_SCHEMA_VERSION, createDefaultDoc, migratePrefs, sanitizePrefs } from './defaults.js';
import { updateCanvasResolution } from '../render/stage.js';
import { ensureSceneAsset } from '../render/scenes.js';
import { applySafeZones, updateHistoryButtons, updateStorageNote } from '../ui/app.js';
import { renderLayoutTemplatesUI, syncUIFromState } from '../ui/controls.js';
import { refreshTemplateThumbnails } from '../ui/templates.js';

// --- 4. APPLICATION STATE ---
//
// doc     The design: everything an export depends on. Plain JSON (photos reference decoded
//         images by assetId; `seed` drives sparkles/grain), so it can be snapshotted for undo and
//         saved as a project file (4d–4f). Change it ONLY through commitDoc() (4c).
// session Transient UI and playback state. Never persisted, never undone.
// prefs   The user's remembered choices, kept in localStorage (4b).


export const session = {
  activeTab: 'photos',
  quoteCategory: 'All',
  offlineExport: false, // true while exportVideo() renders frames offline
  pickingColor: null,   // 'frame' | 'text' while waiting for a click on the preview
  fontBeforeBengaliPreset: null, // set only while a Bengali preset's auto font switch is in effect
  projectId: randomId(), // lineage id: links autosaves to the project/editable copy they came from
  templateCategory: 'All', // template gallery filter
  templateQuery: '',       // template gallery search text
  templatePreviewOpen: false, // the template preview dialog draws instead of the live preview
  lastTemplateId: null,    // the template applied last (marked in the gallery)
  fullscreenPreview: false, // the full-screen preview is open (it mirrors each live frame)
  playback: {
    isPlaying: true,
    elapsed: 0,
    lastTimestamp: 0,
    isRecording: false
  }
};

export let prefs; // assigned at boot by loadPrefs()
export let doc;   // assigned at boot by createDefaultDoc(prefs)

// --- 4a. PHOTO ASSETS ---
// Decoded images live outside the doc so the doc stays plain JSON. Unreferenced assets
// (not in the doc or the undo history) are released after every change.
// assetId -> { img, blob, url }. `blob` is the ORIGINAL uploaded file (saved byte-for-byte into
// project files and autosave); `url` is its object URL. Generated samples have only `img`.
export const photoAssets = new Map();

export function addPhotoAsset(asset, id = `photo-${randomId()}`) {
  photoAssets.set(id, asset);
  return id;
}

export function getPhotoImage(photo) {
  // Template sample scenes are painted on first use (render/scenes.js).
  const asset = photo && (photoAssets.get(photo.assetId) || ensureSceneAsset(photo.assetId));
  const img = asset && asset.img;
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}

export function uploadedAssetIds(d = doc) {
  return [...new Set(d.photos.map(p => p.assetId).filter(id => !id.startsWith('sample-')))];
}

export function pruneUnusedAssets() {
  const inUse = new Set();
  [doc, ...undoHistory.past, ...undoHistory.future].forEach(d => d.photos.forEach(p => inUse.add(p.assetId)));
  photoAssets.forEach((asset, id) => {
    if (id.startsWith('sample-') || inUse.has(id)) return;
    if (asset.url) URL.revokeObjectURL(asset.url);
    photoAssets.delete(id);
  });
}

// --- 4b. PREFERENCES (localStorage) ---
// Stored as { schemaVersion, prefs }. Everything read back is untrusted (stale, written by a
// newer version, or hand-edited), so it is migrated and then validated against allowed values.
export let prefsStorageOk = true;
export let prefsSaveTimer = null;


export function loadPrefs() {
  let raw = null;
  try {
    raw = window.localStorage.getItem(PREFS_KEY);
  } catch (err) {
    prefsStorageOk = false; // blocked storage (some private modes, strict privacy settings)
    return { ...DEFAULT_PREFS };
  }
  if (!raw) return { ...DEFAULT_PREFS };
  try {
    return sanitizePrefs(migratePrefs(JSON.parse(raw)));
  } catch (err) {
    return { ...DEFAULT_PREFS }; // corrupt JSON: start fresh, overwrite on next save
  }
}

export function flushPrefs() {
  clearTimeout(prefsSaveTimer);
  prefsSaveTimer = null;
  if (!prefsStorageOk) return;
  try {
    window.localStorage.setItem(PREFS_KEY, JSON.stringify({ schemaVersion: PREFS_SCHEMA_VERSION, prefs }));
  } catch (err) {
    prefsStorageOk = false; // quota exceeded or storage revoked; keep working in memory
    updateStorageNote();
  }
}

export function setPref(key, value) {
  if (prefs[key] === value) return;
  prefs[key] = value;
  clearTimeout(prefsSaveTimer);
  prefsSaveTimer = setTimeout(flushPrefs, PREFS_SAVE_DEBOUNCE_MS);
}

export function resetPrefs() {
  clearTimeout(prefsSaveTimer);
  prefsSaveTimer = null;
  prefs = { ...DEFAULT_PREFS };
  if (!prefsStorageOk) return;
  try {
    window.localStorage.removeItem(PREFS_KEY);
  } catch (err) {
    prefsStorageOk = false;
    updateStorageNote();
  }
}

// --- 4c. DOC CHANGES & UNDO/REDO ---
export const HISTORY_LIMIT = 100;
export const COALESCE_WINDOW_MS = 1000;
export const undoHistory = { past: [], future: [], coalesceKey: null, lastCommitAt: 0 };

/**
 * The only way to change the design. Records undo history, updates tracked preferences and
 * re-syncs the UI from state.
 * key: consecutive commits with the same key less than COALESCE_WINDOW_MS apart merge into one
 *      undo step (typing bursts, wheel zooms). Call endCoalescing() when a gesture ends.
 * coalesceMs: pass Infinity for gestures with an explicit end (slider change, pointerup) so a
 *      pause mid-drag does not split the step.
 */
export function commitDoc(mutate, { key = null, coalesceMs = COALESCE_WINDOW_MS } = {}) {
  if (session.playback.isRecording) return false;
  const beforeJson = JSON.stringify(doc);
  const before = JSON.parse(beforeJson);
  mutate(doc);
  if (JSON.stringify(doc) === beforeJson) return false;

  const now = performance.now();
  const merges = key !== null && key === undoHistory.coalesceKey && now - undoHistory.lastCommitAt < coalesceMs;
  if (!merges) {
    undoHistory.past.push(before);
    if (undoHistory.past.length > HISTORY_LIMIT) undoHistory.past.shift();
  }
  undoHistory.future = [];
  undoHistory.coalesceKey = key;
  undoHistory.lastCommitAt = now;
  onDocChanged(before);
  return true;
}

export function endCoalescing() {
  undoHistory.coalesceKey = null;
}

export function undo() {
  if (session.playback.isRecording || !undoHistory.past.length) return;
  const before = doc;
  undoHistory.future.push(doc);
  doc = undoHistory.past.pop();
  endCoalescing();
  onDocChanged(before);
}

export function redo() {
  if (session.playback.isRecording || !undoHistory.future.length) return;
  const before = doc;
  undoHistory.past.push(doc);
  doc = undoHistory.future.pop();
  endCoalescing();
  onDocChanged(before);
}

export function onDocChanged(before) {
  if (before.aspectRatio !== doc.aspectRatio) {
    updateCanvasResolution();
    renderLayoutTemplatesUI(); // thumbnails show the current aspect ratio
    applySafeZones();
  }
  if (before.motion.duration !== doc.motion.duration) session.playback.elapsed = 0;
  // Gallery thumbnails are drawn at the current ratio, counting down to the couple's date.
  if (before.aspectRatio !== doc.aspectRatio || before.quote.weddingDate !== doc.quote.weddingDate) refreshTemplateThumbnails();
  Object.entries(DOC_TRACKED_PREFS).forEach(([key, read]) => {
    if (read(before) !== read(doc)) setPref(key, read(doc));
  });
  pruneUnusedAssets();
  doc.photos.forEach(p => ensureSceneAsset(p.assetId)); // slot cards need the sample scenes' images
  syncUIFromState();
  updateHistoryButtons();
  scheduleAutosave();
}

// Swap in a whole new design inside a commitDoc() mutator (keeps the same object identity).
export function replaceDocContents(target, next) {
  Object.keys(target).forEach(key => { delete target[key]; });
  Object.assign(target, JSON.parse(JSON.stringify(next)));
}

// Load a design with a clean history (boot-time restore: there is nothing meaningful to undo to).
export function loadDocWithoutHistory(next) {
  const before = doc;
  doc = JSON.parse(JSON.stringify(next));
  undoHistory.past = [];
  undoHistory.future = [];
  endCoalescing();
  onDocChanged(before);
}


// Boot-time initialisation of the persisted state.
export function initStore() {
  prefs = loadPrefs();
  doc = createDefaultDoc(prefs);
}

import { APP_VERSION } from '../core/config.js';
import { relativeTime } from '../core/util.js';
import { ProjectError } from './errors.js';
import { PROJECT_FORMAT, applyProject, embeddedAssetBlob, parseProject, readEmbeddedManifest, reportProjectOpened, safeImageType } from './project.js';
import { DOC_SCHEMA_VERSION } from '../model/schema.js';
import { doc, photoAssets, prefs, session, setPref, uploadedAssetIds } from '../model/store.js';
import { canvas, renderFrame } from '../render/renderer.js';
import { showToast, updateStorageNote } from '../ui/app.js';

// --- 4g. AUTOSAVE (IndexedDB) ---
// Drafts are keyed by projectId, so several editable copies opened from disk (which share one
// browser origin) never overwrite each other. Each draft = current design + thumbnail; photos
// live once in the `assets` store and are garbage-collected when no kept draft uses them.
// The undo history is never saved.
export const IDB_NAME = 'lumiere-studio';
export const IDB_VERSION = 1;
export const AUTOSAVE_DEBOUNCE_MS = 800;
export const MAX_DRAFTS = 5;
export let dbPromise = null;
export let autosaveEnabled = false; // switched on at boot once any restore question is answered
export let autosaveOk = true;
export let autosaveTimer = null;
export let persistRequested = false;
export let discardDraftId = null;          // "Start fresh": delete this draft at the first save of the new design
export const storedAssetIds = new Set();   // photo ids known to be in IndexedDB

export function openDb() {
  if (!dbPromise) {
    dbPromise = new Promise(resolve => {
      try {
        const request = indexedDB.open(IDB_NAME, IDB_VERSION);
        request.onupgradeneeded = () => {
          const db = request.result;
          if (!db.objectStoreNames.contains('drafts')) db.createObjectStore('drafts');
          if (!db.objectStoreNames.contains('assets')) db.createObjectStore('assets');
        };
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => resolve(null);
        request.onblocked = () => resolve(null);
      } catch (err) {
        resolve(null); // IndexedDB unavailable (blocked storage, some private modes)
      }
    });
  }
  return dbPromise;
}

export const idbResult = request => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});

export const idbDone = tx => new Promise((resolve, reject) => {
  tx.oncomplete = () => resolve();
  tx.onerror = tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
});

export const draftPhotoIds = record => (record && record.doc && Array.isArray(record.doc.photos)
  ? record.doc.photos.map(p => p && p.assetId).filter(id => typeof id === 'string' && !id.startsWith('sample-'))
  : []);

export function scheduleAutosave() {
  if (!autosaveEnabled || !autosaveOk) return;
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(saveDraft, AUTOSAVE_DEBOUNCE_MS);
}

// Small poster-frame JPEG for the "Welcome back" prompt. Synchronous render + copy, so the
// live preview never shows the poster frame.
export function makeThumbnail() {
  renderFrame({ poster: true });
  const thumb = document.createElement('canvas');
  thumb.width = 240;
  thumb.height = Math.round(240 * canvas.height / canvas.width);
  thumb.getContext('2d').drawImage(canvas, 0, 0, thumb.width, thumb.height);
  return new Promise(resolve => thumb.toBlob(resolve, 'image/jpeg', 0.82));
}

export async function saveDraft() {
  autosaveTimer = null;
  if (!autosaveEnabled || !autosaveOk) return;
  if (session.playback.isRecording) { scheduleAutosave(); return; } // never draw into a recording
  const db = await openDb();
  if (!db) {
    autosaveOk = false;
    updateStorageNote();
    return;
  }
  try {
    const snapshot = JSON.parse(JSON.stringify(doc));
    const projectId = session.projectId;
    const ids = uploadedAssetIds(snapshot);
    const thumbnail = await makeThumbnail();
    const newAssets = [];
    for (const id of ids) {
      const asset = photoAssets.get(id);
      if (!storedAssetIds.has(id) && asset && asset.blob) {
        // ArrayBuffers rather than Blobs: stored reliably by every browser's IndexedDB.
        newAssets.push({ id, type: safeImageType(asset.blob.type), data: await asset.blob.arrayBuffer() });
      }
    }
    const record = {
      schemaVersion: DOC_SCHEMA_VERSION,
      appVersion: APP_VERSION,
      projectId,
      updatedAt: Date.now(),
      doc: snapshot,
      thumbnail: thumbnail ? await thumbnail.arrayBuffer() : null
    };

    const tx = db.transaction(['drafts', 'assets'], 'readwrite');
    const draftStore = tx.objectStore('drafts');
    const assetStore = tx.objectStore('assets');
    draftStore.put(record, projectId);
    if (discardDraftId && discardDraftId !== projectId) draftStore.delete(discardDraftId);
    newAssets.forEach(asset => assetStore.put(asset, asset.id));

    // Keep the newest MAX_DRAFTS drafts, then drop photos that no kept draft uses.
    const keysRequest = draftStore.getAllKeys();
    const recordsRequest = draftStore.getAll(); // completes after keysRequest (same order, same keys)
    recordsRequest.onsuccess = () => {
      const drafts = keysRequest.result
        .map((key, i) => ({ key, record: recordsRequest.result[i] }))
        .sort((a, b) => (Number(b.record && b.record.updatedAt) || 0) - (Number(a.record && a.record.updatedAt) || 0));
      drafts.slice(MAX_DRAFTS).forEach(d => draftStore.delete(d.key));
      const used = new Set(drafts.slice(0, MAX_DRAFTS).flatMap(d => draftPhotoIds(d.record)));
      const assetKeys = assetStore.getAllKeys();
      assetKeys.onsuccess = () => assetKeys.result.forEach(key => { if (!used.has(key)) assetStore.delete(key); });
    };
    await idbDone(tx);

    discardDraftId = null;
    storedAssetIds.clear();
    ids.forEach(id => storedAssetIds.add(id));
    if (ids.length && !persistRequested && navigator.storage && navigator.storage.persist) {
      persistRequested = true; // ask once, so the browser doesn't evict saved photos under storage pressure
      navigator.storage.persist().catch(() => {});
    }
  } catch (err) {
    autosaveOk = false; // e.g. quota exceeded: keep working, and say so in the settings note
    updateStorageNote();
    console.warn('Autosave failed', err);
  }
}

// The draft for projectId, or (without one) the most recently edited draft.
export async function loadDraft(projectId = null) {
  const db = await openDb();
  if (!db) {
    autosaveOk = false; // IndexedDB unavailable: the settings note says so from the start
    return null;
  }
  try {
    const drafts = db.transaction('drafts', 'readonly').objectStore('drafts');
    let record;
    if (projectId) {
      record = await idbResult(drafts.get(projectId));
    } else {
      const all = await idbResult(drafts.getAll());
      record = all
        .filter(r => r && typeof r === 'object')
        .sort((a, b) => (Number(b.updatedAt) || 0) - (Number(a.updatedAt) || 0))[0];
    }
    if (!record || typeof record !== 'object') return null;

    const ids = [...new Set(draftPhotoIds(record))];
    const assetStore = db.transaction('assets', 'readonly').objectStore('assets');
    const found = await Promise.all(ids.map(id => idbResult(assetStore.get(id))));
    const assets = new Map(found
      .filter(a => a && typeof a.id === 'string' && a.data instanceof ArrayBuffer)
      .map(a => [a.id, a]));
    return { record, assets };
  } catch (err) {
    return null;
  }
}

export async function clearAllDrafts() {
  clearTimeout(autosaveTimer);
  autosaveTimer = null;
  storedAssetIds.clear();
  const db = await openDb();
  if (!db) return;
  try {
    const tx = db.transaction(['drafts', 'assets'], 'readwrite');
    tx.objectStore('drafts').clear();
    tx.objectStore('assets').clear();
    await idbDone(tx);
  } catch (err) {
    console.warn('Clearing saved designs failed', err);
  }
}

export function draftAsManifest(draft) {
  const r = draft.record;
  return {
    format: PROJECT_FORMAT,
    schemaVersion: r.schemaVersion,
    appVersion: r.appVersion,
    createdAt: new Date(Number(r.updatedAt) || 0).toISOString(),
    projectId: r.projectId,
    doc: r.doc,
    assets: [...draft.assets.values()].map(a => ({ id: a.id, type: a.type }))
  };
}


// "Welcome back" prompt. Resolves true = continue the saved design.
export function askToRestore(record, isEditableCopy) {
  const dialog = document.getElementById('restoreDialog');
  const thumb = document.getElementById('restoreThumb');
  let thumbUrl = null;
  if (record.thumbnail instanceof ArrayBuffer) {
    thumbUrl = URL.createObjectURL(new Blob([record.thumbnail], { type: 'image/jpeg' }));
    thumb.src = thumbUrl;
    thumb.classList.remove('hidden');
  }
  const names = record.doc && record.doc.quote && typeof record.doc.quote.coupleNames === 'string'
    ? record.doc.quote.coupleNames.trim().slice(0, 60) : '';
  document.getElementById('restoreTitle').textContent = isEditableCopy ? 'Continue your edits?' : 'Continue your last design?';
  document.getElementById('restoreDetail').textContent =
    `${names ? `“${names}” · ` : ''}edited ${relativeTime(Number(record.updatedAt) || Date.now())}`;
  document.getElementById('btnRestoreContinue').textContent = isEditableCopy ? 'Continue my edits' : 'Continue';
  document.getElementById('btnRestoreFresh').textContent = isEditableCopy ? 'Open the original' : 'Start fresh';
  document.getElementById('restoreNote').textContent = isEditableCopy
    ? 'Your edits to this copy are saved in this browser.'
    : 'Saved only in this browser. If you start fresh, it stays saved until you make a change.';

  return new Promise(resolve => {
    const finish = choice => {
      document.getElementById('btnRestoreContinue').onclick = null;
      document.getElementById('btnRestoreFresh').onclick = null;
      if (dialog.open) dialog.close();
      if (thumbUrl) URL.revokeObjectURL(thumbUrl);
      resolve(choice);
    };
    document.getElementById('btnRestoreContinue').onclick = () => finish(true);
    document.getElementById('btnRestoreFresh').onclick = () => finish(false);
    dialog.addEventListener('cancel', () => finish(false), { once: true }); // Escape = start fresh
    dialog.showModal();
  });
}

export async function restoreOnBoot() {
  const embedded = readEmbeddedManifest();
  let fromEmbedded = null;
  if (embedded) {
    try {
      fromEmbedded = await parseProject(embedded, embeddedAssetBlob);
    } catch (err) {
      showToast(err instanceof ProjectError ? err.message : 'This editable copy couldn’t be opened.', 'error');
    }
  }

  // An editable copy only offers ITS OWN newer edits; the website offers the most recent draft.
  const draft = prefs.autosave ? await loadDraft(fromEmbedded ? fromEmbedded.projectId : null) : null;
  const draftIsRelevant = draft && (!fromEmbedded || Number(draft.record.updatedAt) > fromEmbedded.createdAt);

  if (draftIsRelevant) {
    if (await askToRestore(draft.record, !!fromEmbedded)) {
      try {
        const parsed = await parseProject(draftAsManifest(draft), async entry => {
          const stored = draft.assets.get(entry.id);
          return stored ? new Blob([stored.data], { type: safeImageType(stored.type) }) : null;
        }, { remapIds: false });
        parsed.assets.forEach((_, id) => storedAssetIds.add(id));
        applyProject(parsed, { undoable: false });
        reportProjectOpened(parsed, 'Welcome back! Your design is just as you left it.');
        autosaveEnabled = prefs.autosave;
        return;
      } catch (err) {
        showToast('Your saved design couldn’t be restored, so a fresh one was started.', 'error');
      }
    } else if (!fromEmbedded) {
      discardDraftId = draft.record.projectId; // replaced at the first save of the new design
    }
  }

  autosaveEnabled = prefs.autosave;
  if (fromEmbedded) {
    applyProject(fromEmbedded, { undoable: false }); // also schedules an autosave of the copy
    reportProjectOpened(fromEmbedded, 'Opened your editable copy. Changes are autosaved in this browser.');
  }
}


export async function setAutosave(on) {
  setPref('autosave', on);
  if (on) {
    autosaveEnabled = true;
    autosaveOk = true;
    scheduleAutosave();
    showToast('Autosave is on. Your design and photos are kept in this browser.');
  } else {
    autosaveEnabled = false;
    await clearAllDrafts();
    showToast('Autosave is off, and saved designs were deleted from this browser.');
  }
  updateStorageNote();
}

import { APP_VERSION, SITE_URL } from '../core/config.js';
import { randomId, slugify } from '../core/util.js';
import { ProjectError } from './errors.js';
import { createZip, readZip } from './zip.js';
import { SAMPLE_PHOTO_NAMES } from '../model/defaults.js';
import { DOC_SCHEMA_VERSION, migrateDoc, sanitizeDoc } from '../model/schema.js';
import { commitDoc, doc, loadDocWithoutHistory, photoAssets, prefs, replaceDocContents, session, uploadedAssetIds } from '../model/store.js';
import { PRISTINE_HTML } from '../pristine.js';
import { showToast } from '../ui/app.js';
import { decodeImageBlob } from '../ui/controls.js';

// --- 4f. PROJECT FILES (.lumiere), EDITABLE COPIES & RESTORE ---
// A project = manifest.json ({ format, schemaVersion, appVersion, createdAt, projectId, title,
// doc, assets: [{ id, type, path | dataUrl }] }) + the original photo files.
export const PROJECT_FORMAT = 'lumiere-project';
export const PROJECT_MAX_BYTES = 300 * 1024 * 1024;
export const MIME_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif', 'image/avif': 'avif', 'image/heic': 'heic', 'image/heif': 'heif' };


export const safeImageType = type => (typeof type === 'string' && /^image\/[a-z0-9.+-]{1,40}$/.test(type) ? type : 'application/octet-stream');

export function projectTitle(d = doc) {
  return d.quote.coupleNames.trim() || 'Lumière design';
}

// ASCII file-name stem from the couple names ("Aarav & Diya" -> "aarav-and-diya").
export function fileSlug() {
  return slugify(projectTitle());
}

export function buildManifest() {
  const assets = uploadedAssetIds().map(id => {
    const type = safeImageType(photoAssets.get(id).blob.type);
    return { id, type, path: `photos/${id}.${MIME_EXTENSIONS[type] || 'bin'}` };
  });
  return {
    format: PROJECT_FORMAT,
    schemaVersion: DOC_SCHEMA_VERSION,
    appVersion: APP_VERSION,
    createdAt: new Date().toISOString(),
    projectId: session.projectId,
    title: projectTitle(),
    doc: JSON.parse(JSON.stringify(doc)),
    assets
  };
}

export async function buildProjectZip() {
  const manifest = buildManifest();
  const encoder = new TextEncoder();
  const files = [{ name: 'manifest.json', data: encoder.encode(JSON.stringify(manifest, null, 2)) }];
  for (const asset of manifest.assets) {
    files.push({ name: asset.path, data: new Uint8Array(await photoAssets.get(asset.id).blob.arrayBuffer()) });
  }
  files.push({
    name: 'README.txt',
    data: encoder.encode(`Lumière Studio project: “${manifest.title}”.\nOpen it at ${SITE_URL} (Save → Open a project), or drop it onto the canvas.\nphotos/ holds your original photos, untouched.\n`)
  });
  return createZip(files);
}

/**
 * Validates a manifest and decodes its photos. resolveAssetBlob(entry) -> Promise<Blob|null>.
 * remapIds: give photos fresh asset ids (imports), or keep them (autosave restore).
 * -> { doc, assets: Map, problems, newer, appVersion, projectId, createdAt }
 */
export async function parseProject(manifest, resolveAssetBlob, { remapIds = true } = {}) {
  if (!manifest || typeof manifest !== 'object' || manifest.format !== PROJECT_FORMAT) {
    throw new ProjectError('This file isn’t a Lumière Studio project (.lumiere).');
  }
  const version = Number(manifest.schemaVersion);
  if (!Number.isInteger(version) || version < 1) throw new ProjectError('This project file is damaged (unknown version).');

  const { doc: clean, issues } = sanitizeDoc(migrateDoc(manifest.doc, version), prefs);
  let problems = issues;
  const entries = Array.isArray(manifest.assets) ? manifest.assets.filter(a => a && typeof a === 'object') : [];
  const assets = new Map();
  const idMap = new Map();

  for (const photo of clean.photos) {
    const oldId = photo.assetId;
    if (oldId.startsWith('sample-') || idMap.has(oldId)) continue;
    const entry = entries.find(a => a.id === oldId);
    let decoded = null;
    try {
      const blob = entry ? await resolveAssetBlob(entry) : null;
      decoded = blob ? await decodeImageBlob(blob, { quiet: true }) : null;
    } catch (err) {
      if (err instanceof ProjectError) throw err;
    }
    if (!decoded) {
      idMap.set(oldId, null);
      problems++;
      continue;
    }
    const newId = remapIds ? `photo-${randomId()}` : oldId;
    idMap.set(oldId, newId);
    assets.set(newId, decoded);
  }

  clean.photos = clean.photos.map((p, i) => {
    if (p.assetId.startsWith('sample-')) return p;
    const id = idMap.get(p.assetId);
    return id ? { ...p, assetId: id } : { assetId: `sample-${i}`, name: SAMPLE_PHOTO_NAMES[i], scale: 1, panX: 0, panY: 0 };
  });

  return {
    doc: clean,
    assets,
    problems,
    newer: version > DOC_SCHEMA_VERSION,
    appVersion: typeof manifest.appVersion === 'string' && /^\d+\.\d+\.\d+$/.test(manifest.appVersion) ? manifest.appVersion : '?',
    projectId: typeof manifest.projectId === 'string' && /^[A-Za-z0-9-]{1,64}$/.test(manifest.projectId) ? manifest.projectId : randomId(),
    createdAt: Date.parse(manifest.createdAt) || 0
  };
}

export function applyProject(parsed, { undoable }) {
  parsed.assets.forEach((asset, id) => photoAssets.set(id, asset));
  session.projectId = parsed.projectId;
  session.playback.elapsed = 0;
  session.fontBeforeBengaliPreset = null;
  if (undoable) commitDoc(d => replaceDocContents(d, parsed.doc));
  else loadDocWithoutHistory(parsed.doc);
}

export function reportProjectOpened(parsed, successMessage) {
  const title = projectTitle(parsed.doc);
  if (parsed.newer) {
    showToast(`Opened “${title}”. It was made with a newer Lumière Studio (v${parsed.appVersion}), so some settings may not have loaded.`, 'error');
  } else if (parsed.problems) {
    showToast(`Opened “${title}”, but ${parsed.problems} part${parsed.problems === 1 ? '' : 's'} couldn’t be read and ${parsed.problems === 1 ? 'was' : 'were'} reset.`, 'error');
  } else {
    showToast(successMessage);
  }
}

export async function zipAssetBlob(zip, entry) {
  if (typeof entry.path !== 'string' || !/^photos\/[A-Za-z0-9._-]{1,120}$/.test(entry.path)) return null;
  const bytes = await zip.read(entry.path);
  return bytes ? new Blob([bytes], { type: safeImageType(entry.type) }) : null;
}

export async function importProjectFile(file) {
  if (session.playback.isRecording) return;
  try {
    if (file.size > PROJECT_MAX_BYTES) throw new ProjectError('This project file is too large to open.');
    const zip = readZip(await file.arrayBuffer());
    const raw = await zip.read('manifest.json');
    if (!raw) throw new ProjectError('This file isn’t a Lumière Studio project (.lumiere).');
    let manifest;
    try {
      manifest = JSON.parse(new TextDecoder().decode(raw));
    } catch (err) {
      throw new ProjectError('This project file is damaged (its settings can’t be read).');
    }
    const parsed = await parseProject(manifest, entry => zipAssetBlob(zip, entry));
    applyProject(parsed, { undoable: true });
    reportProjectOpened(parsed, `Opened “${projectTitle()}”. Press Undo (Ctrl+Z) to go back.`);
  } catch (err) {
    if (!(err instanceof ProjectError)) console.warn('Project import failed', err);
    showToast(err instanceof ProjectError ? err.message : `Couldn’t open “${file.name}”. It may be damaged.`, 'error');
  }
}

// Editable copies carry their project in <script type="application/json" id="lumiere-embedded-project">.
export function readEmbeddedManifest() {
  const el = document.getElementById('lumiere-embedded-project');
  if (!el) return null;
  try {
    return JSON.parse(el.textContent);
  } catch (err) {
    return {}; // fails format check in parseProject with a friendly message
  }
}

// Decoded by hand rather than fetch(dataUrl), so the CSP can keep connect-src 'none'.
export async function embeddedAssetBlob(entry) {
  const match = typeof entry.dataUrl === 'string' && /^data:image\/[a-z0-9.+-]{1,40};base64,([A-Za-z0-9+/=]+)$/.exec(entry.dataUrl);
  if (!match) return null;
  const binary = atob(match[1]);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: safeImageType(entry.type) });
}

export function blobToDataUrl(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

// A single self-contained HTML file: this app (the built page is already one file with its CSS
// and JS inline) + the current design and photos. Works offline; fonts fall back without a connection.
export async function buildEditableHtml() {
  const manifest = buildManifest();
  for (const entry of manifest.assets) {
    entry.dataUrl = await blobToDataUrl(photoAssets.get(entry.id).blob);
    delete entry.path;
  }
  const page = new DOMParser().parseFromString(PRISTINE_HTML, 'text/html');
  // Drop the project this page was itself opened with (and v0.3 offline-CSS blocks, if present).
  page.querySelectorAll('#lumiere-embedded-project, #lumiere-archive-banner, style[data-offline-tailwind]').forEach(el => el.remove());

  const data = page.createElement('script');
  data.type = 'application/json';
  data.id = 'lumiere-embedded-project';
  data.textContent = JSON.stringify(manifest).replace(/</g, '\\u003c'); // can't close the <script> early
  page.head.appendChild(data);
  return `<!DOCTYPE html>\n${page.documentElement.outerHTML}`;
}

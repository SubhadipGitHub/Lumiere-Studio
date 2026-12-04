// The Templates tab: a searchable grid of 50 ready-made designs, a preview dialog that plays the
// template with the couple's own photos, and one-click (undoable) apply.
//
// Thumbnails are real renders (drawDesignScaled), drawn a few at a time so the page stays
// responsive, and cached per template + aspect ratio + wedding date.
import { escapeHtml } from '../core/util.js';
import { FILTER_PRESETS, LAYOUT_TEMPLATES } from '../data/catalog.js';
import { layerEffectById } from '../packs/index.js';
import { GALLERY_CATEGORIES, GALLERY_CATEGORY_HINTS, GALLERY_TEMPLATES, filterTemplates, hasPersonalNames, isUploadedPhoto, templateById, templateDoc } from '../model/templates.js';
import { commitDoc, doc, replaceDocContents, session } from '../model/store.js';
import { drawDesignScaled } from '../render/renderer.js';
import { loadScenes } from '../render/scenes.js';
import { canvasSizeFor } from '../render/sizes.js';
import { renderToCanvas } from '../render/stage.js';
import { showToast } from './app.js';
import { SELECT_STYLES, applySelection, describeDesign } from './controls.js';

const THUMB_SCALE = 0.3;   // 324 x 576 for a reel: sharp on a ~140 px card at 2x
const PREVIEW_SCALE = 0.5; // the preview dialog canvas
const ASPECT_CLASSES = { '9:16': 'aspect-[9/16]', '4:5': 'aspect-[4/5]', '1:1': 'aspect-square' };

const FONT_LABELS = {
  "'Cormorant Garamond', serif": 'Cormorant Editorial',
  "'Playfair Display', serif": 'Playfair Classic',
  "'Great Vibes', cursive": 'Great Vibes Script',
  "'Pinyon Script', cursive": 'Pinyon Calligraphy',
  "'Cinzel', serif": 'Cinzel Royal Serif',
  "'Noto Serif Bengali', serif": 'Noto Serif Bengali',
  "'Plus Jakarta Sans', sans-serif": 'Modern Minimal Sans'
};
const PARTICLE_LABELS = {
  sparkles: 'Golden dust sparkles', stars: 'Star twinkles', glitter: 'Champagne glitter', fireflies: 'Firefly orbs',
  petals: 'Rose petals', fairylights: 'Fairy-light bokeh', hearts: 'Stardust & hearts', none: 'No particles'
};
// Names for the frame colours templates use (others show as "Custom colour").
const FRAME_NAMES = {
  '#F6E4E1': 'Blush Paper', '#C9A27E': 'Kraft Brown', '#FBF5EA': 'Diary Paper', '#F3E9DC': 'Faded Cream',
  '#C94458': 'Rose Pink', '#1E2A5A': 'Midnight Blue', '#7A1426': 'Velvet Red', '#E9D8BE': 'Kraft Paper',
  '#1C1917': 'Editorial Charcoal', '#FAF7F2': 'Warm Cream', '#FFFFFF': 'Pure White', '#D4AF37': 'Champagne Gold',
  '#E8CFC9': 'Rose Blush', transparent: 'Blurred photo matte', '#0F1E3A': 'Midnight Navy', '#5B1A2A': 'Wedding Maroon',
  '#2F4A3A': 'Mehendi Green', '#F2B33D': 'Haldi Yellow', '#2A1B3D': 'Night Plum', '#3D2B1F': 'Film Brown',
  '#F3E2C7': 'Parchment', '#2C3531': 'Forest Slate'
};
const MOTION_LABELS = {
  'cinematic-mix': 'Alternating zooms', 'slow-zoom-in': 'Slow push-in', 'slow-zoom-out': 'Gentle pull-out', 'gentle-pan': 'Dreamy drift'
};

export const currentTemplateList = () => filterTemplates(GALLERY_TEMPLATES, session.templateCategory, session.templateQuery);
const galleryVisible = () => session.activeTab === 'templates';
const layoutOf = tpl => LAYOUT_TEMPLATES.find(l => l.id === templateDoc(tpl).layoutId) || LAYOUT_TEMPLATES[0];

// --- Grid ---

// One pill per category that has templates (built-in categories, then one per enabled pack).
function renderCategoryPills() {
  const group = document.getElementById('templateCategoryPills');
  group.querySelectorAll('.tcat-btn').forEach(b => b.remove());
  GALLERY_CATEGORIES.forEach(cat => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.cat = cat;
    btn.className = 'tcat-btn px-2.5 py-1 rounded-full text-xs font-medium bg-sand text-warmGray hover:text-charcoal';
    btn.innerHTML = `${escapeHtml(cat)} <span data-count class="opacity-70"></span>`;
    group.appendChild(btn);
  });
  if (!GALLERY_CATEGORIES.includes(session.templateCategory)) session.templateCategory = 'All';
}

export function renderTemplateGalleryUI() {
  if (!document.querySelector('.tcat-btn')) renderCategoryPills();
  const grid = document.getElementById('templateGrid');
  const list = currentTemplateList();
  const query = session.templateQuery.trim();

  document.querySelectorAll('.tcat-btn').forEach(btn => {
    btn.querySelector('[data-count]').textContent = String(filterTemplates(GALLERY_TEMPLATES, btn.dataset.cat, session.templateQuery).length);
  });
  applySelection('.tcat-btn', 'cat', session.templateCategory, SELECT_STYLES.pill);
  document.getElementById('templateCount').textContent = list.length
    ? `${list.length} template${list.length === 1 ? '' : 's'}${query ? ` matching “${query}”` : ''} · tap one to preview`
    : `No templates match “${query}”. Try “gold”, “beach”, “haldi” or “Bengali”.`;

  const aspect = ASPECT_CLASSES[doc.aspectRatio] || ASPECT_CLASSES['9:16'];
  grid.innerHTML = '';
  list.forEach(tpl => {
    const slots = layoutOf(tpl).slotsCount;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.template = tpl.id;
    btn.className = 'tpl-card group relative text-left text-xs rounded-2xl border border-stone-200 bg-white p-1.5 transition hover:border-champagne/60 hover:shadow-md';
    btn.setAttribute('aria-label', `Preview the “${tpl.name}” template (${tpl.category}, ${slots} photo${slots === 1 ? '' : 's'})`);
    btn.innerHTML = `
      <span class="block ${aspect} overflow-hidden rounded-xl bg-stone-200 animate-pulse">
        <img alt="" class="w-full h-full object-cover opacity-0 transition duration-300 group-hover:scale-[1.04]" />
      </span>
      <span data-applied class="${session.lastTemplateId === tpl.id ? '' : 'hidden '}absolute top-2.5 left-2.5 px-1.5 py-0.5 rounded-full bg-charcoal/85 text-cream text-[11px] font-semibold">✓ Applied</span>
      <span class="block px-1 pt-1.5 text-xs font-bold text-charcoal leading-tight line-clamp-2">${escapeHtml(tpl.name)}</span>
      <span class="block px-1 pb-0.5 text-[11px] text-warmGray leading-snug">${escapeHtml(tpl.category)} · ${slots} photo${slots === 1 ? '' : 's'}</span>
    `;
    btn.addEventListener('click', () => openTemplatePreview(tpl.id, btn));
    grid.appendChild(btn);
  });
  queueThumbnails();
}

// The ratio or the wedding date changed: thumbnails are redrawn when the gallery is next on screen.
export function refreshTemplateThumbnails() {
  const grid = document.getElementById('templateGrid');
  if (grid && grid.childElementCount) renderTemplateGalleryUI();
}

// The Templates tab was opened.
export function showTemplateGallery() {
  if (!document.getElementById('templateGrid').childElementCount) renderTemplateGalleryUI();
  else queueThumbnails();
}

function markAppliedCard() {
  document.querySelectorAll('#templateGrid [data-template]').forEach(card => {
    card.querySelector('[data-applied]').classList.toggle('hidden', card.dataset.template !== session.lastTemplateId);
  });
}

// --- Thumbnails (progressive) ---

const thumbCache = new Map(); // key -> JPEG data URL
let thumbQueue = [];
let thumbTimer = null;

const thumbKey = tpl => `${tpl.id}|${doc.aspectRatio}|${doc.quote.weddingDate}`;
// Gallery thumbnails always show the template's own sample scenes.
const thumbDesign = tpl => templateDoc(tpl, { aspectRatio: doc.aspectRatio, weddingDate: doc.quote.weddingDate });

function setThumb(img, key) {
  img.src = thumbCache.get(key);
  img.dataset.key = key;
  img.classList.remove('opacity-0');
  img.parentElement.classList.remove('animate-pulse', 'bg-stone-200');
}

function queueThumbnails() {
  thumbQueue = [];
  if (!galleryVisible()) return;
  document.querySelectorAll('#templateGrid [data-template]').forEach(card => {
    const tpl = templateById(card.dataset.template);
    const img = card.querySelector('img');
    const key = thumbKey(tpl);
    if (img.dataset.key === key) return;
    if (thumbCache.has(key)) setThumb(img, key);
    else thumbQueue.push({ tpl, img, key });
  });
  if (thumbQueue.length && !thumbTimer) thumbTimer = setTimeout(pumpThumbnails, 0);
}

// Renders thumbnails for ~30 ms at a time, then yields to the page.
export async function pumpThumbnails() {
  const started = performance.now();
  while (thumbQueue.length && performance.now() - started < 30) {
    const { tpl, img, key } = thumbQueue.shift();
    if (!thumbCache.has(key)) {
      await loadScenes(tpl.scenes);
      const canvas = renderToCanvas(thumbDesign(tpl), 0, { poster: true, scale: THUMB_SCALE });
      thumbCache.set(key, canvas.toDataURL('image/jpeg', 0.85));
    }
    if (img.isConnected) setThumb(img, key);
  }
  thumbTimer = thumbQueue.length ? setTimeout(pumpThumbnails, 16) : null;
}

// --- Preview dialog ---

const preview = { id: null, ratio: '9:16', keepNames: false, design: null, raf: 0, start: 0, opener: null };
const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function previewDesign(tpl) {
  const keep = preview.keepNames && hasPersonalNames(doc.quote);
  return templateDoc(tpl, {
    aspectRatio: preview.ratio,
    photos: doc.photos,
    weddingDate: doc.quote.weddingDate,
    coupleNames: keep ? doc.quote.coupleNames : null
  });
}

export async function openTemplatePreview(id, opener = null) {
  const tpl = templateById(id);
  if (!tpl || session.playback.isRecording) return;
  const dialog = document.getElementById('templateDialog');
  preview.id = id;
  preview.start = 0;
  const opening = !dialog.open;
  if (opening) {
    preview.ratio = doc.aspectRatio;
    preview.keepNames = hasPersonalNames(doc.quote);
    preview.opener = opener;
    session.templatePreviewOpen = true;
    if (typeof dialog.showModal === 'function') dialog.showModal();
    else dialog.setAttribute('open', '');
    document.getElementById('btnTemplateApply').focus();
  }
  updateTemplatePreview();
  await loadScenes(tpl.scenes);
  if (preview.id === id && dialog.open) updateTemplatePreview(); // repaint once the sample art is decoded
}

export function updateTemplatePreview() {
  const tpl = templateById(preview.id);
  if (!tpl) return;
  const list = currentTemplateList();
  const index = list.findIndex(t => t.id === tpl.id);
  const design = previewDesign(tpl);
  const layout = LAYOUT_TEMPLATES.find(l => l.id === design.layoutId);
  const filter = FILTER_PRESETS.find(f => f.id === design.effects.filterId);
  const used = design.photos.slice(0, layout.slotsCount);
  const own = used.filter(isUploadedPhoto).length;

  document.getElementById('templateDialogCategory').textContent = tpl.category;
  document.getElementById('templateDialogTitle').textContent = tpl.name;
  document.getElementById('templateDialogPosition').textContent = index >= 0 ? `${index + 1} of ${list.length}` : '';
  const frame = design.frameColor;
  const swatch = frame === 'transparent'
    ? ''
    : `<span class="inline-block w-3 h-3 rounded-full border border-stone-300 align-[-1px] mr-1" style="background:${escapeHtml(frame)}"></span>`;
  // [label, text, wide?, html prefix]
  const details = [
    ['Layout', `${layout.name} · ${layout.slotsCount} photo${layout.slotsCount === 1 ? '' : 's'}`, true],
    ['Typeface', FONT_LABELS[design.quote.fontFamily] || 'Custom'],
    ['Sparkles', PARTICLE_LABELS[design.effects.particleType]],
    ['Colour grade', filter ? filter.name : 'Original'],
    ['Frame', FRAME_NAMES[frame] || 'Custom colour', false, swatch],
    ['Motion', `${design.motion.duration}s · ${MOTION_LABELS[design.motion.style]}${design.motion.loop ? ' · seamless loop' : ''}`, true]
  ];
  const layer = layerEffectById(design.effects.layerEffect);
  if (layer) details.splice(1, 0, ['Layer effect', `${layer.name} (${layer.kind})`, true]);
  document.getElementById('templateDialogDetails').innerHTML = details.map(([k, v, wide, prefix = '']) => `
    <div class="${wide ? 'col-span-2 ' : ''}rounded-xl bg-cream border border-stone-200/80 px-2.5 py-1.5 min-w-0">
      <dt class="text-[11px] uppercase tracking-wider font-bold text-warmGray">${escapeHtml(k)}</dt>
      <dd class="text-xs font-semibold text-charcoal truncate">${prefix}${escapeHtml(v)}</dd>
    </div>`).join('');

  applySelection('.tpl-ratio-btn', 'ratio', preview.ratio, SELECT_STYLES.option);
  const showKeep = hasPersonalNames(doc.quote);
  document.getElementById('templateKeepNamesRow').classList.toggle('hidden', !showKeep);
  document.getElementById('templateKeepNames').checked = preview.keepNames;
  document.getElementById('templateKeepNamesValue').textContent = showKeep ? doc.quote.coupleNames.trim() : '';
  const photoNote = own
    ? `Your ${own} photo${own === 1 ? ' stays' : 's stay'} in place${own < used.length ? '; the other slots show sample art until you upload' : ''}.`
    : 'Shown with sample art: upload your photos in the Photos tab and they drop straight in.';
  document.getElementById('templateDialogHint').textContent = `${GALLERY_CATEGORY_HINTS[tpl.category] || ''} ${photoNote} You can change everything afterwards, and Undo brings back your current design.`;

  const canvas = document.getElementById('templatePreviewCanvas');
  const { w, h } = canvasSizeFor(design.aspectRatio);
  const cw = Math.round(w * PREVIEW_SCALE);
  const ch = Math.round(h * PREVIEW_SCALE);
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }
  canvas.setAttribute('aria-label', `Template preview. ${describeDesign(design)}`);
  preview.design = design;
  // Draw now (a resized canvas is blank until its next frame), then keep animating.
  if (reducedMotion()) {
    drawDesignScaled(canvas, design, 0, { poster: true });
  } else {
    drawPreviewFrame(performance.now());
    if (!preview.raf) preview.raf = requestAnimationFrame(previewTick);
  }
}

function drawPreviewFrame(now) {
  if (!preview.start) preview.start = now;
  const t = ((now - preview.start) / 1000) % preview.design.motion.duration;
  drawDesignScaled(document.getElementById('templatePreviewCanvas'), preview.design, t);
}

function previewTick(ts) {
  const dialog = document.getElementById('templateDialog');
  if (!dialog.open || !preview.design) {
    preview.raf = 0;
    return;
  }
  drawPreviewFrame(ts);
  preview.raf = requestAnimationFrame(previewTick);
}

function stepTemplate(delta) {
  const list = currentTemplateList().length ? currentTemplateList() : GALLERY_TEMPLATES;
  const at = list.findIndex(t => t.id === preview.id);
  const next = list[((at < 0 ? 0 : at + delta) + list.length) % list.length];
  openTemplatePreview(next.id);
}

function onPreviewClosed() {
  session.templatePreviewOpen = false;
  if (preview.raf) cancelAnimationFrame(preview.raf);
  preview.raf = 0;
  preview.design = null;
  // Back to the card of the template last shown (it may differ from the one that opened the dialog).
  const card = document.querySelector(`#templateGrid [data-template="${CSS.escape(preview.id || '')}"]`) || preview.opener;
  if (card && card.isConnected) card.focus();
}

/**
 * Applies a template as ONE undoable step. Uploaded photos keep their slots and framing; the other
 * slots get the template's sample scenes. The wedding date is kept, and so are the couple's own
 * names when keepNames is set.
 */
export async function applyTemplate(id, { aspectRatio = doc.aspectRatio, keepNames = hasPersonalNames(doc.quote) } = {}) {
  const tpl = templateById(id);
  if (!tpl || session.playback.isRecording) return false;
  await loadScenes(tpl.scenes); // the very next frame shows the sample art
  const keep = keepNames && hasPersonalNames(doc.quote);
  const next = templateDoc(tpl, {
    aspectRatio,
    photos: doc.photos,
    weddingDate: doc.quote.weddingDate,
    coupleNames: keep ? doc.quote.coupleNames : null
  });
  const changed = commitDoc(d => replaceDocContents(d, next));
  session.fontBeforeBengaliPreset = null;
  session.playback.elapsed = 0;
  session.lastTemplateId = id;
  markAppliedCard();
  showToast(changed
    ? `Applied “${tpl.name}”. Undo (Ctrl+Z) brings back your previous design.`
    : `“${tpl.name}” is already your design.`);
  return changed;
}

export function bindTemplateEvents() {
  const search = document.getElementById('templateSearch');
  search.addEventListener('input', () => {
    session.templateQuery = search.value;
    renderTemplateGalleryUI();
  });
  // Pills are generated (one per enabled pack), so listen on their group.
  document.getElementById('templateCategoryPills').addEventListener('click', (e) => {
    const btn = e.target.closest('.tcat-btn');
    if (!btn) return;
    session.templateCategory = btn.dataset.cat;
    renderTemplateGalleryUI();
  });

  const dialog = document.getElementById('templateDialog');
  dialog.addEventListener('close', onPreviewClosed);
  dialog.addEventListener('click', (e) => { if (e.target === dialog) dialog.close(); });
  dialog.addEventListener('keydown', (e) => {
    if (e.target.matches('input, select, textarea')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      stepTemplate(e.key === 'ArrowRight' ? 1 : -1);
    }
  });
  document.getElementById('btnTemplatePrev').addEventListener('click', () => stepTemplate(-1));
  document.getElementById('btnTemplateNext').addEventListener('click', () => stepTemplate(1));
  document.querySelectorAll('.tpl-ratio-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      preview.ratio = btn.dataset.ratio;
      preview.start = 0;
      updateTemplatePreview();
    });
  });
  document.getElementById('templateKeepNames').addEventListener('change', (e) => {
    preview.keepNames = e.target.checked;
    updateTemplatePreview();
  });
  document.getElementById('btnTemplateCancel').addEventListener('click', () => dialog.close());
  document.getElementById('btnTemplateApply').addEventListener('click', async () => {
    const id = preview.id;
    const options = { aspectRatio: preview.ratio, keepNames: preview.keepNames };
    dialog.close();
    await applyTemplate(id, options);
  });
}

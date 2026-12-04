import { escapeHtml } from '../core/util.js';
import { FILTER_PRESETS, LAYOUT_TEMPLATES, QUOTE_PRESETS } from '../data/catalog.js';
import { SLIDER_BINDINGS, TEXT_FIELDS } from '../model/sliders.js';
import { addPhotoAsset, commitDoc, doc, photoAssets, session } from '../model/store.js';
import { canvas, syncTimelineUI } from '../render/stage.js';
import { layoutThumbnailSvg } from '../render/thumbnail.js';
import { daysUntil, fillCountdown, localIsoDate, toNumerals } from '../model/countdown.js';
import { showToast } from './app.js';
import { LAYER_EFFECTS, layerEffectById } from '../packs/index.js';

// --- 9. UI: RENDERED FROM STATE ---
//
// Handlers never toggle classes or write values into controls. They call commitDoc() (design)
// or change session/prefs, and syncUIFromState() / syncSessionUI() repaint every control.

// Selected / unselected class sets for each control group.
// One selected style for every option group: a 2 px charcoal outline (1 px border + 1 px ring, so
// nothing shifts) on a cream fill. Swatches get the same ring, offset so the colour stays visible.
// Tabs and the quote-category pills are navigation/filters and keep their own styles.
const OPTION = {
  on: ['border-charcoal', 'ring-1', 'ring-charcoal', 'bg-cream', 'text-charcoal'],
  off: ['border-stone-200', 'bg-white', 'text-warmGray', 'hover:border-stone-300']
};
const SWATCH = { on: ['ring-2', 'ring-charcoal', 'ring-offset-2'], off: [] };

export const SELECT_STYLES = {
  tab: { on: ['bg-white', 'text-charcoal', 'shadow-sm', 'border', 'border-stone-200/80', 'font-semibold'], off: ['text-warmGray', 'font-medium'], aria: 'aria-selected' },
  pill: { on: ['bg-charcoal', 'text-cream', 'font-bold'], off: ['bg-sand', 'text-warmGray', 'font-medium'] },
  option: OPTION,
  swatch: SWATCH
};

export function applySelection(selector, dataKey, value, style) {
  document.querySelectorAll(selector).forEach(el => {
    const on = el.dataset[dataKey] === String(value);
    style.on.forEach(c => el.classList.toggle(c, on));
    style.off.forEach(c => el.classList.toggle(c, !on));
    el.setAttribute(style.aria || 'aria-pressed', String(on));
  });
}



// Writes only when the value differs, so the caret isn't disturbed while typing.
export function setControlValue(el, value) {
  if (el.type === 'checkbox') {
    if (el.checked !== value) el.checked = value;
  } else if (el.value !== String(value)) {
    el.value = value;
  }
}

export function syncFormFromState() {
  Object.entries(TEXT_FIELDS).forEach(([id, field]) => setControlValue(document.getElementById(id), doc.quote[field]));
  setControlValue(document.getElementById('fontFamilySelect'), doc.quote.fontFamily);
  setControlValue(document.getElementById('textBackdropSelect'), doc.quote.backdropStyle);
  setControlValue(document.getElementById('textFadeToggle'), doc.motion.textFade);
  setControlValue(document.getElementById('loopToggle'), doc.motion.loop);
  setControlValue(document.getElementById('weddingDateInput'), doc.quote.weddingDate);
  setControlValue(document.getElementById('numeralsSelect'), doc.quote.numerals);
  const q = doc.quote;
  const left = q.weddingDate ? daysUntil(q.weddingDate, localIsoDate()) : null;
  document.getElementById('countdownBadge').textContent = left === null
    ? 'Set a date to start'
    : left === 0 ? 'It’s the day! ❤' : `${toNumerals(left, q.numerals)} day${left === 1 ? '' : 's'} to go`;
  // A seamless loop keeps the quote on screen, so the fade-in setting has no effect then.
  document.getElementById('textFadeToggle').disabled = doc.motion.loop;
  SLIDER_BINDINGS.forEach(binding => {
    const value = Math.round(binding.get(doc));
    const slider = document.getElementById(binding.id);
    setControlValue(slider, value);
    slider.setAttribute('aria-valuetext', binding.fmt(value)); // "12%", not "12"
    document.getElementById(binding.label).textContent = binding.fmt(value);
  });
}

export function syncUIFromState() {
  syncFormFromState();
  const { option, swatch } = SELECT_STYLES;
  applySelection('.ratio-btn', 'ratio', doc.aspectRatio, option);
  applySelection('#layoutTemplateSelector button', 'layout', doc.layoutId, option);
  applySelection('.particle-btn', 'particle', doc.effects.particleType, option);
  applySelection('.tint-btn', 'tint', doc.effects.sparkleTint, option);
  applySelection('#filterPresetSelector button', 'filter', doc.effects.filterId, option);
  syncLayerEffectControls();
  applySelection('.dur-btn', 'dur', doc.motion.duration, option);
  applySelection('.motion-btn', 'motion', doc.motion.style, option);
  syncColorChoice('frame', doc.frameColor);
  syncColorChoice('text', doc.quote.color);
  syncPhotoSlotControls();
  syncTimelineUI();
  canvas.setAttribute('aria-label', describeDesign(doc));
}

// A colour is either one of the swatches or custom (then the rainbow "custom" swatch is ringed
// and its picker shows the value).
function syncColorChoice(kind, value) {
  applySelection(`#${kind}ColorSwatches button[data-color]`, 'color', value, SELECT_STYLES.swatch);
  const isSwatch = !!document.querySelector(`#${kind}ColorSwatches button[data-color="${CSS.escape(value)}"]`);
  const custom = document.querySelector(`[data-custom-swatch="${kind}"]`);
  SELECT_STYLES.swatch.on.forEach(c => custom.classList.toggle(c, !isSwatch));
  const input = document.getElementById(`${kind}ColorCustom`);
  if (/^#[0-9A-F]{6}$/i.test(value) && input.value.toLowerCase() !== value.toLowerCase()) input.value = value.toLowerCase();
}

// Text alternative for the preview canvas, kept current as the design changes.
export function describeDesign(d) {
  const layout = LAYOUT_TEMPLATES.find(t => t.id === d.layoutId);
  const photos = d.photos.slice(0, layout ? layout.slotsCount : 1);
  const uploaded = photos.filter(p => !p.assetId.startsWith('sample-')).length;
  const words = [d.quote.eyebrow, d.quote.headline, d.quote.coupleNames, d.quote.subcaption]
    .map(s => fillCountdown(s, d.quote).trim()).filter(Boolean).join(' · ');
  const layer = layerEffectById(d.effects.layerEffect);
  return `Design preview, ${d.aspectRatio}: ${layout ? layout.name : 'collage'} with ${photos.length} photo panel${photos.length === 1 ? '' : 's'} (${uploaded} uploaded)${layer ? `, ${layer.name} effect` : ''}${words ? `. Text: ${words}` : ''}.`;
}

export function syncSessionUI() {
  applySelection('.tab-btn', 'tab', session.activeTab, SELECT_STYLES.tab);
  // Roving tabindex: Tab reaches only the selected tab; arrow keys move between tabs.
  document.querySelectorAll('.tab-btn').forEach(tab => { tab.tabIndex = tab.dataset.tab === session.activeTab ? 0 : -1; });
  document.querySelectorAll('.tab-panel').forEach(panel => {
    panel.classList.toggle('hidden', panel.id !== `panel-${session.activeTab}`);
  });
  applySelection('.qcat-btn', 'cat', session.quoteCategory, SELECT_STYLES.pill);
}

export function currentTemplate() {
  return LAYOUT_TEMPLATES.find(t => t.id === doc.layoutId) || LAYOUT_TEMPLATES[0];
}

// --- 9a. PHOTO SLOT CARDS ---

export const formatSlotValue = (prop, sliderValue) => (prop === 'scale' ? `${(sliderValue / 100).toFixed(2)}x` : `${sliderValue}%`);

// Cards are rebuilt only when the slot structure changes (layout, photo or name). Otherwise
// values are updated in place, so a slider being dragged is never replaced mid-drag.
export function photoSlotSignature() {
  const template = currentTemplate();
  return [template.id, ...doc.photos.slice(0, template.slotsCount).map(p => `${p.assetId}:${p.name}`)].join('|');
}

export function renderPhotoSlotControls() {
  const container = document.getElementById('photoSlotsContainer');
  const template = currentTemplate();
  document.getElementById('activeSlotsLabel').textContent = `Active Layout Slots (${template.slotsCount})`;

  const sliderMarkup = (i, prop, label, min, max) => {
    const value = Math.round(doc.photos[i][prop] * 100);
    return `
      <div>
        <div class="flex justify-between text-xs text-warmGray mb-1">
          <span>${label}</span>
          <span id="slot-${i}-${prop}-val">${formatSlotValue(prop, value)}</span>
        </div>
        <input type="range" min="${min}" max="${max}" value="${value}" data-slot="${i}" data-prop="${prop}" aria-label="Slot ${i + 1} ${label}" class="slot-slider w-full" />
      </div>`;
  };

  container.innerHTML = '';
  for (let i = 0; i < template.slotsCount; i++) {
    const p = doc.photos[i];
    const asset = photoAssets.get(p.assetId);
    const img = asset && asset.img;
    const card = document.createElement('div');
    card.className = 'bg-cream border border-stone-200/90 rounded-2xl p-3.5 space-y-3 transition hover:border-champagne/50';
    card.innerHTML = `
      <div class="flex items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-0">
          <img src="${escapeHtml(img ? img.src : '')}" alt="Slot ${i + 1}" class="w-12 h-12 rounded-xl object-cover border border-stone-300 bg-stone-200 shrink-0" />
          <div class="min-w-0">
            <div class="text-xs font-bold text-charcoal truncate">Slot ${i + 1}: ${escapeHtml(p.name)}</div>
            <div class="text-[11px] text-warmGray">Original photo untouched</div>
          </div>
        </div>
        <label class="cursor-pointer px-3 py-1.5 rounded-xl bg-charcoal hover:bg-stone-800 text-cream text-xs font-semibold shrink-0 transition shadow-sm focus-within:ring-2 focus-within:ring-champagne focus-within:ring-offset-2">
          <span>Choose Photo</span>
          <input type="file" accept="image/*" data-slot="${i}" aria-label="Choose a photo for slot ${i + 1}" class="slot-file-input sr-only" />
        </label>
      </div>

      <div class="grid grid-cols-3 gap-2.5 pt-1">
        ${sliderMarkup(i, 'scale', 'Zoom', 80, 250)}
        ${sliderMarkup(i, 'panX', 'Pan X', -50, 50)}
        ${sliderMarkup(i, 'panY', 'Pan Y', -50, 50)}
      </div>

      <div class="flex justify-end">
        <button type="button" data-slot="${i}" class="reset-slot-btn text-xs font-medium text-warmGray hover:text-charcoal underline">Reset framing</button>
      </div>
    `;
    container.appendChild(card);
  }
  container.dataset.signature = photoSlotSignature();
}

export function syncPhotoSlotControls() {
  const container = document.getElementById('photoSlotsContainer');
  if (container.dataset.signature !== photoSlotSignature()) {
    renderPhotoSlotControls();
    return;
  }
  container.querySelectorAll('.slot-slider').forEach(slider => {
    const i = Number(slider.dataset.slot);
    const prop = slider.dataset.prop;
    const value = Math.round(doc.photos[i][prop] * 100);
    setControlValue(slider, value);
    slider.setAttribute('aria-valuetext', formatSlotValue(prop, value));
    document.getElementById(`slot-${i}-${prop}-val`).textContent = formatSlotValue(prop, value);
  });
}

// --- 9b. PHOTO LOADING ---

export const fileBaseName = file => file.name.replace(/\.[^/.]+$/, '');

export function reportImageLoadFailure(file) {
  const isHeic = /\.(heic|heif)$/i.test(file.name) || /hei[cf]/i.test(file.type);
  showToast(
    isHeic
      ? `"${file.name}" is a HEIC photo this browser can't open. Convert it to JPG, or use Safari.`
      : `Couldn't open "${file.name}". Please choose a JPG, PNG or WebP image.`,
    'error'
  );
}

// Decodes an image file/blob via an object URL (no base64 copy in memory). Resolves to an asset
// { img, blob, url } that keeps the ORIGINAL bytes, or null after reporting the failure (unless quiet).
export function decodeImageBlob(blob, { quiet = false } = {}) {
  return new Promise(resolve => {
    const label = blob.name ? blob : { name: 'This photo', type: blob.type };
    if (blob.type && !blob.type.startsWith('image/')) {
      if (!quiet) showToast(`"${label.name}" isn't an image file.`, 'error');
      resolve(null);
      return;
    }
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => resolve({ img, blob, url });
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (!quiet) reportImageLoadFailure(label);
      resolve(null);
    };
    img.src = url;
  });
}

export const freshPhoto = (assetId, name) => ({ assetId, name, scale: 1.0, panX: 0, panY: 0 });

export async function loadImageIntoSlot(file, slotIndex) {
  const asset = await decodeImageBlob(file);
  if (!asset) return false;
  const assetId = addPhotoAsset(asset);
  const loaded = commitDoc(d => { d.photos[slotIndex] = freshPhoto(assetId, fileBaseName(file)); });
  if (loaded) showToast(`Loaded "${fileBaseName(file)}" into Slot ${slotIndex + 1}`);
  return loaded;
}

// Batch upload fills slots in file order as ONE undo step.
export async function loadImagesIntoSlots(files) {
  const assets = await Promise.all(files.map(file => decodeImageBlob(file, { quiet: true })));
  const loaded = files
    .map((file, slot) => ({ file, slot, asset: assets[slot] }))
    .filter(entry => entry.asset)
    .map(entry => ({ ...entry, assetId: addPhotoAsset(entry.asset) }));

  if (loaded.length) {
    commitDoc(d => loaded.forEach(({ file, slot, assetId }) => { d.photos[slot] = freshPhoto(assetId, fileBaseName(file)); }));
  }
  const failed = files.length - loaded.length;
  if (failed === 0) {
    showToast(`Loaded ${loaded.length} photo${loaded.length === 1 ? '' : 's'}`);
  } else {
    showToast(`Loaded ${loaded.length} of ${files.length} photos. ${failed} couldn't be opened (HEIC photos need converting to JPG outside Safari).`, 'error');
  }
}

// --- 9c. LAYOUT, QUOTE PRESET & FILTER PICKERS ---

export function renderLayoutTemplatesUI() {
  const container = document.getElementById('layoutTemplateSelector');
  container.innerHTML = '';
  LAYOUT_TEMPLATES.forEach(tpl => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.layout = tpl.id;
    btn.className = 'p-2.5 rounded-2xl text-left transition flex items-center gap-3 border';
    // Thumbnail drawn from the layout's own geometry at the current aspect ratio (re-rendered when it changes).
    btn.innerHTML = `
      <span class="shrink-0 text-champagne">${layoutThumbnailSvg(tpl, doc.aspectRatio, 'h-16 w-auto block')}</span>
      <span class="min-w-0">
        <span class="block text-xs font-bold text-charcoal">${escapeHtml(tpl.name)}</span>
        <span class="block text-[11px] text-warmGray mt-0.5 leading-snug">${escapeHtml(tpl.desc)}</span>
        <span class="inline-block mt-1 text-[11px] font-semibold px-1.5 py-0.5 rounded bg-sand text-champagne">${tpl.slotsCount} photo${tpl.slotsCount === 1 ? '' : 's'}</span>
      </span>
    `;
    btn.addEventListener('click', () => commitDoc(d => { d.layoutId = tpl.id; }));
    container.appendChild(btn);
  });
}

export const BENGALI_FONT = "'Noto Serif Bengali', serif";

export function applyQuotePreset(preset) {
  commitDoc(d => {
    d.quote.eyebrow = preset.eyebrow;
    d.quote.headline = preset.headline;
    d.quote.coupleNames = preset.names;
    d.quote.subcaption = preset.subcaption;
    // Bengali presets switch to the Bengali font; the next non-Bengali preset restores
    // the user's previous font, unless they picked a font themselves in between.
    if (preset.category === 'Bengali') {
      if (d.quote.fontFamily !== BENGALI_FONT) {
        session.fontBeforeBengaliPreset = d.quote.fontFamily;
        d.quote.fontFamily = BENGALI_FONT;
      }
    } else if (session.fontBeforeBengaliPreset && d.quote.fontFamily === BENGALI_FONT) {
      d.quote.fontFamily = session.fontBeforeBengaliPreset;
      session.fontBeforeBengaliPreset = null;
    }
  });
  session.playback.elapsed = 0;
  showToast(`Applied ${preset.category} quote preset`);
}

export function renderQuotePresetsUI() {
  const container = document.getElementById('quotePresetsContainer');
  container.innerHTML = '';
  const filtered = session.quoteCategory === 'All'
    ? QUOTE_PRESETS
    : QUOTE_PRESETS.filter(q => q.category === session.quoteCategory);

  filtered.forEach(preset => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'p-2.5 rounded-xl bg-cream hover:bg-sand border border-stone-200/80 text-left transition group';
    btn.innerHTML = `
      <div class="flex items-center justify-between gap-2">
        <span class="text-[11px] uppercase tracking-widest font-bold text-champagne">${escapeHtml(fillCountdown(preset.eyebrow, doc.quote))}</span>
        <span class="text-[11px] uppercase tracking-wider font-bold px-2 py-0.5 rounded-full bg-white text-warmGray border border-stone-200 shrink-0">${escapeHtml(preset.category)}</span>
      </div>
      <div class="font-serif italic font-semibold text-sm text-charcoal group-hover:text-champagne mt-0.5 whitespace-pre-line">${escapeHtml(fillCountdown(preset.headline, doc.quote))}</div>
      <div class="text-[11px] text-warmGray truncate mt-0.5">${escapeHtml(preset.names)} • ${escapeHtml(fillCountdown(preset.subcaption, doc.quote))}</div>
    `;
    btn.addEventListener('click', () => applyQuotePreset(preset));
    container.appendChild(btn);
  });
}

// Layer effects come from the optional pack (src/packs): one button per enabled effect, plus None.
// Picking one also sets the strength slider to that effect's own default.
export function renderLayerEffectsUI() {
  const container = document.getElementById('layerEffectSelector');
  container.innerHTML = '';
  const choices = [{ id: 'none', name: 'None', kind: 'Off', strength: null, icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".25"/><path d="M6 18L18 6" stroke="currentColor" stroke-width="1.6"/>' }, ...LAYER_EFFECTS];
  choices.forEach(effect => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.layer = effect.id;
    btn.className = 'layer-btn py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center gap-2 text-left transition';
    // effect.icon is static SVG markup from the pack's source files, never user input.
    btn.innerHTML = `
      <svg viewBox="0 0 24 24" class="w-7 h-7 shrink-0 rounded-md text-champagne" aria-hidden="true">${effect.icon}</svg>
      <span class="min-w-0">
        <span class="block leading-tight">${escapeHtml(effect.name)}</span>
        <span class="block text-[11px] font-medium text-warmGray">${escapeHtml(effect.kind)}</span>
      </span>`;
    btn.addEventListener('click', () => commitDoc(d => {
      d.effects.layerEffect = effect.id;
      if (effect.strength !== null) d.effects.layerStrength = effect.strength;
    }));
    container.appendChild(btn);
  });
}

function syncLayerEffectControls() {
  applySelection('#layerEffectSelector button', 'layer', doc.effects.layerEffect, SELECT_STYLES.option);
  const effect = layerEffectById(doc.effects.layerEffect);
  document.getElementById('layerEffectHint').textContent = effect
    ? effect.desc
    : 'Frame your photos with a cut-out window, fade them into the frame colour, or reveal them with an iris or curtains. The frame colour (Layouts tab) is the colour of the cut-outs, fades and curtains.';
  document.getElementById('layerStrengthLabel').textContent = effect ? effect.strengthLabel : 'Effect Strength';
  document.getElementById('layerStrengthSlider').disabled = !effect;
}

export function renderFilterPresetsUI() {
  const container = document.getElementById('filterPresetSelector');
  container.innerHTML = '';
  FILTER_PRESETS.forEach(filter => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.dataset.filter = filter.id;
    btn.className = 'py-2 px-3 rounded-xl text-xs text-left transition border font-semibold';
    btn.textContent = filter.name;
    btn.addEventListener('click', () => commitDoc(d => { d.effects.filterId = filter.id; }));
    container.appendChild(btn);
  });
}

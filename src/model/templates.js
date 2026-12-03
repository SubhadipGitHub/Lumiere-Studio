// Template gallery logic. Pure (no DOM): unit-tested.
import { QUOTE_PRESETS } from '../data/catalog.js';
import { sceneAssetId, scenePhotoName } from '../data/scenes.js';
import { TEMPLATES, TEMPLATE_BASE, TEMPLATE_FONTS } from '../data/templates.js';

export const templateById = id => TEMPLATES.find(t => t.id === id) || null;

// A stable seed per template (FNV-1a of its id), so its sparkles look the same in the gallery,
// the preview and the applied design.
export function templateSeed(id) {
  let h = 0x811C9DC5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export const isUploadedPhoto = p => !!p && typeof p.assetId === 'string' && p.assetId.startsWith('photo-');

/**
 * The full design a template produces.
 * aspectRatio  canvas size to use (templates work in all three).
 * photos       the current design's photos: uploaded ones keep their slot and framing; every other
 *              slot gets the template's sample scene.
 * weddingDate  kept from the current design, so {days} keeps counting to the couple's date.
 * coupleNames  when given, replaces the template's placeholder names.
 */
export function templateDoc(tpl, { aspectRatio = '9:16', photos = null, weddingDate = '', coupleNames = null } = {}) {
  const base = TEMPLATE_BASE;
  const q = { ...base.quote, ...tpl.quote };
  const fx = { ...base.fx, ...tpl.fx };
  const m = { ...base.motion, ...tpl.motion };
  const [eyebrow, headline, names, subcaption] = tpl.text;
  return {
    aspectRatio,
    layoutId: tpl.layout || base.layout,
    borderWidth: tpl.border ?? base.border,
    cornerRadius: tpl.radius ?? base.radius,
    frameColor: tpl.frame || base.frame,
    photos: tpl.scenes.map((scene, i) => {
      const own = photos && photos[i];
      return isUploadedPhoto(own)
        ? { ...own }
        : { assetId: sceneAssetId(scene), name: scenePhotoName(scene), scale: 1, panX: 0, panY: 0 };
    }),
    quote: {
      eyebrow,
      headline,
      coupleNames: coupleNames === null ? names : coupleNames,
      subcaption,
      fontFamily: TEMPLATE_FONTS[q.font],
      backdropStyle: q.backdrop,
      color: q.color,
      sizeScale: q.size,
      letterSpacing: q.spacing,
      posY: q.posY,
      glow: q.glow,
      weddingDate,
      numerals: q.numerals
    },
    effects: {
      filterId: fx.filter,
      particleType: fx.particles,
      sparkleTint: fx.tint,
      particleCount: fx.count,
      sparkleSize: fx.size,
      lightLeak: fx.leak,
      vignette: fx.vignette,
      grain: fx.grain
    },
    motion: { duration: m.duration, style: m.style, zoomIntensity: m.zoom, textFade: m.fade, loop: m.loop },
    seed: templateSeed(tpl.id)
  };
}

// Placeholder couple names that ship with the app (templates, quote presets, the default design).
export const SAMPLE_COUPLE_NAMES = new Set([
  ...TEMPLATES.map(t => t.text[2]),
  ...QUOTE_PRESETS.map(p => p.names),
  'Aarav & Diya'
]);

// True when the couple has typed their own names: applying a template then offers to keep them.
export function hasPersonalNames(quote) {
  const names = quote && typeof quote.coupleNames === 'string' ? quote.coupleNames.trim() : '';
  return !!names && !SAMPLE_COUPLE_NAMES.has(names);
}

// Category filter + free-text search over name, category, tags and the template's text.
// Every word of the query must match somewhere (case-insensitive).
export function filterTemplates(list, category = 'All', query = '') {
  const words = String(query).toLowerCase().split(/\s+/).filter(Boolean);
  return list.filter(t => {
    if (category !== 'All' && t.category !== category) return false;
    if (!words.length) return true;
    const haystack = `${t.name} ${t.category} ${t.tags} ${t.text.join(' ')}`.toLowerCase();
    return words.every(w => haystack.includes(w));
  });
}

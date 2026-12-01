// Project schema: validation & migration. Pure (no DOM): unit-tested in tests/unit.
import { FILTER_PRESETS, LAYOUT_TEMPLATES, OPTIONS, SPARKLE_TINTS } from '../data/catalog.js';
import { ASSET_ID_RE, DEFAULT_PREFS, createDefaultDoc } from './defaults.js';
import { SLIDER_BINDINGS } from './sliders.js';

// Anything loaded from a project file, an editable copy or autosave is untrusted. It is migrated
// to the current schema, then rebuilt field by field onto a fresh default doc: invalid or unknown
// values are dropped (and counted) rather than trusted.
export const DOC_SCHEMA_VERSION = 2;
// One step per schema bump: DOC_MIGRATIONS[n] upgrades a v(n) doc to v(n+1). Never edit old steps.
export const DOC_MIGRATIONS = {
  // v2 (app 0.5.0): motion.loop (seamless loop). Older designs keep their original, non-looping motion.
  1: raw => (raw && typeof raw === 'object' ? { ...raw, motion: { ...(raw.motion && typeof raw.motion === 'object' ? raw.motion : {}), loop: false } } : raw)
};
export const MAX_TEXT_LENGTH = { eyebrow: 120, headline: 400, coupleNames: 120, subcaption: 200 };

export function migrateDoc(raw, fromVersion) {
  let data = raw;
  let version = Number.isInteger(fromVersion) && fromVersion > 0 ? fromVersion : 1;
  while (version < DOC_SCHEMA_VERSION && DOC_MIGRATIONS[version]) {
    data = DOC_MIGRATIONS[version](data);
    version++;
  }
  return data;
}

// basePrefs: the user's preferences, used for fields the input doesn't supply.
export function sanitizeDoc(raw, basePrefs = DEFAULT_PREFS) {
  const clean = createDefaultDoc(basePrefs);
  let issues = 0;
  const asObject = v => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  const src = asObject(raw);
  if (src !== raw) issues++;
  const q = asObject(src.quote);
  const e = asObject(src.effects);
  const m = asObject(src.motion);
  const pick = (value, allowed, assign) => {
    if (value === undefined) return;
    if (allowed.includes(value)) assign(value);
    else issues++;
  };

  pick(src.aspectRatio, OPTIONS.aspectRatios, v => { clean.aspectRatio = v; });
  pick(src.layoutId, LAYOUT_TEMPLATES.map(t => t.id), v => { clean.layoutId = v; });
  pick(src.frameColor, OPTIONS.frameColors, v => { clean.frameColor = v; });
  Object.entries(MAX_TEXT_LENGTH).forEach(([field, max]) => {
    if (q[field] === undefined) return;
    if (typeof q[field] === 'string') clean.quote[field] = q[field].slice(0, max);
    else issues++;
  });
  pick(q.fontFamily, OPTIONS.fonts, v => { clean.quote.fontFamily = v; });
  pick(q.backdropStyle, OPTIONS.backdrops, v => { clean.quote.backdropStyle = v; });
  pick(q.color, OPTIONS.textColors, v => { clean.quote.color = v; });
  pick(e.filterId, FILTER_PRESETS.map(f => f.id), v => { clean.effects.filterId = v; });
  pick(e.particleType, OPTIONS.particleTypes, v => { clean.effects.particleType = v; });
  pick(e.sparkleTint, Object.keys(SPARKLE_TINTS), v => { clean.effects.sparkleTint = v; });
  pick(m.duration, OPTIONS.durations, v => { clean.motion.duration = v; });
  pick(m.style, OPTIONS.motionStyles, v => { clean.motion.style = v; });
  pick(m.textFade, [true, false], v => { clean.motion.textFade = v; });
  pick(m.loop, [true, false], v => { clean.motion.loop = v; });

  // Numeric settings are clamped to each slider's own range (SLIDER_BINDINGS is the single source).
  SLIDER_BINDINGS.forEach(binding => {
    let value;
    try { value = binding.get(src); } catch (err) { return; }
    if (!Number.isFinite(value)) return;
    const rounded = Math.round(value);
    const clamped = Math.min(binding.max, Math.max(binding.min, rounded));
    if (clamped !== rounded) issues++;
    binding.set(clean, clamped);
  });

  const clampNum = (v, min, max, fallback) => (Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback);
  if (src.photos !== undefined && !Array.isArray(src.photos)) issues++;
  const photos = Array.isArray(src.photos) ? src.photos : [];
  clean.photos = clean.photos.map((fallback, i) => {
    const p = photos[i];
    if (p === undefined) return fallback;
    if (!p || typeof p !== 'object' || typeof p.assetId !== 'string' || !ASSET_ID_RE.test(p.assetId)) {
      issues++;
      return fallback;
    }
    return {
      assetId: p.assetId,
      name: typeof p.name === 'string' && p.name.trim() ? p.name.slice(0, 120) : fallback.name,
      scale: clampNum(p.scale, 0.8, 2.5, 1),
      panX: clampNum(p.panX, -0.5, 0.5, 0),
      panY: clampNum(p.panY, -0.5, 0.5, 0)
    };
  });

  if (Number.isInteger(src.seed) && src.seed >= 0 && src.seed <= 0xFFFFFFFF) clean.seed = src.seed;
  else if (src.seed !== undefined) issues++;
  return { doc: clean, issues };
}

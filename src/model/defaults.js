import { randomSeed } from '../core/util.js';
import { FILTER_PRESETS, OPTIONS, SPARKLE_TINTS } from '../data/catalog.js';
import { SCENE_IDS } from '../data/scenes.js';
import { HEX_COLOR_RE } from '../render/color.js';

// Pure defaults and preference validation (no DOM, no storage): unit-testable.
export const SAMPLE_PHOTO_NAMES = ['Hero Portrait', 'Companion Moment 1', 'Companion Moment 2', 'Memory Frame 4', 'Memory Frame 5'];

// A fresh design, with the user's remembered preferences applied.
export function createDefaultDoc(p = DEFAULT_PREFS) {
  return {
    aspectRatio: p.aspectRatio,
    layoutId: 'classic-3-split',
    borderWidth: 10,
    cornerRadius: 8,
    frameColor: '#1C1917',
    photos: SAMPLE_PHOTO_NAMES.map((name, i) => ({ assetId: `sample-${i}`, name, scale: 1.0, panX: 0, panY: 0 })),
    quote: {
      eyebrow: '{days} DAYS TO FOREVER',
      headline: 'Just {days} Days until “I do”',
      coupleNames: 'Aarav & Diya',
      subcaption: 'Counting every heartbeat till we say I do • Dec 2026',
      fontFamily: p.fontFamily,
      backdropStyle: 'radial',
      color: p.textColor,
      sizeScale: 1.0,
      letterSpacing: 1,
      posY: 0.2, // clear of the Instagram Reels header (top ~13%)
      glow: 0.75,
      weddingDate: '',   // 'YYYY-MM-DD' or ''; drives {days} in any text line (schema v3)
      numerals: 'latin'  // 'latin' | 'bengali' digits for {days} (schema v3)
    },
    effects: {
      filterId: p.filterId,
      particleType: 'sparkles',
      sparkleTint: p.sparkleTint,
      particleCount: 65,
      sparkleSize: 1.0,
      lightLeak: 0.45,
      vignette: 0.35,
      grain: 0.18,
      layerEffect: 'none', // a layer effect id from src/packs (cut-out, fade, reveal, overlay) (schema v4)
      layerStrength: 0.6   // 0..1, its meaning depends on the effect (schema v4)
    },
    motion: {
      duration: 8,
      style: 'cinematic-mix',
      zoomIntensity: 0.12,
      textFade: true,
      loop: false // seamless loop (schema v2)
    },
    seed: randomSeed()
  };
}

// sample-0..4: the default placeholders; sample-<scene>: a template's illustrated sample (data/scenes.js);
// photo-<id>: an uploaded photo. Samples are generated on the device and never stored.
export const ASSET_ID_RE = new RegExp(`^(sample-[0-4]|sample-(?:${SCENE_IDS.join('|')})|photo-[A-Za-z0-9-]{1,64})$`);

export const PREFS_KEY = 'lumiere:prefs';
export const PREFS_SCHEMA_VERSION = 1;
export const PREFS_SAVE_DEBOUNCE_MS = 300;
export const DEFAULT_PREFS = Object.freeze({
  aspectRatio: '9:16',
  fontFamily: "'Cormorant Garamond', serif",
  textColor: '#F6D365',
  sparkleTint: 'gold',
  filterId: 'golden-hour',
  lastTab: 'templates', // first visit opens the template gallery
  quoteCategory: 'All',
  autosave: true,
  showSafeZones: false
});

// Preferences that follow the design: when the doc field changes (by the user, a preset or
// undo), the remembered preference updates to match.
export const DOC_TRACKED_PREFS = {
  aspectRatio: d => d.aspectRatio,
  fontFamily: d => d.quote.fontFamily,
  textColor: d => d.quote.color,
  sparkleTint: d => d.effects.sparkleTint,
  filterId: d => d.effects.filterId
};

// Migrations upgrade stored data one schema version at a time: { 1: data => v2Data, ... }.
export const PREFS_MIGRATIONS = {};


export function allowedPrefValues() {
  return {
    aspectRatio: OPTIONS.aspectRatios,
    fontFamily: OPTIONS.fonts,
    textColor: v => HEX_COLOR_RE.test(v), // swatches or a custom colour
    sparkleTint: Object.keys(SPARKLE_TINTS),
    filterId: FILTER_PRESETS.map(f => f.id),
    lastTab: OPTIONS.tabs,
    quoteCategory: OPTIONS.quoteCategories,
    autosave: [true, false],
    showSafeZones: [true, false]
  };
}

export function migratePrefs(stored) {
  if (!stored || typeof stored !== 'object' || typeof stored.prefs !== 'object') return null;
  let data = stored.prefs;
  let version = Number(stored.schemaVersion) || 1;
  while (version < PREFS_SCHEMA_VERSION && PREFS_MIGRATIONS[version]) {
    data = PREFS_MIGRATIONS[version](data);
    version++;
  }
  return data; // newer-version data falls through; sanitizePrefs keeps only fields we understand
}

export function sanitizePrefs(raw) {
  const allowed = allowedPrefValues();
  const clean = { ...DEFAULT_PREFS };
  if (raw && typeof raw === 'object') {
    Object.keys(DEFAULT_PREFS).forEach(key => {
      const ok = allowed[key];
      if (typeof ok === 'function' ? ok(raw[key]) : ok.includes(raw[key])) clean[key] = raw[key];
    });
  }
  return clean;
}

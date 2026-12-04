import { describe, expect, it } from 'vitest';
import { OPTIONS } from '../../src/data/catalog.js';
import { SCENE_IDS } from '../../src/data/scenes.js';
import { TEMPLATES } from '../../src/data/templates.js';
import { PACK_CONFIG } from '../../src/packs/config.js';
import { ALL_LAYER_EFFECTS, ALL_TEMPLATE_PACKS, LAYER_EFFECTS, LAYER_EFFECT_IDS, TEMPLATE_PACKS, layerEffectById } from '../../src/packs/index.js';
import { DEFAULT_PREFS } from '../../src/model/defaults.js';
import { migrateDoc, sanitizeDoc } from '../../src/model/schema.js';
import { GALLERY_CATEGORIES, GALLERY_TEMPLATES, SAMPLE_COUPLE_NAMES, templateDoc } from '../../src/model/templates.js';

// A canvas context that records every call and property write (numbers rounded), so an effect's
// drawing can be compared between two moments without a browser.
function recorder() {
  const log = [];
  const fmt = v => (typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v && typeof v === 'object' ? (v.width ? `img${v.width}x${v.height}` : 'obj') : v);
  const gradient = () => ({ addColorStop: (...a) => log.push(['stop', ...a.map(fmt)]) });
  const target = {
    createLinearGradient: (...a) => { log.push(['lin', ...a.map(fmt)]); return gradient(); },
    createRadialGradient: (...a) => { log.push(['rad', ...a.map(fmt)]); return gradient(); }
  };
  const ctx = new Proxy(target, {
    get: (t, k) => (k in t ? t[k] : (...a) => log.push([k, ...a.map(fmt)])),
    set: (t, k, v) => { log.push(['=' + String(k), fmt(v)]); return true; }
  });
  return { ctx, log };
}

function run(effect, { t = 0, duration = 8, loop = false, poster = false, strength = effect.strength, matte = '#5B1A2A' } = {}) {
  const { ctx, log } = recorder();
  effect.draw(ctx, {
    w: 1080, h: 1920, t, duration, loop, poster, strength, seed: 12345,
    matte: { color: matte, solid: true },
    fillMatte: rule => log.push(['fillMatte', rule]),
    photo: i => ({ width: 900 + i, height: 1200 })
  });
  return log;
}

describe('layer effects (src/packs)', () => {
  it('are complete, uniquely named and described', () => {
    expect(ALL_LAYER_EFFECTS.length).toBeGreaterThan(0);
    expect(new Set(ALL_LAYER_EFFECTS.map(e => e.id)).size).toBe(ALL_LAYER_EFFECTS.length);
    ALL_LAYER_EFFECTS.forEach(e => {
      expect(e.id, e.id).toMatch(/^[a-z]+(-[a-z]+)*$/);
      expect(e.id).not.toBe('none');
      expect(['Cut-out', 'Fade', 'Reveal', 'Overlay']).toContain(e.kind);
      expect(e.name.length).toBeGreaterThan(2);
      expect(e.desc.length).toBeGreaterThan(20);
      expect(e.strengthLabel.length).toBeGreaterThan(2);
      expect(e.strength).toBeGreaterThanOrEqual(0);
      expect(e.strength).toBeLessThanOrEqual(1);
      expect(Math.abs(e.strength * 100 - Math.round(e.strength * 100))).toBeLessThan(1e-9); // whole slider steps
      expect(typeof e.draw).toBe('function');
      // icons go into innerHTML: static SVG only
      expect(e.icon).not.toMatch(/<script|\bon\w+=|javascript:|<foreignObject|href=/i);
    });
  });

  it('config.js only names things that exist; the app offers exactly the switched-on effects', () => {
    const effectIds = ALL_LAYER_EFFECTS.map(e => e.id);
    Object.keys(PACK_CONFIG.layerEffects).forEach(id => expect(effectIds, `config lists unknown effect ${id}`).toContain(id));
    Object.keys(PACK_CONFIG.templatePacks).forEach(id => expect(ALL_TEMPLATE_PACKS.map(p => p.id)).toContain(id));
    const allTemplateIds = [...TEMPLATES, ...ALL_TEMPLATE_PACKS.flatMap(p => p.templates)].map(t => t.id);
    PACK_CONFIG.hiddenTemplates.forEach(id => expect(allTemplateIds).toContain(id));
    expect(LAYER_EFFECT_IDS).toEqual(['none', ...LAYER_EFFECTS.map(e => e.id)]);
    expect(LAYER_EFFECTS.map(e => e.id)).toEqual(ALL_LAYER_EFFECTS.filter(e => PACK_CONFIG.layerEffects[e.id] !== false).map(e => e.id));
    LAYER_EFFECTS.forEach(e => expect(layerEffectById(e.id)).toBe(e));
  });

  for (const effect of ALL_LAYER_EFFECTS) {
    it(`${effect.id}: draws, deterministically, and a seamless loop ends on its first frame`, () => {
      [0, 0.5, 1].forEach(strength => [0, 0.7, 4, 7.9, 8].forEach(t => {
        expect(() => run(effect, { t, strength })).not.toThrow();
      }));
      expect(run(effect, { t: 3.3 })).toEqual(run(effect, { t: 3.3 }));
      expect(run(effect, { t: 0, loop: true })).toEqual(run(effect, { t: 8, loop: true }));
      expect(run(effect, { t: 0, loop: true, duration: 15 })).toEqual(run(effect, { t: 15, loop: true, duration: 15 }));
      // Stills (PNG, thumbnails) show the finished look: no dip, reveals fully open.
      const still = run(effect, { t: 0, poster: true });
      if (effect.kind === 'Reveal' || effect.id === 'dip-fade') expect(still).toEqual([]);
      else expect(still.length).toBeGreaterThan(0);
    });
  }

  it('reveals and dips are closed at the start and open later', () => {
    ALL_LAYER_EFFECTS.filter(e => e.kind === 'Reveal' || e.id === 'dip-fade').forEach(e => {
      const id = e.id;
      expect(run(e, { t: 0 }).length, id).toBeGreaterThan(0);
      expect(run(e, { t: 4 }), id).toEqual([]);
    });
  });
});

describe('design schema v4: layer effects', () => {
  it('keeps a known effect, drops an unknown or removed one to "none", clamps strength', () => {
    const known = LAYER_EFFECTS.length ? LAYER_EFFECTS[0].id : 'none';
    const ok = sanitizeDoc({ effects: { layerEffect: known, layerStrength: 0.8 } });
    expect(ok.issues).toBe(0);
    expect(ok.doc.effects.layerEffect).toBe(known);
    expect(ok.doc.effects.layerStrength).toBe(0.8);
    const gone = sanitizeDoc({ effects: { layerEffect: 'deleted-effect', layerStrength: 7 } });
    expect(gone.doc.effects.layerEffect).toBe('none');
    expect(gone.doc.effects.layerStrength).toBe(1);
    expect(gone.issues).toBe(2);
  });

  it('migrates v3 designs to "none"', () => {
    expect(migrateDoc({ effects: { grain: 0.2 } }, 3).effects).toEqual({ grain: 0.2, layerEffect: 'none', layerStrength: 0.6 });
  });
});

describe('Studio Cuts template pack', () => {
  it('every pack: one category with a hint, template ids unique across the whole gallery, valid effects and scenes', () => {
    const ids = [...TEMPLATES, ...ALL_TEMPLATE_PACKS.flatMap(p => p.templates)].map(t => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    ALL_TEMPLATE_PACKS.forEach(pack => {
      expect(pack.category.length, pack.id).toBeGreaterThan(2);
      expect(pack.hint.length, pack.id).toBeGreaterThan(20);
    });
    ALL_TEMPLATE_PACKS.flatMap(p => p.templates).forEach(t => {
      expect(ALL_LAYER_EFFECTS.map(e => e.id), t.id).toContain(t.fx.layer);
      expect(t.scenes).toHaveLength(5);
      t.scenes.forEach(s => expect(SCENE_IDS).toContain(s));
      expect(t.text).toHaveLength(4);
      expect(SAMPLE_COUPLE_NAMES.has(t.text[2])).toBe(true);
    });
  });

  // Templates whose effect is switched off are not offered (and their effect would sanitize to 'none').
  for (const tpl of ALL_TEMPLATE_PACKS.flatMap(p => p.templates).filter(t => LAYER_EFFECT_IDS.includes(t.fx.layer))) {
    it(`${tpl.id}: a valid design that survives sanitizeDoc unchanged`, () => {
      for (const aspectRatio of OPTIONS.aspectRatios) {
        const d = templateDoc(tpl, { aspectRatio });
        const { doc, issues } = sanitizeDoc(JSON.parse(JSON.stringify(d)), DEFAULT_PREFS);
        expect(issues).toBe(0);
        expect(doc).toEqual(d);
        expect(d.effects.layerEffect).toBe(tpl.fx.layer);
      }
    });
  }

  it('the gallery follows config.js: enabled packs (one category each), minus hidden templates and switched-off effects', () => {
    const hidden = new Set(PACK_CONFIG.hiddenTemplates);
    const expected = [
      ...TEMPLATES,
      ...TEMPLATE_PACKS.flatMap(p => p.templates.map(t => ({ ...t, category: p.category })))
    ].filter(t => !hidden.has(t.id) && LAYER_EFFECT_IDS.includes((t.fx && t.fx.layer) || 'none'));
    expect(GALLERY_TEMPLATES.map(t => t.id)).toEqual(expected.map(t => t.id));
    expect(GALLERY_CATEGORIES[0]).toBe('All');
    GALLERY_CATEGORIES.slice(1).forEach(c => expect(GALLERY_TEMPLATES.some(t => t.category === c), c).toBe(true));
    GALLERY_TEMPLATES.filter(t => t.pack).forEach(t => expect(TEMPLATE_PACKS.find(p => p.id === t.pack).category).toBe(t.category));
    // Built-in templates carry no layer effect
    TEMPLATES.forEach(t => expect(templateDoc(t).effects.layerEffect).toBe('none'));
  });
});

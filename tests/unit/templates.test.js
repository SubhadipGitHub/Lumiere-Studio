import { describe, expect, it } from 'vitest';
import { LAYOUT_TEMPLATES, OPTIONS } from '../../src/data/catalog.js';
import { SCENES, SCENE_IDS, sceneAssetId, sceneIdOf } from '../../src/data/scenes.js';
import { TEMPLATES, TEMPLATE_CATEGORIES, TEMPLATE_CATEGORY_HINTS, TEMPLATE_FONTS } from '../../src/data/templates.js';
import { ASSET_ID_RE, DEFAULT_PREFS } from '../../src/model/defaults.js';
import { MAX_TEXT_LENGTH, sanitizeDoc } from '../../src/model/schema.js';
import { ALL_TEMPLATE_PACKS } from '../../src/packs/index.js';
import { SAMPLE_COUPLE_NAMES, filterTemplates, hasPersonalNames, templateById, templateDoc, templateSeed } from '../../src/model/templates.js';

const count = cat => TEMPLATES.filter(t => t.category === cat).length;

describe('TEMPLATES catalogue', () => {
  it('has 50 templates with unique ids and names: 17 Wedding, 17 Countdown, 16 Save the Date', () => {
    expect(TEMPLATES).toHaveLength(50);
    expect(new Set(TEMPLATES.map(t => t.id)).size).toBe(50);
    expect(new Set(TEMPLATES.map(t => t.name)).size).toBe(50);
    expect([count('Wedding'), count('Countdown'), count('Save the Date')]).toEqual([17, 17, 16]);
    TEMPLATES.forEach(t => expect(TEMPLATE_CATEGORIES.slice(1)).toContain(t.category));
    TEMPLATE_CATEGORIES.slice(1).forEach(cat => expect(TEMPLATE_CATEGORY_HINTS[cat]).toBeTruthy());
  });

  it('every template has 5 known sample scenes, 4 text lines within limits and a known typeface', () => {
    TEMPLATES.forEach(t => {
      expect(t.scenes, t.id).toHaveLength(5);
      t.scenes.forEach(s => expect(SCENE_IDS, t.id).toContain(s));
      expect(t.text, t.id).toHaveLength(4);
      Object.values(MAX_TEXT_LENGTH).forEach((max, i) => {
        expect(typeof t.text[i]).toBe('string');
        expect(t.text[i].length, `${t.id} line ${i}`).toBeLessThanOrEqual(max);
      });
      if (t.quote && t.quote.font) expect(Object.keys(TEMPLATE_FONTS), t.id).toContain(t.quote.font);
      expect(typeof t.tags).toBe('string');
    });
  });

  it('countdown templates count down; save-the-date / wedding templates carry a headline', () => {
    TEMPLATES.filter(t => t.category === 'Countdown').forEach(t => expect(t.text.join(' '), t.id).toContain('{days}'));
    TEMPLATES.forEach(t => expect(t.text[1].trim().length, t.id).toBeGreaterThan(0));
  });

  it('is varied: every layout, typeface, backdrop and colour grade is used', () => {
    const docs = TEMPLATES.map(t => templateDoc(t));
    const used = f => new Set(docs.map(f));
    // Layouts: built-in templates or a shipped pack (the 'invite-card' layout comes with Floral Invites).
    const layouts = new Set([...TEMPLATES, ...ALL_TEMPLATE_PACKS.flatMap(p => p.templates)].map(t => templateDoc(t).layoutId));
    LAYOUT_TEMPLATES.forEach(l => expect(layouts, l.id).toContain(l.id));
    OPTIONS.fonts.forEach(f => expect(used(d => d.quote.fontFamily), f).toContain(f));
    OPTIONS.backdrops.forEach(b => expect(used(d => d.quote.backdropStyle), b).toContain(b));
    expect(used(d => d.effects.filterId).size).toBe(6);
    expect(used(d => d.effects.particleType).size).toBeGreaterThanOrEqual(7);
    expect(docs.filter(d => d.motion.loop).length).toBeGreaterThanOrEqual(10);
  });

  it('Bengali templates use the Bengali typeface (and only Bengali or Latin script)', () => {
    TEMPLATES.forEach(t => {
      const text = t.text.join(' ');
      const bengali = /[ঀ-৿]/.test(text);
      expect(/[ऀ-ॿ]/.test(text), t.id).toBe(false); // no Devanagari: no font for it yet
      if (bengali) expect(templateDoc(t).quote.fontFamily, t.id).toBe(TEMPLATE_FONTS.bengali);
    });
    expect(TEMPLATES.filter(t => /[ঀ-৿]/.test(t.text.join(''))).length).toBeGreaterThanOrEqual(5);
  });
});

describe('templateDoc', () => {
  for (const tpl of TEMPLATES) {
    it(`${tpl.id}: a valid design that survives sanitizeDoc unchanged`, () => {
      for (const aspectRatio of OPTIONS.aspectRatios) {
        const d = templateDoc(tpl, { aspectRatio });
        const { doc, issues } = sanitizeDoc(JSON.parse(JSON.stringify(d)), DEFAULT_PREFS);
        expect(issues).toBe(0);
        expect(doc).toEqual(d);
      }
    });
  }

  it('keeps uploaded photos (with framing) and fills the other slots with sample scenes', () => {
    const tpl = templateById('golden-countdown');
    const ours = { assetId: 'photo-abc', name: 'Us', scale: 1.4, panX: 0.1, panY: -0.2 };
    const photos = [{ assetId: 'sample-0', name: 'x', scale: 1, panX: 0, panY: 0 }, ours];
    const d = templateDoc(tpl, { photos });
    expect(d.photos[0].assetId).toBe(sceneAssetId(tpl.scenes[0]));
    expect(d.photos[1]).toEqual(ours);
    expect(d.photos[1]).not.toBe(ours); // a copy
    expect(d.photos.slice(2).map(p => p.assetId)).toEqual(tpl.scenes.slice(2).map(sceneAssetId));
    d.photos.forEach(p => expect(ASSET_ID_RE.test(p.assetId)).toBe(true));
  });

  it('keeps the wedding date, and the couple names when asked', () => {
    const tpl = templateById('plot-twist');
    expect(templateDoc(tpl).quote.coupleNames).toBe(tpl.text[2]);
    const d = templateDoc(tpl, { weddingDate: '2027-03-20', coupleNames: 'Our Names' });
    expect(d.quote.weddingDate).toBe('2027-03-20');
    expect(d.quote.coupleNames).toBe('Our Names');
  });

  it('templates with namesJoin put kept names into the headline ("A & B" -> "A Weds B")', () => {
    const tpl = { ...TEMPLATES[0], text: ['', 'Aarohi Weds Kabir', '', 'Date'], namesJoin: 'Weds' };
    expect(templateDoc(tpl).quote.headline).toBe('Aarohi Weds Kabir');
    expect(templateDoc(tpl).quote.coupleNames).toBe('');
    const kept = templateDoc(tpl, { coupleNames: '  Mira & Rohit ' });
    expect(kept.quote.headline).toBe('Mira Weds Rohit');
    expect(kept.quote.coupleNames).toBe(''); // no extra names line under the headline
    expect(templateDoc(tpl, { coupleNames: 'Mira and Rohit' }).quote.headline).toBe('Mira Weds Rohit');
    expect(templateDoc({ ...tpl, namesJoin: '&' }, { coupleNames: 'Mira weds Rohit' }).quote.headline).toBe('Mira & Rohit');
    expect(templateDoc(tpl, { coupleNames: 'The Sens' }).quote.headline).toBe('The Sens');
  });

  it('gives each template its own stable sparkle seed', () => {
    expect(templateSeed('t-minus')).toBe(templateSeed('t-minus'));
    expect(new Set(TEMPLATES.map(t => templateSeed(t.id))).size).toBe(50);
    TEMPLATES.forEach(t => expect(Number.isInteger(templateSeed(t.id)) && templateSeed(t.id) >= 0).toBe(true));
  });
});

describe('names and search', () => {
  it('recognises placeholder names vs the couple’s own', () => {
    TEMPLATES.forEach(t => expect(SAMPLE_COUPLE_NAMES.has(t.text[2])).toBe(true));
    expect(hasPersonalNames({ coupleNames: 'Aarav & Diya' })).toBe(false);
    expect(hasPersonalNames({ coupleNames: '  ' })).toBe(false);
    expect(hasPersonalNames({ coupleNames: 'Sam & Alex' })).toBe(true);
    expect(hasPersonalNames(null)).toBe(false);
  });

  it('filters by category and by every word of the query', () => {
    expect(filterTemplates(TEMPLATES)).toHaveLength(50);
    expect(filterTemplates(TEMPLATES, 'Countdown')).toHaveLength(17);
    const bengali = filterTemplates(TEMPLATES, 'All', 'Bengali');
    expect(bengali.length).toBeGreaterThanOrEqual(5);
    bengali.forEach(t => expect(t.tags).toContain('bengali'));
    expect(filterTemplates(TEMPLATES, 'Wedding', 'haldi yellow').map(t => t.id)).toEqual(['haldi-diaries']);
    expect(filterTemplates(TEMPLATES, 'All', 'zzqx')).toHaveLength(0);
  });
});

describe('sample scenes', () => {
  it('ids are valid asset ids; other sample ids are not', () => {
    expect(SCENES).toHaveLength(15);
    SCENE_IDS.forEach(id => {
      expect(ASSET_ID_RE.test(sceneAssetId(id))).toBe(true);
      expect(sceneIdOf(sceneAssetId(id))).toBe(id);
    });
    expect(ASSET_ID_RE.test('sample-4')).toBe(true);
    expect(ASSET_ID_RE.test('sample-5')).toBe(false);
    expect(ASSET_ID_RE.test('sample-unicorn')).toBe(false);
    expect(sceneIdOf('sample-0')).toBe(null);
    expect(sceneIdOf('photo-sunset')).toBe(null);
  });

  it('designs that use them survive sanitizeDoc (project files, autosave)', () => {
    const d = templateDoc(templateById('beach-vows'));
    const { doc, issues } = sanitizeDoc(JSON.parse(JSON.stringify(d)));
    expect(issues).toBe(0);
    expect(doc.photos[0].assetId).toBe('sample-beach');
  });
});

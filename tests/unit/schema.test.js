import { describe, expect, it } from 'vitest';
import { FILTER_PRESETS, LAYOUT_TEMPLATES, OPTIONS, SPARKLE_TINTS } from '../../src/data/catalog.js';
import { ASSET_ID_RE, DEFAULT_PREFS, createDefaultDoc, migratePrefs, sanitizePrefs } from '../../src/model/defaults.js';
import { DOC_SCHEMA_VERSION, migrateDoc, sanitizeDoc } from '../../src/model/schema.js';
import { SLIDER_BINDINGS } from '../../src/model/sliders.js';

describe('createDefaultDoc', () => {
  it('applies the remembered preferences', () => {
    const d = createDefaultDoc({ ...DEFAULT_PREFS, aspectRatio: '1:1', fontFamily: "'Cinzel', serif", filterId: 'classic-bw' });
    expect(d.aspectRatio).toBe('1:1');
    expect(d.quote.fontFamily).toBe("'Cinzel', serif");
    expect(d.effects.filterId).toBe('classic-bw');
    expect(d.photos).toHaveLength(5);
    expect(Number.isInteger(d.seed)).toBe(true);
  });

  it('only uses values that are on the allow-lists', () => {
    const d = createDefaultDoc();
    expect(OPTIONS.aspectRatios).toContain(d.aspectRatio);
    expect(LAYOUT_TEMPLATES.map(t => t.id)).toContain(d.layoutId);
    expect(OPTIONS.frameColors).toContain(d.frameColor);
    expect(OPTIONS.fonts).toContain(d.quote.fontFamily);
    expect(OPTIONS.backdrops).toContain(d.quote.backdropStyle);
    expect(OPTIONS.textColors).toContain(d.quote.color);
    expect(FILTER_PRESETS.map(f => f.id)).toContain(d.effects.filterId);
    expect(OPTIONS.particleTypes).toContain(d.effects.particleType);
    expect(Object.keys(SPARKLE_TINTS)).toContain(d.effects.sparkleTint);
    expect(OPTIONS.durations).toContain(d.motion.duration);
    expect(OPTIONS.motionStyles).toContain(d.motion.style);
    d.photos.forEach(p => expect(ASSET_ID_RE.test(p.assetId)).toBe(true));
  });
});

describe('sanitizeDoc', () => {
  it('accepts a valid doc unchanged, with no issues', () => {
    const d = createDefaultDoc();
    d.layoutId = 'mosaic-5-gallery';
    d.photos[0] = { assetId: 'photo-abc-123', name: 'Us', scale: 1.5, panX: 0.2, panY: -0.1 };
    const { doc, issues } = sanitizeDoc(JSON.parse(JSON.stringify(d)));
    expect(issues).toBe(0);
    expect(doc).toEqual(d);
  });

  it('keeps default-doc slider values within their slider ranges', () => {
    const d = createDefaultDoc();
    SLIDER_BINDINGS.forEach(b => {
      const v = Math.round(b.get(d));
      expect(v, b.id).toBeGreaterThanOrEqual(b.min);
      expect(v, b.id).toBeLessThanOrEqual(b.max);
    });
  });

  it('replaces invalid enums, clamps numbers and counts every problem', () => {
    const { doc, issues } = sanitizeDoc({
      aspectRatio: '21:9', layoutId: 'nope', frameColor: 'red', borderWidth: 9999,
      quote: { fontFamily: 'evil, serif', posY: 5, eyebrow: 42 },
      effects: { filterId: 'x', particleType: 'bats' },
      motion: { duration: 7, textFade: 'yes' },
      seed: -1
    });
    expect(doc.aspectRatio).toBe(DEFAULT_PREFS.aspectRatio);
    expect(doc.layoutId).toBe('classic-3-split');
    expect(doc.frameColor).toBe('#1C1917');
    expect(doc.borderWidth).toBe(32);
    expect(doc.quote.posY).toBe(0.9);
    expect(doc.quote.fontFamily).toBe(DEFAULT_PREFS.fontFamily);
    expect(doc.motion.duration).toBe(8);
    // ratio, layout, frame, border clamp, font, posY clamp, eyebrow type, filter, particle, duration, textFade, seed
    expect(issues).toBe(12);
  });

  it('truncates long text and keeps markup as plain text (escaping happens at render)', () => {
    const { doc } = sanitizeDoc({ quote: { headline: 'x'.repeat(1000), coupleNames: '<b>A</b>' } });
    expect(doc.quote.headline).toHaveLength(400);
    expect(doc.quote.coupleNames).toBe('<b>A</b>');
  });

  it('rejects photo ids that could be paths, and clamps framing', () => {
    const { doc, issues } = sanitizeDoc({
      photos: [
        { assetId: '../../etc/passwd' },
        { assetId: 'photo-ok', name: 'n', scale: 99, panX: -9, panY: 'x' },
        null
      ]
    });
    expect(doc.photos[0].assetId).toBe('sample-0');
    expect(doc.photos[1]).toEqual({ assetId: 'photo-ok', name: 'n', scale: 2.5, panX: -0.5, panY: 0 });
    expect(doc.photos[2].assetId).toBe('sample-2');
    expect(issues).toBe(2);
  });

  it('treats non-objects as an empty design', () => {
    expect(sanitizeDoc('hello').issues).toBe(1);
    expect(sanitizeDoc([1, 2]).doc.layoutId).toBe('classic-3-split');
  });

  it('uses the given preferences for missing fields', () => {
    const { doc } = sanitizeDoc({}, { ...DEFAULT_PREFS, aspectRatio: '4:5' });
    expect(doc.aspectRatio).toBe('4:5');
  });
});

describe('migrateDoc', () => {
  it('passes current-version docs through', () => {
    const d = { a: 1 };
    expect(migrateDoc(d, DOC_SCHEMA_VERSION)).toBe(d);
    expect(migrateDoc(d, 99)).toBe(d);
  });
});

describe('preferences', () => {
  it('keeps only valid fields', () => {
    const clean = sanitizePrefs({ aspectRatio: '1:1', fontFamily: 'evil', lastTab: 'quotes', autosave: false, extra: 1 });
    expect(clean).toEqual({ ...DEFAULT_PREFS, aspectRatio: '1:1', lastTab: 'quotes', autosave: false });
  });
  it('rejects malformed storage records', () => {
    expect(migratePrefs(null)).toBeNull();
    expect(migratePrefs({ schemaVersion: 1 })).toBeNull();
    expect(sanitizePrefs(migratePrefs('x'))).toEqual({ ...DEFAULT_PREFS });
  });
});

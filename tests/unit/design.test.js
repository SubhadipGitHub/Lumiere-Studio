import { describe, expect, it } from 'vitest';
import { LAYOUT_TEMPLATES } from '../../src/data/catalog.js';
import { DEFAULT_PREFS, sanitizePrefs } from '../../src/model/defaults.js';
import { isIsoDate, sanitizeDoc } from '../../src/model/schema.js';
import { hexToRgb, isDarkColor, normalizeHex, relativeLuminance, rgbToHex } from '../../src/render/color.js';
import { layoutThumbnailSvg } from '../../src/render/thumbnail.js';

describe('colour helpers', () => {
  it('normalises hex input', () => {
    expect(normalizeHex('#3a7bd5')).toBe('#3A7BD5');
    expect(normalizeHex('abc')).toBe('#AABBCC');
    expect(normalizeHex('  #FFF ')).toBe('#FFFFFF');
    ['red', '#12345', '#GGGGGG', '', null, 42, 'url(x)'].forEach(v => expect(normalizeHex(v), String(v)).toBeNull());
  });
  it('converts between hex and rgb', () => {
    expect(hexToRgb('#1E8C5A')).toEqual([30, 140, 90]);
    expect(rgbToHex(30.4, 139.6, 300)).toBe('#1E8CFF');
  });
  it('uses WCAG relative luminance to pick dark or light secondary text', () => {
    expect(relativeLuminance('#000000')).toBe(0);
    expect(relativeLuminance('#FFFFFF')).toBe(1);
    expect(isDarkColor('#1C1917')).toBe(true);   // Deep Espresso swatch
    expect(isDarkColor('#3A3A8C')).toBe(true);   // a custom navy
    expect(isDarkColor('#F6D365')).toBe(false);  // Champagne Gold
  });
});

describe('layout thumbnails', () => {
  it('draws one shape per panel at the requested aspect ratio', () => {
    LAYOUT_TEMPLATES.forEach(tpl => {
      const svg = layoutThumbnailSvg(tpl, '4:5');
      expect(svg).toContain('viewBox="0 0 1080 1350"');
      const all = (svg.match(/<(rect|path)\b/g) || []).length;
      const sprockets = ((svg.split('fill-opacity="0.35"')[1] || '').match(/<rect\b/g) || []).length;
      expect(all - 1 /* background */ - sprockets, tpl.id).toBe(tpl.slotsCount);
    });
  });
  it('shows hearts, arches, tilted prints and filmstrip holes', () => {
    const byId = id => LAYOUT_TEMPLATES.find(t => t.id === id);
    expect(layoutThumbnailSvg(byId('cameo-inset'))).toMatch(/<path d="M\d+ \d+ C/);
    expect(layoutThumbnailSvg(byId('archway-duo'))).toMatch(/A\d+ \d+ 0 0 1/);
    expect(layoutThumbnailSvg(byId('polaroid-stack'))).toContain('rotate(');
    expect(layoutThumbnailSvg(byId('cinema-4-filmstrip'))).toContain('fill-opacity="0.35"');
    expect(layoutThumbnailSvg(byId('single-cinema'), '1:1', 'h-16')).toContain('class="h-16"');
  });
});

describe('schema v3: custom colours and wedding date', () => {
  it('accepts swatches, transparent matte and any hex colour (normalised)', () => {
    const { doc, issues } = sanitizeDoc({ frameColor: 'transparent', quote: { color: '#3a7bd5' } });
    expect(doc.frameColor).toBe('transparent');
    expect(doc.quote.color).toBe('#3A7BD5');
    expect(issues).toBe(0);
    const bad = sanitizeDoc({ frameColor: 'red; background:url(x)', quote: { color: 'blue' } });
    expect(bad.doc.frameColor).toBe('#1C1917');
    expect(bad.issues).toBe(2);
  });
  it('validates wedding dates and numerals', () => {
    expect(isIsoDate('2026-12-14')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('14/12/2026')).toBe(false);
    const ok = sanitizeDoc({ quote: { weddingDate: '2026-12-14', numerals: 'bengali' } });
    expect(ok.doc.quote).toMatchObject({ weddingDate: '2026-12-14', numerals: 'bengali' });
    const bad = sanitizeDoc({ quote: { weddingDate: 'soon', numerals: 'roman' } });
    expect(bad.doc.quote).toMatchObject({ weddingDate: '', numerals: 'latin' });
    expect(bad.issues).toBe(2);
  });
  it('remembers a custom text colour as a preference', () => {
    expect(sanitizePrefs({ textColor: '#3A7BD5' }).textColor).toBe('#3A7BD5');
    expect(sanitizePrefs({ textColor: 'javascript:x' }).textColor).toBe(DEFAULT_PREFS.textColor);
  });
});

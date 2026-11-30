import { describe, expect, it } from 'vitest';
import { FILTER_PRESETS, OPTIONS } from '../../src/data/catalog.js';
import { HEADLINE_FONTS, LINE_FONTS, canvasFontLoads, cssFont, headlineFont } from '../../src/render/fonts.js';
import { applyColorMatrix, filterToMatrix } from '../../src/render/grade.js';

const px = (...rgb) => new Uint8ClampedArray([...rgb, 255]);
const graded = (css, rgb) => Array.from(applyColorMatrix(px(...rgb), filterToMatrix(css)).slice(0, 3));

describe('colour-grade matrices (fallback when ctx.filter is unsupported)', () => {
  it('none is the identity', () => {
    expect(graded('none', [12, 130, 250])).toEqual([12, 130, 250]);
  });

  it('grayscale(1) gives equal channels at Rec.709 luminance', () => {
    const [r, g, b] = graded('grayscale(1)', [255, 0, 0]);
    expect(r).toBe(g);
    expect(g).toBe(b);
    expect(r).toBe(Math.round(0.2126 * 255));
  });

  it('brightness and contrast follow the CSS definitions', () => {
    expect(graded('brightness(0.5)', [200, 100, 50])).toEqual([100, 50, 25]);
    // contrast(c): v * c + 255 * (0.5 - 0.5c), clamped. 200 -> 236.25, 100 -> 86.25, 40 -> -3.75
    expect(graded('contrast(1.5)', [200, 100, 40])).toEqual([236, 86, 0]);
    expect(graded('contrast(0)', [10, 200, 90])).toEqual([128, 128, 128]);
  });

  it('saturate(1) and sepia(0) are no-ops', () => {
    expect(graded('saturate(1) sepia(0)', [40, 160, 220])).toEqual([40, 160, 220]);
  });

  it('applies functions left to right (order matters)', () => {
    // brightness then contrast != contrast then brightness
    expect(graded('brightness(0.5) contrast(2)', [200, 200, 200])).not.toEqual(graded('contrast(2) brightness(0.5)', [200, 200, 200]));
  });

  it('parses every colour-grade preset and keeps alpha', () => {
    FILTER_PRESETS.forEach(f => {
      const data = applyColorMatrix(px(120, 90, 60), filterToMatrix(f.css));
      expect(data[3], f.id).toBe(255);
      data.slice(0, 3).forEach(v => expect(v).toBeGreaterThanOrEqual(0));
    });
  });

  it('rejects unknown filter functions', () => {
    expect(() => filterToMatrix('hue-rotate(30)')).toThrow();
  });
});

describe('canvas fonts (#8, #14)', () => {
  it('configures every font the UI offers', () => {
    OPTIONS.fonts.forEach(f => expect(HEADLINE_FONTS[f], f).toBeTruthy());
  });

  it('never asks for faces the fonts do not ship (no faux italic / bold)', () => {
    expect(headlineFont("'Cinzel', serif").style).toBe('normal');
    expect(headlineFont("'Noto Serif Bengali', serif").style).toBe('normal');
    expect(headlineFont("'Plus Jakarta Sans', sans-serif").style).toBe('normal');
    ["'Great Vibes', cursive", "'Pinyon Script', cursive"].forEach(f => {
      expect(headlineFont(f)).toMatchObject({ style: 'normal', weight: 400, script: true });
    });
  });

  it('falls back to Noto Serif Bengali in every stack', () => {
    [...Object.values(HEADLINE_FONTS), ...Object.values(LINE_FONTS)].forEach(font => {
      expect(font.stack).toContain("'Noto Serif Bengali'");
    });
  });

  it('builds valid CSS font shorthands and preloads Bengali subsets', () => {
    expect(cssFont(LINE_FONTS.eyebrow, 24)).toBe("normal 700 24px 'Plus Jakarta Sans', 'Noto Serif Bengali', sans-serif");
    expect(canvasFontLoads().some(([, sample]) => /[ঀ-৿]/.test(sample))).toBe(true);
    expect(headlineFont('unknown')).toBe(HEADLINE_FONTS["'Cormorant Garamond', serif"]);
  });
});

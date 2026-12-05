import { describe, expect, it } from 'vitest';
import { LAYOUT_TEMPLATES } from '../../src/data/catalog.js';

// Canvas sizes for each aspect ratio (1080 wide) and the border slider range (pad = border * 2.4).
const SIZES = { '9:16': [1080, 1920], '4:5': [1080, 1350], '1:1': [1080, 1080] };
const BORDERS = [0, 10, 32];

const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe('LAYOUT_TEMPLATES geometry', () => {
  it('has 11 layouts with unique ids and 1-5 slots', () => {
    expect(LAYOUT_TEMPLATES).toHaveLength(11);
    expect(new Set(LAYOUT_TEMPLATES.map(t => t.id)).size).toBe(11);
    LAYOUT_TEMPLATES.forEach(t => expect(t.slotsCount).toBeGreaterThanOrEqual(1));
    LAYOUT_TEMPLATES.forEach(t => expect(t.slotsCount).toBeLessThanOrEqual(5));
  });

  for (const tpl of LAYOUT_TEMPLATES) {
    for (const [ratio, [w, h]] of Object.entries(SIZES)) {
      for (const border of BORDERS) {
        it(`${tpl.id} @ ${ratio}, border ${border}: one panel per slot, inside the canvas`, () => {
          const rects = tpl.getRects(w, h, border * 2.4);
          expect(rects).toHaveLength(tpl.slotsCount);
          rects.forEach(r => {
            expect(r.w).toBeGreaterThan(50);
            expect(r.h).toBeGreaterThan(50);
            expect(r.x).toBeGreaterThanOrEqual(0);
            expect(r.y).toBeGreaterThanOrEqual(0);
            expect(r.x + r.w).toBeLessThanOrEqual(w + 0.001);
            expect(r.y + r.h).toBeLessThanOrEqual(h + 0.001);
          });
        });

        // Polaroids are meant to overlap (a stack) and the cameo inset floats over the hero.
        if (!tpl.isPolaroid) {
          it(`${tpl.id} @ ${ratio}, border ${border}: panels don't overlap (except insets)`, () => {
            const rects = tpl.getRects(w, h, border * 2.4).filter(r => !r.isInset);
            for (let i = 0; i < rects.length; i++) {
              for (let j = i + 1; j < rects.length; j++) {
                expect(overlaps(rects[i], rects[j]), `panels ${i} and ${j}`).toBe(false);
              }
            }
          });
        }
      }
    }
  }
});

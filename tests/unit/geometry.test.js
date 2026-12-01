import { describe, expect, it } from 'vitest';
import { LAYOUT_TEMPLATES } from '../../src/data/catalog.js';
import { heartPolygon, panelAt, pointInPanel, pointInPolygon, unrotate } from '../../src/render/geometry.js';

const rect = { x: 100, y: 200, w: 400, h: 300 };

describe('pointInPanel (#17)', () => {
  it('plain rectangles', () => {
    expect(pointInPanel(rect, 300, 350)).toBe(true);
    expect(pointInPanel(rect, 99, 350)).toBe(false);
    expect(pointInPanel(rect, 300, 501)).toBe(false);
  });

  it('undoes rotation around the panel centre', () => {
    const tilted = { ...rect, angle: Math.PI / 2 }; // 400x300 turned into 300x400 on screen
    const [x, y] = unrotate(tilted, 300, 350);
    expect(x).toBeCloseTo(300);
    expect(y).toBeCloseTo(350);
    expect(pointInPanel(tilted, 300, 170)).toBe(true);   // above the unrotated box, inside the rotated one
    expect(pointInPanel(tilted, 120, 350)).toBe(false);  // inside the unrotated box, outside the rotated one
  });

  it('arch tops are round', () => {
    const arch = { x: 0, y: 0, w: 200, h: 400, shape: 'arch' };
    expect(pointInPanel(arch, 100, 5)).toBe(true);   // top of the arch
    expect(pointInPanel(arch, 4, 4)).toBe(false);    // square corner, outside the curve
    expect(pointInPanel(arch, 4, 300)).toBe(true);   // straight sides below
  });

  it('hearts exclude the corners of their box and the notch', () => {
    const heart = { x: 0, y: 0, w: 300, h: 300, shape: 'heart' };
    expect(pointInPanel(heart, 150, 180)).toBe(true);   // centre of the heart
    expect(pointInPanel(heart, 3, 3)).toBe(false);      // top-left corner of the box
    expect(pointInPanel(heart, 297, 297)).toBe(false);  // bottom-right corner
    expect(pointInPanel(heart, 150, 40)).toBe(false);   // the notch between the lobes
    expect(heartPolygon(heart).length).toBeGreaterThan(90);
  });

  it('pointInPolygon handles a simple square', () => {
    const square = [[0, 0], [10, 0], [10, 10], [0, 10]];
    expect(pointInPolygon(square, 5, 5)).toBe(true);
    expect(pointInPolygon(square, 15, 5)).toBe(false);
  });
});

describe('panelAt', () => {
  it('prefers the topmost panel (the cameo heart over the hero) but falls through outside its shape', () => {
    const cameo = LAYOUT_TEMPLATES.find(t => t.id === 'cameo-inset');
    const rects = cameo.getRects(1080, 1920, 24);
    const heart = rects[1];
    expect(panelAt(rects, heart.x + heart.w / 2, heart.y + heart.h * 0.6).index).toBe(1);
    expect(panelAt(rects, heart.x + 2, heart.y + 2).index).toBe(0);
    expect(panelAt(rects, 1, 1)).toBeNull(); // the matte border
  });

  it('finds every slot of every layout at its centre', () => {
    LAYOUT_TEMPLATES.forEach(tpl => {
      const rects = tpl.getRects(1080, 1920, 24);
      rects.forEach((r, i) => {
        if (tpl.isPolaroid) return; // stacked prints overlap by design
        const hit = panelAt(rects, r.x + r.w / 2, r.y + r.h * (r.shape === 'heart' ? 0.6 : 0.5));
        expect(hit && hit.index, `${tpl.id} slot ${i}`).toBe(i);
      });
    });
  });
});

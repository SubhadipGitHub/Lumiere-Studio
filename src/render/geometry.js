// Panel shape geometry shared by drawing (renderer.js) and hit-testing (ui/interaction.js), so a
// click lands on exactly what is drawn (#17). Pure: unit-tested.

// The heart panel as cubic Bézier segments: { start, curves: [[c1x, c1y, c2x, c2y, x, y], ...] }.
export function heartCurves(rect) {
  const { x, y, w, h } = rect;
  const cx = x + w / 2;
  return {
    start: [cx, y + h * 0.94],
    curves: [
      [cx - w * 0.56, y + h * 0.58, x, y + h * 0.22, cx - w * 0.25, y + h * 0.1],
      [cx - w * 0.1, y + h * 0.04, cx, y + h * 0.16, cx, y + h * 0.28],
      [cx, y + h * 0.16, cx + w * 0.1, y + h * 0.04, cx + w * 0.25, y + h * 0.1],
      [x + w, y + h * 0.22, cx + w * 0.56, y + h * 0.58, cx, y + h * 0.94]
    ]
  };
}

// Flattens the heart into a polygon (steps points per curve) for point-in-polygon tests.
export function heartPolygon(rect, steps = 24) {
  const { start, curves } = heartCurves(rect);
  const points = [start];
  let [x0, y0] = start;
  for (const [c1x, c1y, c2x, c2y, x, y] of curves) {
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const u = 1 - t;
      points.push([
        u * u * u * x0 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x,
        u * u * u * y0 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y
      ]);
    }
    [x0, y0] = [x, y];
  }
  return points;
}

// Even-odd ray casting.
export function pointInPolygon(points, px, py) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if ((yi > py) !== (yj > py) && px < ((xj - xi) * (py - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

// Undo a panel's rotation (around its centre) for a point.
export function unrotate(rect, x, y) {
  if (!rect.angle) return [x, y];
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  const cos = Math.cos(-rect.angle);
  const sin = Math.sin(-rect.angle);
  const dx = x - cx;
  const dy = y - cy;
  return [cx + dx * cos - dy * sin, cy + dx * sin + dy * cos];
}

// Is canvas point (x, y) on the panel as drawn (rotation and arch/heart/circle shapes included)?
export function pointInPanel(rect, x, y) {
  const [px, py] = unrotate(rect, x, y);
  if (px < rect.x || px > rect.x + rect.w || py < rect.y || py > rect.y + rect.h) return false;
  if (rect.shape === 'arch') {
    const r = rect.w / 2;
    const archCenterY = rect.y + r;
    if (rect.h > r && py < archCenterY) return (px - (rect.x + r)) ** 2 + (py - archCenterY) ** 2 <= r * r;
    return true;
  }
  if (rect.shape === 'circle') {
    const r = Math.min(rect.w, rect.h) / 2;
    return (px - (rect.x + rect.w / 2)) ** 2 + (py - (rect.y + rect.h / 2)) ** 2 <= r * r;
  }
  if (rect.shape === 'heart') return pointInPolygon(heartPolygon(rect), px, py);
  return true;
}

// Topmost panel under the point (later panels draw on top, e.g. the cameo inset), or null.
export function panelAt(rects, x, y) {
  for (let i = rects.length - 1; i >= 0; i--) {
    if (pointInPanel(rects[i], x, y)) return { index: i, rect: rects[i] };
  }
  return null;
}

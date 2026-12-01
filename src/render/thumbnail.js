// Layout picker thumbnails: an inline SVG drawn from the layout's real geometry (getRects, the
// shared heart curves, polaroid rotation), so the picker always shows exactly what renders, at the
// current aspect ratio. Pure: unit-tested. Output contains only numbers we generate (safe for innerHTML).
import { heartCurves } from './geometry.js';
import { canvasSizeFor } from './sizes.js';

const n = v => Math.round(v);

function panelShape(r) {
  if (r.shape === 'heart') {
    const { start, curves } = heartCurves(r);
    return `<path d="M${n(start[0])} ${n(start[1])} ${curves.map(c => `C${c.map(n).join(' ')}`).join(' ')}Z"/>`;
  }
  if (r.shape === 'arch' && r.h > r.w / 2) {
    const rad = r.w / 2;
    return `<path d="M${n(r.x)} ${n(r.y + r.h)}V${n(r.y + rad)}A${n(rad)} ${n(rad)} 0 0 1 ${n(r.x + r.w)} ${n(r.y + rad)}V${n(r.y + r.h)}Z"/>`;
  }
  return `<rect x="${n(r.x)}" y="${n(r.y)}" width="${n(r.w)}" height="${n(r.h)}" rx="${n(Math.min(r.w, r.h) * 0.05)}"/>`;
}

export function layoutThumbnailSvg(template, aspectRatio = '9:16', className = '') {
  const { w, h } = canvasSizeFor(aspectRatio);
  const rects = template.getRects(w, h, 24);
  const panels = rects.map(r => {
    const shape = panelShape(r);
    return r.angle
      ? `<g transform="rotate(${((r.angle * 180) / Math.PI).toFixed(2)} ${n(r.x + r.w / 2)} ${n(r.y + r.h / 2)})">${shape}</g>`
      : shape;
  }).join('');
  let sprockets = '';
  if (template.isFilmstrip) {
    for (let y = 40; y < h - 60; y += 110) sprockets += `<rect x="16" y="${y}" width="22" height="50" rx="6"/><rect x="${w - 38}" y="${y}" width="22" height="50" rx="6"/>`;
  }
  return `<svg viewBox="0 0 ${w} ${h}" class="${className}" aria-hidden="true" focusable="false">`
    + `<rect width="${w}" height="${h}" rx="64" fill="currentColor" fill-opacity="0.16"/>`
    + `<g fill="currentColor" fill-opacity="0.62">${panels}</g>`
    + (sprockets ? `<g fill="currentColor" fill-opacity="0.35">${sprockets}</g>` : '')
    + '</svg>';
}

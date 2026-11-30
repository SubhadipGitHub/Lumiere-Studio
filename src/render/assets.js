// Render-ready photo sources (#11, #12). Before this, every frame drew the full-resolution photo
// through ctx.filter (and a 36px blur for backdrops): the most expensive work, repeated 60x/s
// although its result never changes. Now each photo is downscaled once and its colour grade is
// baked once per filter; the blurred backdrop is baked once per canvas size. Per frame there is
// just a plain drawImage.
//
// Caches are WeakMaps keyed by the decoded <img>, so they disappear with the photo asset.
import { applyColorMatrix, filterToMatrix } from './grade.js';

// Longest side kept for drawing. The largest panel is 1080x1920 and framing zoom goes to 2.5x;
// 2400px keeps full detail up to ~1.25x zoom on a full-bleed panel while bounding memory
// (~23 MB per graded photo instead of ~48 MB for a 12 MP original).
export const MAX_SOURCE_SIDE = 2400;

let filterSupport = null;
export function supportsCanvasFilter() {
  if (filterSupport === null) {
    const probe = document.createElement('canvas').getContext('2d');
    filterSupport = !!probe && 'filter' in probe && ((probe.filter = 'blur(2px)'), probe.filter === 'blur(2px)');
  }
  return filterSupport;
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

const sourceSize = img => {
  const scale = Math.min(1, MAX_SOURCE_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
  return { w: Math.round(img.naturalWidth * scale), h: Math.round(img.naturalHeight * scale) };
};

const graded = new WeakMap(); // img -> { css, canvas }

// The photo downscaled and colour-graded with `css` (a FILTER_PRESETS css string), cached.
export function gradedSource(img, css) {
  const hit = graded.get(img);
  if (hit && hit.css === css) return hit.canvas;
  const { w, h } = sourceSize(img);
  const out = makeCanvas(w, h);
  const octx = out.getContext('2d');
  octx.imageSmoothingQuality = 'high';
  if (css && css !== 'none') {
    if (supportsCanvasFilter()) {
      octx.filter = css;
      octx.drawImage(img, 0, 0, w, h);
      octx.filter = 'none';
    } else {
      octx.drawImage(img, 0, 0, w, h);
      const pixels = octx.getImageData(0, 0, w, h);
      applyColorMatrix(pixels.data, filterToMatrix(css));
      octx.putImageData(pixels, 0, 0);
    }
  } else {
    octx.drawImage(img, 0, 0, w, h);
  }
  graded.set(img, { css, canvas: out });
  return out;
}

const backdrops = new WeakMap(); // img -> { key, canvas }
const BACKDROP_CSS = 'blur(36px) brightness(0.62) saturate(1.15)';

// Full-canvas blurred, darkened backdrop (Photo Blur matte / polaroid layout), cached per size.
export function blurredBackdrop(img, w, h) {
  const key = `${w}x${h}`;
  const hit = backdrops.get(img);
  if (hit && hit.key === key) return hit.canvas;

  const aspect = img.naturalWidth / img.naturalHeight;
  let bw;
  let bh;
  if (aspect > w / h) {
    bh = h * 1.15;
    bw = bh * aspect;
  } else {
    bw = w * 1.15;
    bh = bw / aspect;
  }
  const out = makeCanvas(w, h);
  const octx = out.getContext('2d');
  octx.fillStyle = '#1C1917';
  octx.fillRect(0, 0, w, h);
  if (supportsCanvasFilter()) {
    octx.filter = BACKDROP_CSS;
    octx.drawImage(img, (w - bw) / 2, (h - bh) / 2, bw, bh);
    octx.filter = 'none';
  } else {
    // No ctx.filter: blur by downscaling to ~1/24 and back up with smoothing, then grade.
    const small = makeCanvas(w / 24, h / 24);
    const sctx = small.getContext('2d');
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(img, (w - bw) / 2 / 24, (h - bh) / 2 / 24, bw / 24, bh / 24);
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(small, 0, 0, w, h);
    const pixels = octx.getImageData(0, 0, w, h);
    applyColorMatrix(pixels.data, filterToMatrix('brightness(0.62) saturate(1.15)'));
    octx.putImageData(pixels, 0, 0);
  }
  backdrops.set(img, { key, canvas: out });
  return out;
}

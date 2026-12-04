// Shared maths for layer effects. Not an effect itself (index.js does not list it). Pure.
//
// Every effect draws with the `env` the renderer passes in (renderer.js drawLayerEffect):
//   w, h        canvas size (the design's full export size; thumbnails scale the context instead)
//   t           seconds into the reel        duration  reel length (s)
//   loop        seamless loop is on          poster    a still (PNG, thumbnails): no reveal, no dip
//   strength    0..1 from the slider         seed      the design's seed (use mulberry32, never Math.random)
//   matte       { color, solid }: the frame colour (solid) or the blurred-photo matte (not solid; color is a dark stand-in)
//   fillMatte(rule)   fill the current path with the matte (colour or blurred photo); rule 'evenodd' for cut-outs
//   photo(i)    the graded source canvas of photo slot i (or null)
// Effects must be deterministic (same design + t = same pixels) and loop-safe: in a seamless loop the
// frame at t = duration must equal the frame at t = 0.

export const clamp01 = v => Math.max(0, Math.min(1, v));
export const easeInOut = v => 0.5 - 0.5 * Math.cos(Math.PI * clamp01(v));

// The cut-out window: centred above the middle, so the quote fits between the window and the
// Reels caption zone (posY ~0.75 in a 9:16 reel). ratio = window width / height.
export const WINDOW_CENTER_Y = 0.42;
export function windowBox(w, h, strength, ratio) {
  const maxW = w * 0.9;
  const maxH = h * 0.58;
  const size = 0.55 + 0.45 * clamp01(strength);
  const bw = Math.min(maxW, maxH * ratio) * size;
  const bh = bw / ratio;
  return { x: (w - bw) / 2, y: h * WINDOW_CENTER_Y - bh / 2, w: bw, h: bh };
}

// How far a reveal is open (0 closed .. 1 open), from t and the open time in seconds. Stills are
// always open. A seamless loop closes again at the end, so the last frame matches the first.
export function revealAmount(env, openSecs, { closeAtEnd = false } = {}) {
  if (env.poster) return 1;
  let a = clamp01(env.t / openSecs);
  if (env.loop || closeAtEnd) a = Math.min(a, clamp01((env.duration - env.t) / openSecs));
  return easeInOut(a);
}

// A hairline accent that reads on light and dark mattes.
export function accentFor(matte) {
  const hex = /^#[0-9A-F]{6}$/i.test(matte.color) ? matte.color : '#1C1917';
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  const light = (0.299 * r + 0.587 * g + 0.114 * b) > 150;
  return light ? 'rgba(160, 120, 60, 0.75)' : 'rgba(246, 211, 101, 0.8)';
}

// Double hairline along a path (drawn by `trace`), like a gilt mount.
export function gildEdge(ctx, trace, matte, width) {
  ctx.save();
  ctx.strokeStyle = accentFor(matte);
  ctx.lineWidth = Math.max(2, width * 0.0035);
  ctx.beginPath();
  trace(0);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = Math.max(1, width * 0.0018);
  ctx.beginPath();
  trace(width * 0.014);
  ctx.stroke();
  ctx.restore();
}

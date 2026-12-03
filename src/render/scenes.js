// Illustrated sample scenes for templates (ids and names: data/scenes.js). Each is painted once
// on the device from shapes and gradients (no image files, nothing fetched), seeded so it looks
// the same every time, and registered as a photo asset `sample-<id>`. Like the default
// placeholders they are never saved: a design that uses them simply repaints them when opened.
import { mulberry32 } from '../core/util.js';
import { SCENE_IDS, sceneAssetId, sceneIdOf } from '../data/scenes.js';
import { photoAssets } from '../model/store.js';
import { templateSeed } from '../model/templates.js';

export const SCENE_W = 720;
export const SCENE_H = 960;
const W = SCENE_W;
const H = SCENE_H;
const TAU = Math.PI * 2;

// ---- drawing helpers ----

function linear(c, stops, x0 = 0, y0 = 0, x1 = 0, y1 = H) {
  const g = c.createLinearGradient(x0, y0, x1, y1);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

function fillAll(c, style) {
  c.fillStyle = style;
  c.fillRect(0, 0, W, H);
}

// Soft round light: rgb is 'r, g, b'.
function glow(c, x, y, r, rgb, alpha) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, `rgba(${rgb}, ${alpha})`);
  g.addColorStop(1, `rgba(${rgb}, 0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
}

// A rolling ridge line from the left edge to the right, filled down to the bottom.
function ridge(c, baseY, amp, color, phase = 0, freq = 1) {
  c.beginPath();
  c.moveTo(0, H);
  for (let x = 0; x <= W; x += 12) {
    const y = baseY + Math.sin(x / W * TAU * freq + phase) * amp + Math.sin(x / W * TAU * freq * 2.7 + phase * 1.7) * amp * 0.35;
    c.lineTo(x, y);
  }
  c.lineTo(W, H);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Jagged mountain range.
function peaks(c, rand, baseY, height, color, count) {
  c.beginPath();
  c.moveTo(0, H);
  c.lineTo(0, baseY);
  const step = W / count;
  for (let i = 0; i <= count; i++) {
    const x = i * step;
    c.lineTo(x - step * 0.5, baseY - height * (0.55 + rand() * 0.45));
    c.lineTo(x, baseY - height * (0.15 + rand() * 0.2));
  }
  c.lineTo(W, H);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

// Silhouette of a couple holding hands; (x, ground) is the point between their feet.
function couple(c, x, ground, s, color, { close = false } = {}) {
  const gap = (close ? 26 : 34) * s;
  const gx = x - gap;
  const bx = x + gap;
  const handY = ground - 150 * s;
  c.save();
  c.fillStyle = color;
  c.strokeStyle = color;
  c.lineCap = 'round';

  // Groom
  c.beginPath();
  c.arc(gx + (close ? 6 * s : 0), ground - 262 * s, 21 * s, 0, TAU);
  c.fill();
  c.beginPath();
  c.moveTo(gx - 30 * s, ground - 228 * s);
  c.quadraticCurveTo(gx, ground - 246 * s, gx + 30 * s, ground - 228 * s);
  c.lineTo(gx + 25 * s, ground - 128 * s);
  c.lineTo(gx - 25 * s, ground - 128 * s);
  c.closePath();
  c.fill();
  c.fillRect(gx - 24 * s, ground - 132 * s, 21 * s, 132 * s);
  c.fillRect(gx + 3 * s, ground - 132 * s, 21 * s, 132 * s);
  c.beginPath();
  c.moveTo(gx - 30 * s, ground - 226 * s);
  c.lineTo(gx - 39 * s, ground - 146 * s);
  c.lineTo(gx - 28 * s, ground - 142 * s);
  c.lineTo(gx - 21 * s, ground - 214 * s);
  c.closePath();
  c.fill();
  c.lineWidth = 13 * s;
  c.beginPath();
  c.moveTo(gx + 22 * s, ground - 222 * s);
  c.lineTo(x, handY);
  c.stroke();

  // Bride
  const tilt = close ? -6 * s : 0;
  c.beginPath();
  c.arc(bx + tilt, ground - 250 * s, 19 * s, 0, TAU);
  c.fill();
  c.beginPath();
  c.arc(bx + tilt + 15 * s, ground - 262 * s, 10 * s, 0, TAU); // hair bun
  c.fill();
  c.beginPath();
  c.moveTo(bx - 22 * s, ground - 220 * s);
  c.quadraticCurveTo(bx, ground - 234 * s, bx + 22 * s, ground - 220 * s);
  c.lineTo(bx + 13 * s, ground - 168 * s);
  c.lineTo(bx - 13 * s, ground - 168 * s);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(bx - 13 * s, ground - 172 * s);
  c.bezierCurveTo(bx - 30 * s, ground - 110 * s, bx - 58 * s, ground - 40 * s, bx - 70 * s, ground);
  c.lineTo(bx + 68 * s, ground);
  c.bezierCurveTo(bx + 56 * s, ground - 40 * s, bx + 28 * s, ground - 110 * s, bx + 13 * s, ground - 172 * s);
  c.closePath();
  c.fill();
  c.beginPath();
  c.moveTo(bx + 21 * s, ground - 216 * s);
  c.lineTo(bx + 31 * s, ground - 150 * s);
  c.lineTo(bx + 21 * s, ground - 148 * s);
  c.lineTo(bx + 14 * s, ground - 200 * s);
  c.closePath();
  c.fill();
  c.lineWidth = 11 * s;
  c.beginPath();
  c.moveTo(bx - 19 * s, ground - 216 * s);
  c.lineTo(x, handY);
  c.stroke();
  // Flowing veil / dupatta, translucent
  c.globalAlpha = 0.55;
  c.beginPath();
  c.moveTo(bx + tilt + 4 * s, ground - 270 * s);
  c.bezierCurveTo(bx + 70 * s, ground - 230 * s, bx + 82 * s, ground - 120 * s, bx + 104 * s, ground - 34 * s);
  c.lineTo(bx + 78 * s, ground - 30 * s);
  c.bezierCurveTo(bx + 62 * s, ground - 110 * s, bx + 44 * s, ground - 200 * s, bx + tilt + 10 * s, ground - 244 * s);
  c.closePath();
  c.fill();
  c.restore();
}

function stars(c, rand, count, maxY, rgb = '255, 252, 240') {
  for (let i = 0; i < count; i++) {
    const x = rand() * W;
    const y = rand() * maxY;
    const r = 0.5 + rand() * rand() * 2.2;
    c.fillStyle = `rgba(${rgb}, ${0.35 + rand() * 0.65})`;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
    if (r > 1.9) glow(c, x, y, r * 7, rgb, 0.25);
  }
}

function bokeh(c, rand, count, palette, minR = 14, maxR = 70) {
  for (let i = 0; i < count; i++) {
    const x = rand() * W;
    const y = rand() * H;
    const r = minR + rand() * (maxR - minR);
    const rgb = palette[Math.floor(rand() * palette.length)];
    const a = 0.08 + rand() * 0.3;
    const g = c.createRadialGradient(x, y, r * 0.2, x, y, r);
    g.addColorStop(0, `rgba(${rgb}, ${a})`);
    g.addColorStop(0.85, `rgba(${rgb}, ${a * 0.8})`);
    g.addColorStop(1, `rgba(${rgb}, 0)`);
    c.fillStyle = g;
    c.beginPath();
    c.arc(x, y, r, 0, TAU);
    c.fill();
  }
}

// A drooping string of lights between two points.
function stringLights(c, x0, y0, x1, y1, sag, bulbs, rgb = '255, 214, 140') {
  const mx = (x0 + x1) / 2;
  const my = Math.max(y0, y1) + sag;
  c.strokeStyle = 'rgba(30, 20, 14, 0.7)';
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(x0, y0);
  c.quadraticCurveTo(mx, my, x1, y1);
  c.stroke();
  for (let i = 1; i < bulbs; i++) {
    const t = i / bulbs;
    const x = (1 - t) ** 2 * x0 + 2 * (1 - t) * t * mx + t * t * x1;
    const y = (1 - t) ** 2 * y0 + 2 * (1 - t) * t * my + t * t * y1;
    glow(c, x, y + 6, 26, rgb, 0.55);
    c.fillStyle = `rgba(${rgb}, 1)`;
    c.beginPath();
    c.arc(x, y + 6, 4.5, 0, TAU);
    c.fill();
  }
}

function petal(c, x, y, size, rot, color) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, -size);
  c.bezierCurveTo(size * 0.9, -size * 0.6, size * 0.7, size * 0.7, 0, size);
  c.bezierCurveTo(-size * 0.7, size * 0.7, -size * 0.9, -size * 0.6, 0, -size);
  c.fill();
  c.fillStyle = 'rgba(255, 255, 255, 0.18)';
  c.beginPath();
  c.ellipse(-size * 0.2, -size * 0.25, size * 0.18, size * 0.45, 0.3, 0, TAU);
  c.fill();
  c.restore();
}

// Layered flower (peony / rose): rings of petals from pale outside to deep inside.
function flower(c, x, y, r, colors, rand) {
  const layers = colors.length;
  for (let l = 0; l < layers; l++) {
    const lr = r * (1 - l / (layers + 0.6));
    const n = 7 + (layers - l) * 2;
    const off = rand() * TAU;
    c.fillStyle = colors[l];
    for (let i = 0; i < n; i++) {
      const a = off + (i / n) * TAU;
      c.save();
      c.translate(x + Math.cos(a) * lr * 0.45, y + Math.sin(a) * lr * 0.45);
      c.rotate(a);
      c.beginPath();
      c.ellipse(0, 0, lr * 0.55, lr * 0.36, 0, 0, TAU);
      c.fill();
      c.restore();
    }
  }
  c.fillStyle = colors[layers - 1];
  c.beginPath();
  c.arc(x, y, r * 0.16, 0, TAU);
  c.fill();
}

function leaf(c, x, y, len, rot, color) {
  c.save();
  c.translate(x, y);
  c.rotate(rot);
  c.fillStyle = color;
  c.beginPath();
  c.moveTo(0, 0);
  c.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
  c.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
  c.fill();
  c.strokeStyle = 'rgba(255, 255, 255, 0.25)';
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(len * 0.08, 0);
  c.lineTo(len * 0.9, 0);
  c.stroke();
  c.restore();
}

// Marigold: a ruffled ball of small petals.
function marigold(c, x, y, r, rand) {
  const deep = ['#E8731C', '#F28C28', '#F5A524'];
  const light = ['#F7C531', '#FBD34D', '#F9B233'];
  const set = rand() < 0.5 ? deep : light;
  glow(c, x, y, r * 1.6, '40, 10, 0', 0.25);
  for (let ring = 3; ring >= 1; ring--) {
    const rr = r * ring / 3;
    const n = 6 + ring * 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + ring;
      c.fillStyle = set[(i + ring) % set.length];
      c.beginPath();
      c.arc(x + Math.cos(a) * rr * 0.62, y + Math.sin(a) * rr * 0.62, rr * 0.42, 0, TAU);
      c.fill();
    }
  }
  c.fillStyle = 'rgba(120, 50, 0, 0.35)';
  c.beginPath();
  c.arc(x, y, r * 0.18, 0, TAU);
  c.fill();
}

function star4(c, x, y, r, color) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const rr = i % 2 === 0 ? r : r * 0.22;
    const a = (i / 8) * TAU - Math.PI / 2;
    c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  c.closePath();
  c.fill();
}

function heartPath(c, cx, cy, size) {
  c.beginPath();
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * TAU;
    const x = 16 * Math.sin(t) ** 3;
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    c.lineTo(cx + x * size / 16, cy - y * size / 16);
  }
  c.closePath();
}

// roundRect where supported (older Safari lacks it), else a plain rectangle.
function roundedRect(c, x, y, w, h, r) {
  c.beginPath();
  if (c.roundRect) c.roundRect(x, y, w, h, r);
  else c.rect(x, y, w, h);
}

function vignette(c, strength = 0.45) {
  const g = c.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, H * 0.75);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, `rgba(0, 0, 0, ${strength})`);
  fillAll(c, g);
}

// ---- the scenes ----

const PAINTERS = {
  sunset(c, rand) {
    fillAll(c, linear(c, [[0, '#2B1B3D'], [0.35, '#7A2E5B'], [0.58, '#D9636B'], [0.72, '#F4A261'], [0.8, '#FFD98E']]));
    glow(c, W * 0.62, H * 0.66, 340, '255, 214, 140', 0.6);
    c.fillStyle = '#FFE7B0';
    c.beginPath();
    c.arc(W * 0.62, H * 0.67, 64, 0, TAU);
    c.fill();
    c.strokeStyle = 'rgba(40, 14, 30, 0.7)';
    c.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const bx = W * (0.15 + rand() * 0.5);
      const by = H * (0.2 + rand() * 0.25);
      const s = 8 + rand() * 10;
      c.beginPath();
      c.moveTo(bx - s, by - s * 0.4);
      c.quadraticCurveTo(bx - s * 0.4, by - s * 0.6, bx, by);
      c.quadraticCurveTo(bx + s * 0.4, by - s * 0.6, bx + s, by - s * 0.4);
      c.stroke();
    }
    ridge(c, H * 0.71, 20, '#8A3A55', 0.4, 1.2);
    ridge(c, H * 0.77, 26, '#5A2240', 2.1, 0.9);
    ridge(c, H * 0.86, 14, '#2A1224', 4.0, 0.7);
    couple(c, W * 0.42, H * 0.87, 0.95, '#1A0B16');
  },

  beach(c, rand) {
    const horizon = H * 0.58;
    fillAll(c, linear(c, [[0, '#4B3B7A'], [0.3, '#9A5C9C'], [0.5, '#E08AA0'], [0.58, '#F7B39B']]));
    glow(c, W * 0.5, horizon, 300, '255, 210, 170', 0.6);
    c.save();
    c.beginPath();
    c.rect(0, 0, W, horizon);
    c.clip();
    c.fillStyle = '#FFE2BC';
    c.beginPath();
    c.arc(W * 0.5, horizon + 8, 62, 0, TAU);
    c.fill();
    c.restore();
    c.fillStyle = linear(c, [[0, '#7B6AA8'], [1, '#3A356A']], 0, horizon, 0, H * 0.8);
    c.fillRect(0, horizon, W, H * 0.22);
    for (let i = 0; i < 70; i++) {
      const y = horizon + 6 + rand() * H * 0.2;
      const spread = 40 + (y - horizon) * 0.9;
      const x = W * 0.5 + (rand() - 0.5) * spread * 2;
      c.fillStyle = `rgba(255, 220, 190, ${0.15 + rand() * 0.45})`;
      c.fillRect(x, y, 12 + rand() * 40, 2);
    }
    c.fillStyle = linear(c, [[0, '#E9BE94'], [1, '#B98260']], 0, H * 0.78, 0, H);
    c.beginPath();
    c.moveTo(0, H * 0.8);
    for (let x = 0; x <= W; x += 20) c.lineTo(x, H * 0.8 + Math.sin(x / 60) * 6);
    c.lineTo(W, H);
    c.lineTo(0, H);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    c.lineWidth = 3;
    c.beginPath();
    for (let x = 0; x <= W; x += 20) c.lineTo(x, H * 0.8 + Math.sin(x / 60) * 6);
    c.stroke();
    couple(c, W * 0.34, H * 0.94, 0.85, '#2A1A2E');
  },

  starry(c, rand) {
    fillAll(c, linear(c, [[0, '#060A1D'], [0.55, '#16224A'], [1, '#3B3F72']]));
    c.save();
    c.translate(W / 2, H * 0.4);
    c.rotate(-0.6);
    const band = c.createRadialGradient(0, 0, 10, 0, 0, W * 0.7);
    band.addColorStop(0, 'rgba(200, 190, 255, 0.16)');
    band.addColorStop(1, 'rgba(200, 190, 255, 0)');
    c.scale(1, 0.28);
    c.fillStyle = band;
    c.beginPath();
    c.arc(0, 0, W * 0.7, 0, TAU);
    c.fill();
    c.restore();
    stars(c, rand, 320, H * 0.8);
    glow(c, W * 0.74, H * 0.17, 150, '250, 245, 220', 0.35);
    c.fillStyle = '#F6F1DE';
    c.beginPath();
    c.arc(W * 0.74, H * 0.17, 44, 0, TAU);
    c.fill();
    c.fillStyle = 'rgba(180, 175, 160, 0.35)';
    [[-12, -8, 9], [10, 6, 7], [4, -16, 5], [-6, 14, 6]].forEach(([dx, dy, r]) => {
      c.beginPath();
      c.arc(W * 0.74 + dx, H * 0.17 + dy, r, 0, TAU);
      c.fill();
    });
    ridge(c, H * 0.8, 30, '#0B0F24', 1.2, 0.8);
    couple(c, W * 0.42, H * 0.83, 0.9, '#04050D', { close: true });
  },

  bokeh(c, rand) {
    const g = c.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, H * 0.8);
    g.addColorStop(0, '#5A3418');
    g.addColorStop(1, '#100804');
    fillAll(c, g);
    bokeh(c, rand, 90, ['255, 200, 120', '255, 170, 90', '255, 230, 170', '255, 150, 110']);
    stringLights(c, -20, H * 0.06, W + 20, H * 0.1, 120, 14);
    stringLights(c, -20, H * 0.2, W + 20, H * 0.16, 90, 12, '255, 235, 190');
    glow(c, W / 2, H * 0.72, 260, '255, 190, 110', 0.35);
    couple(c, W / 2, H * 0.97, 1.25, '#0C0604', { close: true });
  },

  rings(c, rand) {
    fillAll(c, linear(c, [[0, '#F8E6DF'], [1, '#E6BDB3']]));
    for (let i = 0; i < 9; i++) petal(c, rand() * W, rand() * H, 16 + rand() * 18, rand() * TAU, `rgba(214, 102, 124, ${0.35 + rand() * 0.4})`);
    c.save();
    c.filter = 'blur(14px)';
    c.fillStyle = 'rgba(90, 40, 30, 0.22)';
    c.beginPath();
    c.ellipse(W * 0.52, H * 0.66, 210, 36, 0, 0, TAU);
    c.fill();
    c.restore();
    const gold = (x0, y0, x1, y1) => linear(c, [[0, '#8C6A2F'], [0.35, '#F7E3A1'], [0.6, '#C99A3E'], [1, '#FFF1C8']], x0, y0, x1, y1);
    const ring = (x, y, start, end) => {
      c.strokeStyle = gold(x - 130, y - 130, x + 130, y + 130);
      c.lineWidth = 26;
      c.beginPath();
      c.ellipse(x, y, 118, 104, -0.2, start, end);
      c.stroke();
      c.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(x, y, 110, 96, -0.2, start + 0.3, Math.min(end, start + 1.6));
      c.stroke();
    };
    ring(W * 0.42, H * 0.5, 0, TAU);
    ring(W * 0.62, H * 0.45, 0, TAU);
    ring(W * 0.42, H * 0.5, -0.45, 0.35); // re-draw the front of ring 1 over ring 2: interlocked
    const dx = W * 0.62 - 10;
    const dy = H * 0.45 - 120;
    c.fillStyle = linear(c, [[0, '#FFFFFF'], [0.5, '#D7ECFF'], [1, '#9EC9F2']], dx - 26, dy - 26, dx + 26, dy + 26);
    c.beginPath();
    c.moveTo(dx - 26, dy - 6);
    c.lineTo(dx - 14, dy - 22);
    c.lineTo(dx + 14, dy - 22);
    c.lineTo(dx + 26, dy - 6);
    c.lineTo(dx, dy + 22);
    c.closePath();
    c.fill();
    c.strokeStyle = 'rgba(120, 150, 190, 0.6)';
    c.lineWidth = 1.5;
    c.stroke();
    glow(c, dx + 4, dy - 16, 70, '255, 255, 255', 0.5);
    star4(c, dx + 18, dy - 26, 22, 'rgba(255, 255, 255, 0.95)');
  },

  mandap(c, rand) {
    fillAll(c, linear(c, [[0, '#6E1423'], [1, '#2E0710']]));
    const left = W * 0.14;
    const right = W * 0.86;
    const shoulder = H * 0.44;
    const archPath = () => {
      c.beginPath();
      c.moveTo(left, H);
      c.lineTo(left, shoulder);
      c.quadraticCurveTo(left, H * 0.18, W / 2, H * 0.1);
      c.quadraticCurveTo(right, H * 0.18, right, shoulder);
      c.lineTo(right, H);
      c.closePath();
    };
    archPath();
    c.fillStyle = linear(c, [[0, '#C2482F'], [0.6, '#8A1E22'], [1, '#4A0C14']]);
    c.fill();
    c.save();
    archPath();
    c.clip();
    glow(c, W / 2, H * 0.62, 320, '255, 190, 100', 0.45);
    c.restore();
    archPath();
    c.strokeStyle = '#E8B84A';
    c.lineWidth = 16;
    c.stroke();
    c.strokeStyle = 'rgba(255, 230, 160, 0.6)';
    c.lineWidth = 3;
    c.save();
    c.translate(W / 2, H * 0.55);
    c.scale(0.9, 0.94);
    c.translate(-W / 2, -H * 0.55);
    archPath();
    c.stroke();
    c.restore();
    // Hanging marigold strings
    for (let x = 30; x < W; x += 58) {
      const len = 180 + rand() * 260;
      for (let y = 14; y < len; y += 22) marigold(c, x + Math.sin(y / 40) * 3, y, 12, rand);
    }
    // Swag garland along the top
    for (let i = 0; i <= 30; i++) {
      const t = i / 30;
      marigold(c, t * W, 26 + Math.sin(t * Math.PI * 4) * -18 + 30, 14, rand);
    }
    // Diyas
    for (let i = 0; i < 7; i++) {
      const x = W * (0.12 + i * 0.127);
      const y = H * 0.93;
      glow(c, x, y - 18, 60, '255, 180, 80', 0.6);
      c.fillStyle = '#B5652B';
      c.beginPath();
      c.ellipse(x, y, 22, 9, 0, 0, Math.PI);
      c.fill();
      c.fillStyle = '#FFD27A';
      c.beginPath();
      c.moveTo(x, y - 30);
      c.quadraticCurveTo(x + 8, y - 12, x, y - 4);
      c.quadraticCurveTo(x - 8, y - 12, x, y - 30);
      c.fill();
    }
  },

  florals(c, rand) {
    fillAll(c, linear(c, [[0, '#FAF3EA'], [1, '#F1E2D6']]));
    const pinks = [['#F6D6D9', '#EFB3BC', '#E08C9C', '#C9637A'], ['#FBE7DC', '#F5C7B2', '#EBA18A', '#D47A66'], ['#FFF4EE', '#F7DCD4', '#EDBFB4', '#D99A92']];
    const clusters = [[W * 0.12, H * 0.1, 1.15], [W * 0.88, H * 0.9, 1.15], [W * 0.9, H * 0.12, 0.7], [W * 0.1, H * 0.88, 0.7]];
    clusters.forEach(([cx, cy, s]) => {
      for (let i = 0; i < 9; i++) leaf(c, cx + (rand() - 0.5) * 180 * s, cy + (rand() - 0.5) * 180 * s, (70 + rand() * 60) * s, rand() * TAU, rand() < 0.5 ? '#8FA37E' : '#6E8B66');
      for (let i = 0; i < 5; i++) {
        flower(c, cx + (rand() - 0.5) * 200 * s, cy + (rand() - 0.5) * 200 * s, (50 + rand() * 40) * s, pinks[Math.floor(rand() * pinks.length)], rand);
      }
    });
    for (let i = 0; i < 14; i++) {
      c.fillStyle = `rgba(214, 140, 150, ${0.3 + rand() * 0.3})`;
      c.beginPath();
      c.arc(W * (0.2 + rand() * 0.6), H * (0.2 + rand() * 0.6), 3 + rand() * 4, 0, TAU);
      c.fill();
    }
  },

  city(c, rand) {
    fillAll(c, linear(c, [[0, '#1B1446'], [0.45, '#5B3A88'], [0.78, '#E58C8A']]));
    stars(c, rand, 60, H * 0.35);
    const skyline = (base, color, minH, maxH, lit) => {
      let x = -10;
      while (x < W) {
        const bw = 40 + rand() * 60;
        const bh = minH + rand() * (maxH - minH);
        c.fillStyle = color;
        c.fillRect(x, base - bh, bw, bh + 2);
        if (lit) {
          for (let wy = base - bh + 12; wy < base - 10; wy += 18) {
            for (let wx = x + 8; wx < x + bw - 10; wx += 14) {
              if (rand() < 0.45) {
                c.fillStyle = `rgba(255, ${190 + Math.floor(rand() * 50)}, 120, ${0.5 + rand() * 0.5})`;
                c.fillRect(wx, wy, 6, 9);
              }
            }
          }
        }
        x += bw + 4;
      }
    };
    skyline(H * 0.8, '#3A2A70', 120, 360, false);
    skyline(H * 0.82, '#151030', 90, 300, true);
    c.fillStyle = '#0D0A1E';
    c.fillRect(0, H * 0.82, W, H * 0.18);
    c.strokeStyle = 'rgba(255, 200, 150, 0.35)';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(0, H * 0.9);
    c.lineTo(W, H * 0.9);
    c.stroke();
    for (let x = 20; x < W; x += 60) {
      c.beginPath();
      c.moveTo(x, H * 0.9);
      c.lineTo(x, H * 0.95);
      c.stroke();
    }
    couple(c, W * 0.62, H * 0.96, 0.9, '#05040C', { close: true });
  },

  mountains(c, rand) {
    fillAll(c, linear(c, [[0, '#9DB4CF'], [0.4, '#E9C9C0'], [0.6, '#F7E2C4']]));
    glow(c, W * 0.3, H * 0.48, 260, '255, 236, 200', 0.7);
    peaks(c, rand, H * 0.58, 260, '#B7C2D6', 5);
    fillAll(c, linear(c, [[0.5, 'rgba(255, 255, 255, 0)'], [0.62, 'rgba(255, 255, 255, 0.45)'], [0.7, 'rgba(255, 255, 255, 0)']]));
    peaks(c, rand, H * 0.7, 240, '#8494B0', 4);
    fillAll(c, linear(c, [[0.62, 'rgba(255, 255, 255, 0)'], [0.74, 'rgba(255, 255, 255, 0.4)'], [0.8, 'rgba(255, 255, 255, 0)']]));
    peaks(c, rand, H * 0.82, 200, '#56627E', 3);
    ridge(c, H * 0.9, 12, '#2E3850', 0.5, 0.6);
    couple(c, W * 0.62, H * 0.91, 0.55, '#1A2032', { close: true });
  },

  lanterns(c, rand) {
    const horizon = H * 0.7;
    fillAll(c, linear(c, [[0, '#0E1838'], [0.4, '#3A2C5C'], [0.7, '#C9663A']]));
    c.fillStyle = linear(c, [[0, '#3A2A4E'], [1, '#12112A']], 0, horizon, 0, H);
    c.fillRect(0, horizon, W, H - horizon);
    const lantern = (x, y, s, alpha = 1) => {
      glow(c, x, y, s * 3.2, '255, 170, 80', 0.45 * alpha);
      c.globalAlpha = alpha;
      c.fillStyle = linear(c, [[0, '#FFE2A0'], [1, '#F08A3C']], x, y - s, x, y + s);
      c.beginPath();
      c.moveTo(x - s * 0.55, y - s);
      c.lineTo(x + s * 0.55, y - s);
      c.lineTo(x + s * 0.42, y + s);
      c.lineTo(x - s * 0.42, y + s);
      c.closePath();
      c.fill();
      c.fillStyle = 'rgba(255, 255, 230, 0.9)';
      c.fillRect(x - s * 0.15, y + s * 0.6, s * 0.3, s * 0.3);
      c.globalAlpha = 1;
    };
    for (let i = 0; i < 30; i++) {
      const y = rand() * horizon * 0.92;
      const s = 6 + (y / horizon) * 22 + rand() * 6;
      const x = rand() * W;
      lantern(x, y, s);
      c.fillStyle = 'rgba(255, 170, 80, 0.18)';
      c.fillRect(x - s * 0.3, horizon + (horizon - y) * 0.15, s * 0.6, s * 2.5);
    }
    c.fillStyle = '#0A0918';
    c.fillRect(0, H * 0.86, W * 0.55, 14);
    for (let x = 20; x < W * 0.55; x += 70) c.fillRect(x, H * 0.86, 8, H * 0.14);
    couple(c, W * 0.3, H * 0.86, 0.7, '#0A0918', { close: true });
  },

  petals(c, rand) {
    const g = c.createRadialGradient(W / 2, H * 0.45, 40, W / 2, H * 0.45, H * 0.75);
    g.addColorStop(0, '#9E2236');
    g.addColorStop(1, '#350610');
    fillAll(c, g);
    const reds = ['#E0475E', '#C2263F', '#F27A8C', '#B0172F'];
    for (let i = 0; i < 70; i++) petal(c, rand() * W, rand() * H, 10 + rand() * 22, rand() * TAU, reds[Math.floor(rand() * reds.length)]);
    c.save();
    c.shadowColor = 'rgba(255, 160, 180, 0.6)';
    c.shadowBlur = 30;
    heartPath(c, W / 2, H * 0.47, 190);
    c.strokeStyle = 'rgba(255, 205, 214, 0.7)';
    c.lineWidth = 6;
    c.stroke();
    c.restore();
    for (let i = 0; i < 48; i++) {
      const t = (i / 48) * TAU;
      const x = W / 2 + (16 * Math.sin(t) ** 3) * 190 / 16;
      const y = H * 0.47 - (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * 190 / 16;
      petal(c, x, y, 16 + rand() * 8, t + rand(), reds[i % reds.length]);
    }
    vignette(c, 0.35);
  },

  champagne(c, rand) {
    fillAll(c, linear(c, [[0, '#2A1C10'], [1, '#0E0905']]));
    bokeh(c, rand, 70, ['255, 210, 130', '255, 190, 100', '255, 235, 180'], 10, 60);
    const flute = (baseX, baseY, angle) => {
      c.save();
      c.translate(baseX, baseY);
      c.rotate(angle);
      c.strokeStyle = 'rgba(255, 255, 255, 0.6)';
      c.lineWidth = 3;
      c.beginPath();
      c.ellipse(0, 0, 48, 10, 0, 0, TAU);
      c.stroke();
      c.lineWidth = 6;
      c.beginPath();
      c.moveTo(0, -2);
      c.lineTo(0, -150);
      c.stroke();
      const bowl = () => {
        c.beginPath();
        c.moveTo(-6, -150);
        c.bezierCurveTo(-30, -200, -40, -340, -36, -420);
        c.lineTo(36, -420);
        c.bezierCurveTo(40, -340, 30, -200, 6, -150);
        c.closePath();
      };
      c.save();
      bowl();
      c.clip();
      c.fillStyle = linear(c, [[0, '#FBE7A2'], [1, '#C9922E']], 0, -380, 0, -150);
      c.fillRect(-50, -372, 100, 230);
      c.fillStyle = 'rgba(255, 250, 230, 0.75)';
      c.fillRect(-50, -376, 100, 6);
      for (let i = 0; i < 26; i++) {
        c.strokeStyle = `rgba(255, 255, 255, ${0.3 + rand() * 0.5})`;
        c.lineWidth = 1.5;
        c.beginPath();
        c.arc((rand() - 0.5) * 50, -170 - rand() * 200, 1.5 + rand() * 3, 0, TAU);
        c.stroke();
      }
      c.restore();
      bowl();
      c.strokeStyle = 'rgba(255, 255, 255, 0.7)';
      c.lineWidth = 3;
      c.stroke();
      c.strokeStyle = 'rgba(255, 255, 255, 0.35)';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(-24, -390);
      c.bezierCurveTo(-28, -320, -22, -230, -10, -180);
      c.stroke();
      c.restore();
    };
    flute(W * 0.36, H * 0.92, 0.2);
    flute(W * 0.64, H * 0.92, -0.2);
    glow(c, W / 2, H * 0.47, 120, '255, 240, 200', 0.6);
    star4(c, W / 2, H * 0.47, 40, 'rgba(255, 255, 255, 0.95)');
    for (let i = 0; i < 10; i++) {
      const a = rand() * TAU;
      const r = 40 + rand() * 90;
      star4(c, W / 2 + Math.cos(a) * r, H * 0.47 + Math.sin(a) * r, 6 + rand() * 10, 'rgba(255, 236, 180, 0.85)');
    }
  },

  calendar(c, rand) {
    fillAll(c, linear(c, [[0, '#F7F0E6'], [1, '#EEDFCC']]));
    for (let i = 0; i < 400; i++) {
      c.fillStyle = `rgba(140, 110, 80, ${rand() * 0.06})`;
      c.fillRect(rand() * W, rand() * H, 2, 2);
    }
    const x = W * 0.1;
    const y = H * 0.3;
    const w = W * 0.8;
    const h = H * 0.56;
    c.save();
    c.shadowColor = 'rgba(80, 50, 30, 0.25)';
    c.shadowBlur = 40;
    c.shadowOffsetY = 18;
    c.fillStyle = '#FFFDF9';
    roundedRect(c, x, y, w, h, 22);
    c.fill();
    c.restore();
    c.fillStyle = '#B48A5A';
    roundedRect(c, x, y, w, 92, [22, 22, 0, 0]);
    c.fill();
    c.fillStyle = 'rgba(255, 255, 255, 0.9)';
    heartPath(c, W / 2, y + 46, 22);
    c.fill();
    [0.25, 0.75].forEach(t => {
      c.fillStyle = '#5C4636';
      roundedRect(c, x + w * t - 7, y - 22, 14, 44, 7);
      c.fill();
    });
    const cols = 7;
    const cellW = (w - 40) / cols;
    const top = y + 120;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillStyle = '#A08C7A';
    c.font = '700 20px "Plus Jakarta Sans", sans-serif';
    ['M', 'T', 'W', 'T', 'F', 'S', 'S'].forEach((d, i) => c.fillText(d, x + 20 + cellW * (i + 0.5), top));
    c.font = '600 26px "Plus Jakarta Sans", sans-serif';
    const startCol = 3;
    const marked = 14;
    let markX = 0;
    let markY = 0;
    for (let day = 1; day <= 31; day++) {
      const idx = startCol + day - 1;
      const cx = x + 20 + cellW * ((idx % cols) + 0.5);
      const cy = top + 56 + Math.floor(idx / cols) * 62;
      c.fillStyle = day === marked ? '#C2263F' : '#5C5047';
      c.fillText(String(day), cx, cy);
      if (day === marked) { markX = cx; markY = cy; }
    }
    c.strokeStyle = '#C2263F';
    c.lineWidth = 3.5;
    c.lineCap = 'round';
    for (let loop = 0; loop < 2; loop++) {
      c.beginPath();
      c.ellipse(markX + loop * 2, markY + loop, 34 - loop * 2, 26, -0.15 + loop * 0.1, 0.2 + loop * 0.3, TAU + 0.1);
      c.stroke();
    }
    c.fillStyle = '#C2263F';
    heartPath(c, markX + 34, markY - 26, 12);
    c.fill();
  },

  haldi(c, rand) {
    fillAll(c, linear(c, [[0, '#FFD84F'], [1, '#F5A623']]));
    glow(c, W / 2, H * 0.4, 400, '255, 250, 200', 0.4);
    for (let i = 0; i < 26; i++) leaf(c, rand() * W, rand() * H, 50 + rand() * 50, rand() * TAU, rand() < 0.5 ? 'rgba(92, 140, 60, 0.85)' : 'rgba(64, 112, 48, 0.85)');
    for (let i = 0; i < 60; i++) {
      c.fillStyle = ['#F28C28', '#E8731C', '#FBD34D', '#FFF0A8'][i % 4];
      c.beginPath();
      c.ellipse(rand() * W, rand() * H, 6 + rand() * 6, 3 + rand() * 3, rand() * TAU, 0, TAU);
      c.fill();
    }
    for (let i = 0; i < 16; i++) marigold(c, rand() * W, rand() * H, 24 + rand() * 22, rand);
    const bx = W / 2;
    const by = H * 0.74;
    c.save();
    c.shadowColor = 'rgba(120, 60, 0, 0.4)';
    c.shadowBlur = 30;
    c.shadowOffsetY = 14;
    c.fillStyle = linear(c, [[0, '#F1C16A'], [1, '#A8701F']], bx - 160, by, bx + 160, by + 120);
    c.beginPath();
    c.ellipse(bx, by, 170, 60, 0, 0, Math.PI);
    c.bezierCurveTo(bx - 120, by + 130, bx + 120, by + 130, bx + 170, by);
    c.fill();
    c.restore();
    c.fillStyle = '#E9A93A';
    c.beginPath();
    c.ellipse(bx, by, 170, 46, 0, 0, TAU);
    c.fill();
    c.fillStyle = '#F7CF2A';
    c.beginPath();
    c.ellipse(bx, by + 4, 150, 36, 0, 0, TAU);
    c.fill();
    for (let i = 0; i < 6; i++) marigold(c, bx + (rand() - 0.5) * 220, by + (rand() - 0.5) * 30, 14, rand);
  },

  letter(c, rand) {
    fillAll(c, linear(c, [[0, '#F5DED8'], [1, '#E4B9B0']]));
    for (let i = 0; i < 16; i++) {
      c.fillStyle = `rgba(200, 90, 110, ${0.12 + rand() * 0.2})`;
      heartPath(c, rand() * W, rand() * H, 8 + rand() * 14);
      c.fill();
    }
    c.save();
    c.translate(W / 2, H * 0.5);
    c.rotate(-0.1);
    const ew = W * 0.72;
    const eh = H * 0.34;
    c.shadowColor = 'rgba(90, 40, 40, 0.3)';
    c.shadowBlur = 36;
    c.shadowOffsetY = 16;
    c.fillStyle = '#FBF4EA';
    c.fillRect(-ew / 2, -eh / 2, ew, eh);
    c.shadowColor = 'transparent';
    c.strokeStyle = '#D9C3AE';
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(-ew / 2, eh / 2);
    c.lineTo(-ew * 0.08, 0);
    c.moveTo(ew / 2, eh / 2);
    c.lineTo(ew * 0.08, 0);
    c.stroke();
    c.fillStyle = '#F3E7D8';
    c.beginPath();
    c.moveTo(-ew / 2, -eh / 2);
    c.lineTo(0, eh * 0.12);
    c.lineTo(ew / 2, -eh / 2);
    c.closePath();
    c.fill();
    c.stroke();
    glow(c, 0, eh * 0.1, 90, '160, 30, 50', 0.25);
    c.fillStyle = '#A3243A';
    c.beginPath();
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * TAU;
      const r = i % 2 ? 46 : 52;
      c.lineTo(Math.cos(a) * r, eh * 0.1 + Math.sin(a) * r);
    }
    c.closePath();
    c.fill();
    c.fillStyle = '#8A1B2E';
    c.beginPath();
    c.arc(0, eh * 0.1, 36, 0, TAU);
    c.fill();
    c.fillStyle = '#C94458';
    heartPath(c, 0, eh * 0.1, 20);
    c.fill();
    c.restore();
    // A dried-flower sprig beside the envelope
    c.strokeStyle = '#8C6F55';
    c.lineWidth = 3;
    for (let i = 0; i < 4; i++) {
      c.beginPath();
      c.moveTo(W * 0.78, H * 0.82);
      c.quadraticCurveTo(W * (0.82 + i * 0.03), H * 0.7, W * (0.8 + i * 0.05), H * (0.6 - i * 0.03));
      c.stroke();
      for (let k = 0; k < 6; k++) {
        c.fillStyle = k % 2 ? '#C9A27E' : '#E3C4A6';
        c.beginPath();
        c.ellipse(W * (0.8 + i * 0.05) + (rand() - 0.5) * 18, H * (0.6 - i * 0.03) + k * 12, 6, 3.5, rand() * TAU, 0, TAU);
        c.fill();
      }
    }
  }
};

// Paints one scene into a new canvas.
export function paintScene(sceneId) {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  (PAINTERS[sceneId] || PAINTERS.sunset)(c, mulberry32(templateSeed(sceneId)));
  return canvas;
}

export const SCENE_PAINTERS = Object.freeze(Object.keys(PAINTERS));

/**
 * The photo asset for a scene sample (e.g. 'sample-sunset'), painted and registered on first use.
 * Returns null for any other asset id. The image decodes asynchronously: await loadScenes() when
 * the very next frame must show it.
 */
export function ensureSceneAsset(assetId) {
  const existing = photoAssets.get(assetId);
  if (existing) return existing;
  const sceneId = sceneIdOf(assetId);
  if (!sceneId) return null;
  const img = new Image();
  img.src = paintScene(sceneId).toDataURL('image/jpeg', 0.9);
  const asset = { img };
  photoAssets.set(assetId, asset);
  return asset;
}

// Paints (if needed) and decodes the given scenes.
export function loadScenes(sceneIds = SCENE_IDS) {
  return Promise.all(sceneIds.map(id => {
    const asset = ensureSceneAsset(sceneAssetId(id));
    return asset && asset.img.decode ? asset.img.decode().catch(() => {}) : null;
  }));
}

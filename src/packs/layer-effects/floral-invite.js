// Overlay: an invitation card. The photo melts into the frame colour (the "paper") at the top and
// softly at the sides, with watercolour roses, leaves and gold line-work in the corners and a gold
// paisley on each side. Static (no timing), so it is loop-safe and stills look the same as video.
// Made for the 'invite-card' layout: the fade starts at that layout's paper band (INVITE_BAND), so
// the photo's top edge never shows. Over any other layout it reads as a paper header.
import { mulberry32 } from '../../core/util.js';
import { INVITE_BAND } from '../../data/catalog.js';
import { clamp01 } from './helpers.js';

const TAU = Math.PI * 2;

// Watercolour palettes: [wash, outer petals, inner petals, centre].
const ROSE = ['232, 160, 168', '224, 128, 140', '200, 80, 94', '158, 42, 58'];
const BLUSH = ['246, 206, 200', '240, 184, 178', '226, 150, 150', '196, 104, 112'];
const LEAF = ['138, 154, 107', '111, 127, 78', '160, 172, 128'];

const rgba = (rgb, a) => `rgba(${rgb}, ${a})`;

// Paper colour: the matte's colour (the blurred-photo matte has no colour of its own: use ivory).
function paperRgb(matte) {
  const hex = matte.solid && /^#[0-9A-F]{6}$/i.test(matte.color) ? matte.color : '#FAF3E8';
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(', ');
}

// Gold line-work that reads on light and dark paper.
function goldFor(matte) {
  const [r, g, b] = paperRgb(matte).split(', ').map(Number);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 150 ? '176, 136, 76' : '226, 190, 120';
}

// A soft watercolour rose: a bleeding wash, three rings of translucent petals, a curled centre.
function rose(ctx, x, y, r, pal, rand) {
  const wash = ctx.createRadialGradient(x, y, r * 0.2, x, y, r * 1.35);
  wash.addColorStop(0, rgba(pal[0], 0.45));
  wash.addColorStop(1, rgba(pal[0], 0));
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(x, y, r * 1.35, 0, TAU);
  ctx.fill();

  [[1, 7, 1, 0.34], [0.72, 6, 2, 0.42], [0.46, 5, 2, 0.5]].forEach(([k, n, c, a]) => {
    const off = rand() * TAU;
    ctx.fillStyle = rgba(pal[c], a);
    for (let i = 0; i < n; i++) {
      const ang = off + (i / n) * TAU + (rand() - 0.5) * 0.3;
      ctx.save();
      ctx.translate(x + Math.cos(ang) * r * k * 0.42, y + Math.sin(ang) * r * k * 0.42);
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * k * 0.5, r * k * 0.38, 0, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  });

  ctx.strokeStyle = rgba(pal[3], 0.55);
  ctx.lineWidth = Math.max(1.5, r * 0.05);
  ctx.lineCap = 'round';
  [0.26, 0.16].forEach((k, i) => {
    ctx.beginPath();
    ctx.arc(x, y, r * k, i * 2 + rand(), i * 2 + 4 + rand());
    ctx.stroke();
  });
  ctx.fillStyle = rgba(pal[3], 0.6);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.08, 0, TAU);
  ctx.fill();
}

// A five-petal blossom.
function blossom(ctx, x, y, r, pal, rot) {
  ctx.fillStyle = rgba(pal[1], 0.55);
  for (let i = 0; i < 5; i++) {
    const a = rot + (i / 5) * TAU;
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.34, a, 0, TAU);
    ctx.fill();
  }
  ctx.fillStyle = rgba(pal[3], 0.7);
  ctx.beginPath();
  ctx.arc(x, y, r * 0.18, 0, TAU);
  ctx.fill();
}

// A watercolour leaf with a darker vein, pointing along `rot`.
function leaf(ctx, x, y, len, rot, rgb) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = rgba(rgb, 0.55);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.34, len, 0);
  ctx.quadraticCurveTo(len * 0.5, len * 0.34, 0, 0);
  ctx.fill();
  ctx.strokeStyle = rgba(LEAF[1], 0.6);
  ctx.lineWidth = Math.max(1, len * 0.03);
  ctx.beginPath();
  ctx.moveTo(len * 0.05, 0);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.05, len * 0.92, 0);
  ctx.stroke();
  ctx.restore();
}

// Gold vine: a curve with small outlined leaves and a curl at its tip.
function vine(ctx, pts, u, gold) {
  const [p0, c1, c2, p1] = pts;
  ctx.strokeStyle = rgba(gold, 0.85);
  ctx.lineWidth = Math.max(1.5, 2.2 * u);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(...p0);
  ctx.bezierCurveTo(...c1, ...c2, ...p1);
  ctx.stroke();
  const at = s => {
    const m = 1 - s;
    return [0, 1].map(k => m * m * m * p0[k] + 3 * m * m * s * c1[k] + 3 * m * s * s * c2[k] + s * s * s * p1[k]);
  };
  ctx.lineWidth = Math.max(1, 1.6 * u);
  [0.2, 0.38, 0.56, 0.74].forEach((s, i) => {
    const [x, y] = at(s);
    const [nx, ny] = at(s + 0.02);
    const dir = Math.atan2(ny - y, nx - x) + (i % 2 ? 0.9 : -0.9);
    const len = 26 * u;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(dir);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(len * 0.5, -len * 0.32, len, 0);
    ctx.quadraticCurveTo(len * 0.5, len * 0.32, 0, 0);
    ctx.stroke();
    ctx.restore();
  });
  const [ex, ey] = p1;
  ctx.beginPath();
  ctx.arc(ex + 9 * u, ey, 9 * u, Math.PI, Math.PI * 2.6);
  ctx.stroke();
}

// Gold line-art paisley (kalka) with an inner echo and a row of dots.
function paisley(ctx, x, y, s, flip, gold) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(flip ? -s : s, s);
  const outline = k => {
    ctx.beginPath();
    ctx.moveTo(0, 60 * k);
    ctx.bezierCurveTo(-46 * k, 52 * k, -50 * k, -10 * k, -14 * k, -34 * k);
    ctx.bezierCurveTo(6 * k, -48 * k, 26 * k, -64 * k, 18 * k, -86 * k);
    ctx.bezierCurveTo(52 * k, -60 * k, 54 * k, 54 * k, 0, 60 * k);
    ctx.stroke();
  };
  ctx.strokeStyle = rgba(gold, 0.85);
  ctx.lineWidth = 2.4;
  outline(1);
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = rgba(gold, 0.6);
  ctx.save();
  ctx.translate(2, 10);
  outline(0.62);
  ctx.restore();
  ctx.beginPath();
  ctx.arc(2, 18, 9, 0, TAU);
  ctx.stroke();
  ctx.fillStyle = rgba(gold, 0.75);
  [[-30, 30], [-34, 6], [-24, -18], [36, 10], [32, 36], [14, 56]].forEach(([dx, dy]) => {
    ctx.beginPath();
    ctx.arc(dx * 1.22, dy * 1.12, 2.6, 0, TAU);
    ctx.fill();
  });
  ctx.restore();
}

// One corner bouquet. (ox, oy) is the corner, (sx, sy) = +1/-1 points inwards, `big` the size.
function bouquet(ctx, ox, oy, sx, sy, u, big, gold, rand) {
  const P = (x, y) => [ox + sx * x * u, oy + sy * y * u];
  const along = Math.atan2(sy, 0); // down/up the side edge
  vine(ctx, [P(20, 40), P(40, 220 * big), P(10, 330 * big), P(46, 470 * big)], u, gold);
  vine(ctx, [P(40, 20), P(200 * big, 50), P(300 * big, 14), P(400 * big, 40)], u, gold);

  // Leaves fanning out of the corner.
  [[150, 70, 0.15], [70, 160, 1.3], [210, 130, 0.6], [120, 230, 1.0], [250, 40, -0.1], [40, 260, 1.5], [180, 200, 0.85]].forEach(([x, y, a], i) => {
    const [lx, ly] = P(x * big, y * big);
    const ang = Math.atan2(sy * Math.sin(a), sx * Math.cos(a));
    leaf(ctx, lx, ly, (70 + 30 * rand()) * u * big, ang, LEAF[i % LEAF.length]);
  });
  const [ax, ay] = P(95 * big, 95 * big);
  rose(ctx, ax, ay, 84 * u * big, ROSE, rand);
  const [bx, by] = P(205 * big, 52 * big);
  rose(ctx, bx, by, 50 * u * big, BLUSH, rand);
  const [cx, cy] = P(48 * big, 210 * big);
  rose(ctx, cx, cy, 46 * u * big, BLUSH, rand);
  [[262, 120, 20], [150, 190, 18], [118, 290, 15], [300, 70, 14]].forEach(([x, y, r]) => {
    const [px, py] = P(x * big, y * big);
    blossom(ctx, px, py, r * u * big, BLUSH, rand() * TAU + along);
  });
  ctx.fillStyle = rgba(ROSE[3], 0.55);
  [[330, 100], [338, 116], [322, 118], [90, 330], [104, 342], [84, 346]].forEach(([x, y]) => {
    const [px, py] = P(x * big, y * big);
    ctx.beginPath();
    ctx.arc(px, py, 5.5 * u * big, 0, TAU);
    ctx.fill();
  });
}

export default {
  id: 'floral-invite',
  name: 'Floral Invitation',
  kind: 'Overlay',
  desc: 'Your photo melts into the frame colour like an invitation card, with watercolour roses, gold vines and paisleys. Best with the Invitation Card layout.',
  strengthLabel: 'Paper fade',
  strength: 0.6,
  icon: '<defs><linearGradient id="lfInvite" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".3" stop-color="#fff"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/></linearGradient></defs><path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".6"/><path d="M3 3h18v18H3z" fill="url(#lfInvite)"/><circle cx="5.5" cy="5.5" r="2.6" fill="#E0808C"/><circle cx="18.5" cy="18.5" r="2.6" fill="#E0808C"/><path d="M8 6.5c2 .5 3 0 4-1M6.5 8c.5 2 0 3-1 4" stroke="#8A9A6B" stroke-width="1.2" fill="none"/>',
  draw(ctx, env) {
    const { w, h } = env;
    const k = clamp01(env.strength);
    const paper = paperRgb(env.matte);
    const gold = goldFor(env.matte);
    const u = Math.min(w, h) / 1080;

    // 1. Paper fade: solid over the band (room for the title), melting into the photo below.
    const solid = h * INVITE_BAND;
    const end = solid + h * (0.05 + 0.25 * k);
    const top = ctx.createLinearGradient(0, 0, 0, end);
    top.addColorStop(0, rgba(paper, 1));
    top.addColorStop(solid / end, rgba(paper, 1));
    top.addColorStop(solid / end + (1 - solid / end) * 0.45, rgba(paper, 0.55));
    top.addColorStop(1, rgba(paper, 0));
    ctx.fillStyle = top;
    ctx.fillRect(0, 0, w, end);

    // Soft sides and foot, so the photo sits in the paper like a vignette.
    const side = w * (0.06 + 0.1 * k);
    const edge = (x0, x1) => {
      const g = ctx.createLinearGradient(x0, 0, x1, 0);
      g.addColorStop(0, rgba(paper, 0.75));
      g.addColorStop(1, rgba(paper, 0));
      ctx.fillStyle = g;
    };
    edge(0, side);
    ctx.fillRect(0, 0, side, h);
    edge(w, w - side);
    ctx.fillRect(w - side, 0, side, h);
    const foot = h * 0.08;
    const g = ctx.createLinearGradient(0, h, 0, h - foot);
    g.addColorStop(0, rgba(paper, 0.5));
    g.addColorStop(1, rgba(paper, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, h - foot, w, foot);

    // 2. Ornaments: the same seeded hand every frame (and in every design).
    const rand = mulberry32(0x1F10A1);
    const tall = h / w > 1.5;
    const head = tall ? 0.72 : 0.56; // smaller on 4:5 and 1:1, where the title sits higher
    bouquet(ctx, 0, 0, 1, 1, u, head, gold, rand);
    bouquet(ctx, w, 0, -1, 1, u, head, gold, rand);
    bouquet(ctx, 0, h, 1, -1, u, tall ? 1 : 0.85, gold, rand);
    bouquet(ctx, w, h, -1, -1, u, tall ? 1 : 0.85, gold, rand);
    if (h / w > 1.1) {
      const py = h * (tall ? 0.3 : 0.36);
      paisley(ctx, w * 0.075, py, 0.9 * u, false, gold);
      paisley(ctx, w * 0.925, py, 0.9 * u, true, gold);
    }
  }
};

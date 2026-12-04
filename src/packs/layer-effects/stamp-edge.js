// Cut-out: the design becomes a postage stamp (perforated paper edge) lying on the matte, with a postmark.
import { accentFor, clamp01 } from './helpers.js';

export default {
  id: 'stamp-edge',
  name: 'Postage Stamp',
  kind: 'Cut-out',
  desc: 'Turns the collage into a perforated postage stamp on your frame colour, with a little postmark.',
  strengthLabel: 'Border width',
  strength: 0.5,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".25"/><path d="M5 5h14v14H5z" fill="#fff" stroke="currentColor" stroke-width="1.2" stroke-dasharray="1.6 1.4"/><path d="M8 8h8v8H8z" fill="currentColor" fill-opacity=".5"/>',
  draw(ctx, env) {
    const { w, h } = env;
    const s = clamp01(env.strength);
    const margin = w * 0.055;                 // matte showing around the stamp
    const paper = w * (0.025 + 0.045 * s);    // white stamp border around the photos
    const hole = { x: margin + paper, y: margin + paper, w: w - (margin + paper) * 2, h: h - (margin + paper) * 2 };
    const perfR = w * 0.013;

    // Stamp paper (the photos show through its inner window)
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = w * 0.025;
    ctx.shadowOffsetY = w * 0.008;
    ctx.beginPath();
    ctx.rect(margin, margin, w - margin * 2, h - margin * 2);
    ctx.rect(hole.x, hole.y, hole.w, hole.h);
    ctx.fillStyle = '#FFFCF5';
    ctx.fill('evenodd');
    ctx.restore();

    // The matte around it, then the perforations bitten out of the paper edge
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.rect(margin, margin, w - margin * 2, h - margin * 2);
    env.fillMatte('evenodd');
    ctx.beginPath();
    const step = perfR * 2.7;
    for (let x = margin + step / 2; x < w - margin; x += step) {
      ctx.moveTo(x + perfR, margin);
      ctx.arc(x, margin, perfR, 0, Math.PI * 2);
      ctx.moveTo(x + perfR, h - margin);
      ctx.arc(x, h - margin, perfR, 0, Math.PI * 2);
    }
    for (let y = margin + step / 2; y < h - margin; y += step) {
      ctx.moveTo(margin + perfR, y);
      ctx.arc(margin, y, perfR, 0, Math.PI * 2);
      ctx.moveTo(w - margin + perfR, y);
      ctx.arc(w - margin, y, perfR, 0, Math.PI * 2);
    }
    env.fillMatte('nonzero');

    // Postmark: a ring and wavy cancellation lines over the top-right corner
    ctx.save();
    ctx.strokeStyle = accentFor(env.matte).replace(/[\d.]+\)$/, '0.6)');
    ctx.lineWidth = Math.max(2, w * 0.004);
    const pr = w * 0.09;
    const px = w - margin - pr * 0.9;
    const py = margin + pr * 1.1;
    ctx.beginPath();
    ctx.arc(px, py, pr, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(px, py, pr * 0.78, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 4; i++) {
      const y = py - pr * 0.45 + i * pr * 0.3;
      ctx.beginPath();
      for (let x = px - pr * 2.6; x <= px - pr * 1.1; x += 4) ctx.lineTo(x, y + Math.sin(x / (pr * 0.18)) * pr * 0.07);
      ctx.stroke();
    }
    ctx.restore();
  }
};

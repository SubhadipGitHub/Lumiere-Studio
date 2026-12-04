// Overlay: a second photo (slot 2) blended over the whole design like an in-camera double exposure,
// slowly breathing in scale. Single-photo layouts still have five photos: slot 2 is the ghost.
import { clamp01 } from './helpers.js';

export default {
  id: 'double-exposure',
  name: 'Double Exposure',
  kind: 'Overlay',
  desc: 'Blends your second photo over everything like an in-camera double exposure. Lovely with one-photo layouts.',
  strengthLabel: 'Blend',
  strength: 0.5,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".35"/><circle cx="9.5" cy="12" r="5" fill="#fff" fill-opacity=".7"/><circle cx="14.5" cy="12" r="5" fill="#fff" fill-opacity=".45" stroke="currentColor" stroke-width="1.2"/>',
  draw(ctx, env) {
    const img = env.photo(1) || env.photo(0);
    if (!img) return;
    const { w, h } = env;
    // Cover-fit, breathing out and back: in a loop the scale returns to where it started.
    const p = env.poster ? 0 : env.t / env.duration;
    const eased = env.loop ? 0.5 - 0.5 * Math.cos(p * 2 * Math.PI) : 0.5 - 0.5 * Math.cos(p * Math.PI);
    const scale = Math.max(w / img.width, h / img.height) * (1.1 + 0.08 * eased);
    const dw = img.width * scale;
    const dh = img.height * scale;
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    ctx.globalAlpha = 0.2 + 0.55 * clamp01(env.strength);
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    ctx.restore();
  }
};

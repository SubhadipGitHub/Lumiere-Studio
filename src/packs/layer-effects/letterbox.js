// Overlay: black cinema bars top and bottom (a widescreen trailer feel).
import { clamp01 } from './helpers.js';

export default {
  id: 'letterbox',
  name: 'Cinema Letterbox',
  kind: 'Overlay',
  desc: 'Black widescreen bars across the top and bottom, like a movie trailer. Put the title on a bar.',
  strengthLabel: 'Bar height',
  strength: 0.45,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".35"/><path d="M3 3h18v4H3zM3 17h18v4H3z" fill="#111"/>',
  draw(ctx, env) {
    const bar = env.h * (0.05 + 0.15 * clamp01(env.strength));
    ctx.save();
    ctx.fillStyle = '#0B0908';
    ctx.fillRect(0, 0, env.w, bar);
    ctx.fillRect(0, env.h - bar, env.w, bar);
    ctx.restore();
  }
};

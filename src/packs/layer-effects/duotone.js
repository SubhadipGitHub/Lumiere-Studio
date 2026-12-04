// Overlay: washes the whole design in the frame colour (a duotone-style colour grade).
import { clamp01 } from './helpers.js';

export default {
  id: 'duotone',
  name: 'Colour Wash',
  kind: 'Overlay',
  desc: 'Tints every photo in your frame colour for a bold, poster-like duotone. Try rose, navy or maroon.',
  strengthLabel: 'Tint',
  strength: 0.65,
  icon: '<defs><linearGradient id="lfWash" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#E879A6"/><stop offset="1" stop-color="#4338CA"/></linearGradient></defs><path d="M3 3h18v18H3z" fill="url(#lfWash)"/><circle cx="12" cy="11" r="4" fill="#fff" fill-opacity=".6"/>',
  draw(ctx, env) {
    ctx.save();
    ctx.globalCompositeOperation = 'color';
    ctx.globalAlpha = 0.35 + 0.6 * clamp01(env.strength);
    ctx.fillStyle = env.matte.color;
    ctx.fillRect(0, 0, env.w, env.h);
    ctx.restore();
  }
};

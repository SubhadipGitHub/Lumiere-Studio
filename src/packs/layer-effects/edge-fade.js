// Fade: the collage melts into the frame colour at the top and bottom (soft, and great behind text).
import { clamp01 } from './helpers.js';

export default {
  id: 'edge-fade',
  name: 'Soft Edge Fade',
  kind: 'Fade',
  desc: 'Your photos melt into the frame colour at the top and bottom: dreamy, and it keeps text readable.',
  strengthLabel: 'Fade depth',
  strength: 0.55,
  icon: '<defs><linearGradient id="lfFade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset=".65" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff"/></linearGradient></defs><path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".6"/><path d="M3 3h18v18H3z" fill="url(#lfFade)"/>',
  draw(ctx, env) {
    const { w, h } = env;
    const depth = h * (0.12 + 0.36 * clamp01(env.strength));
    const [r, g, b] = /^#[0-9A-F]{6}$/i.test(env.matte.color)
      ? [1, 3, 5].map(i => parseInt(env.matte.color.slice(i, i + 2), 16))
      : [28, 25, 23];
    const band = (y0, y1) => {
      const grad = ctx.createLinearGradient(0, y0, 0, y1);
      grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
      grad.addColorStop(0.55, `rgba(${r}, ${g}, ${b}, 0.55)`);
      grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      ctx.fillStyle = grad;
    };
    band(0, depth);
    ctx.fillRect(0, 0, w, depth);
    band(h, h - depth);
    ctx.fillRect(0, h - depth, w, depth);
  }
};

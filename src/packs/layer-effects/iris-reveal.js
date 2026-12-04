// Reveal (timed): a silent-film iris opens from a dot. In a seamless loop it closes again at the end.
import { revealAmount } from './helpers.js';

export default {
  id: 'iris-reveal',
  name: 'Iris Reveal',
  kind: 'Reveal',
  desc: 'Opens like an old film camera: a black iris widens from a dot to show the design. The words appear on top.',
  strengthLabel: 'Opening time',
  strength: 0.5,
  icon: '<path d="M3 3h18v18H3z" fill="#111"/><circle cx="12" cy="12" r="5" fill="currentColor" fill-opacity=".6" stroke="#fff" stroke-width="1"/>',
  draw(ctx, env) {
    const open = revealAmount(env, 0.6 + 1.8 * env.strength);
    if (open >= 1) return;
    const { w, h } = env;
    const r = open * Math.hypot(w, h) / 2;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, w, h);
    ctx.moveTo(w / 2 + r, h / 2);
    ctx.arc(w / 2, h / 2, r, 0, Math.PI * 2);
    ctx.fillStyle = '#050403';
    ctx.fill('evenodd');
    ctx.restore();
  }
};

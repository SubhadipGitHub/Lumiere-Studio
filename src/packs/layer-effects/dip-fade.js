// Fade (timed): the reel fades up from the frame colour and dips back into it at the end.
// The quote stays on top. Starts and ends fully covered, so it is seamless when looping.
import { clamp01, easeInOut } from './helpers.js';

export default {
  id: 'dip-fade',
  name: 'Dip to Colour',
  kind: 'Fade',
  desc: 'The photos fade up from the frame colour at the start and dip back into it at the end. The words stay.',
  strengthLabel: 'Fade length',
  strength: 0.5,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".6"/><path d="M3 3h7v18H3z" fill="#fff" fill-opacity=".9"/><path d="M10 3h4v18h-4z" fill="#fff" fill-opacity=".45"/>',
  draw(ctx, env) {
    if (env.poster) return;
    const len = 0.4 + 1.6 * clamp01(env.strength);
    const shown = easeInOut(Math.min(env.t / len, (env.duration - env.t) / len));
    if (shown >= 1) return;
    ctx.save();
    ctx.globalAlpha = 1 - shown;
    ctx.beginPath();
    ctx.rect(0, 0, env.w, env.h);
    env.fillMatte('nonzero');
    ctx.restore();
  }
};

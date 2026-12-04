// Cut-out: a round moon-gate window in the matte.
import { gildEdge, windowBox } from './helpers.js';

export default {
  id: 'moon-window',
  name: 'Moon Gate',
  kind: 'Cut-out',
  desc: 'A perfect circle cut into the frame colour, like a moon gate in a garden wall.',
  strengthLabel: 'Window size',
  strength: 0.75,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".25"/><circle cx="12" cy="11" r="6" fill="#fff" stroke="currentColor" stroke-width="1.5"/>',
  draw(ctx, env) {
    const box = windowBox(env.w, env.h, env.strength, 1);
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const trace = (grow = 0) => {
      ctx.moveTo(cx + box.w / 2 + grow, cy);
      ctx.arc(cx, cy, box.w / 2 + grow, 0, Math.PI * 2);
    };
    ctx.beginPath();
    ctx.rect(0, 0, env.w, env.h);
    trace();
    env.fillMatte('evenodd');
    gildEdge(ctx, trace, env.matte, env.w);
  }
};

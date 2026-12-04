// Cut-out: the matte covers the design except for a heart-shaped window.
import { heartCurves } from '../../render/geometry.js';
import { gildEdge, windowBox } from './helpers.js';

export default {
  id: 'heart-window',
  name: 'Heart Window',
  kind: 'Cut-out',
  desc: 'The frame colour covers the collage, with a heart-shaped window your photos show through.',
  strengthLabel: 'Window size',
  strength: 0.7,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".25"/><path d="M12 18s-6-3.7-6-8a3 3 0 016-1 3 3 0 016 1c0 4.3-6 8-6 8z" fill="#fff" stroke="currentColor" stroke-width="1.5"/>',
  draw(ctx, env) {
    const box = windowBox(env.w, env.h, env.strength, 1.08);
    const trace = (grow = 0) => {
      const { start, curves } = heartCurves({ x: box.x - grow, y: box.y - grow, w: box.w + grow * 2, h: box.h + grow * 2 });
      ctx.moveTo(start[0], start[1]);
      curves.forEach(c => ctx.bezierCurveTo(c[0], c[1], c[2], c[3], c[4], c[5]));
      ctx.closePath();
    };
    ctx.beginPath();
    ctx.rect(0, 0, env.w, env.h);
    trace();
    env.fillMatte('evenodd');
    gildEdge(ctx, trace, env.matte, env.w);
  }
};

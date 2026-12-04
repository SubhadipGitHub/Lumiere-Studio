// Cut-out: a pointed jharokha / mehrab arch window in the matte.
import { gildEdge, windowBox } from './helpers.js';

export default {
  id: 'arch-window',
  name: 'Jharokha Arch',
  kind: 'Cut-out',
  desc: 'A tall pointed palace arch cut into the frame colour, like looking out of a jharokha window.',
  strengthLabel: 'Window size',
  strength: 0.75,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".25"/><path d="M7 20V11c0-3 2.5-5 5-7 2.5 2 5 4 5 7v9z" fill="#fff" stroke="currentColor" stroke-width="1.5"/>',
  draw(ctx, env) {
    const box = windowBox(env.w, env.h, env.strength, 0.64);
    const trace = (grow = 0) => {
      const x0 = box.x - grow;
      const x1 = box.x + box.w + grow;
      const top = box.y - grow;
      const bottom = box.y + box.h + grow;
      const shoulder = box.y + box.h * 0.34;
      const mid = (x0 + x1) / 2;
      ctx.moveTo(x0, bottom);
      ctx.lineTo(x0, shoulder);
      ctx.bezierCurveTo(x0, top + box.h * 0.12, mid - box.w * 0.12, top + box.h * 0.06, mid, top);
      ctx.bezierCurveTo(mid + box.w * 0.12, top + box.h * 0.06, x1, top + box.h * 0.12, x1, shoulder);
      ctx.lineTo(x1, bottom);
      ctx.closePath();
    };
    ctx.beginPath();
    ctx.rect(0, 0, env.w, env.h);
    trace();
    env.fillMatte('evenodd');
    gildEdge(ctx, trace, env.matte, env.w);
  }
};

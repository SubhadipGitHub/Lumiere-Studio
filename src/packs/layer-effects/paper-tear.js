// Cut-out: torn-paper edges across the top and bottom, as if the collage were torn from a diary.
import { mulberry32 } from '../../core/util.js';
import { clamp01 } from './helpers.js';

// A jagged edge from x = 0 to w around baseY (seeded, so every frame tears the same way).
function tornEdge(rand, w, baseY, roughness) {
  const points = [];
  let y = baseY;
  for (let x = 0; x <= w + 18; x += 9 + rand() * 14) {
    y = baseY + (rand() - 0.5) * roughness + Math.sin(x / w * Math.PI * 3) * roughness * 0.8;
    points.push([Math.min(x, w), y]);
  }
  return points;
}

export default {
  id: 'paper-tear',
  name: 'Torn Paper',
  kind: 'Cut-out',
  desc: 'Hand-torn paper edges across the top and bottom, with room on the paper for your words.',
  strengthLabel: 'Tear depth',
  strength: 0.5,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".5"/><path d="M3 7l2 1 2-1.5 3 1 2-1 3 1.2 2-1 3 1V17l-2-1-3 1.2-2-1-3 1-2-1.2-3 1-2-1z" fill="#fff" stroke="currentColor" stroke-width="1.2"/>',
  draw(ctx, env) {
    const { w, h } = env;
    const depth = h * (0.08 + 0.2 * clamp01(env.strength));
    const rough = w * 0.018;
    const rand = mulberry32((env.seed ^ 0x7EA4) >>> 0);
    const top = tornEdge(rand, w, depth, rough);
    const bottom = tornEdge(rand, w, h - depth, rough);

    const piece = (edge, toY) => {
      ctx.beginPath();
      ctx.moveTo(0, toY);
      edge.forEach(([x, y]) => ctx.lineTo(x, y));
      ctx.lineTo(w, toY);
      ctx.closePath();
    };
    [[top, 0], [bottom, h]].forEach(([edge, toY]) => {
      // The paper, casting a soft shadow onto the photos
      ctx.save();
      ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
      ctx.shadowBlur = w * 0.02;
      piece(edge, toY);
      env.fillMatte('nonzero');
      ctx.restore();
      // The torn fibres: a pale ragged line along the edge
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 252, 240, 0.85)';
      ctx.lineWidth = Math.max(2, w * 0.005);
      ctx.beginPath();
      edge.forEach(([x, y]) => ctx.lineTo(x, y + (toY ? -1.5 : 1.5)));
      ctx.stroke();
      ctx.restore();
    });
  }
};

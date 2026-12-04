// Reveal (timed): stage curtains in the frame colour part to unveil the design (a big-announcement
// reveal). In a seamless loop they close again at the end.
import { revealAmount } from './helpers.js';

export default {
  id: 'curtain-reveal',
  name: 'Curtain Reveal',
  kind: 'Reveal',
  desc: 'Velvet curtains in your frame colour part to unveil the design. Made for big announcements.',
  strengthLabel: 'Opening time',
  strength: 0.55,
  icon: '<path d="M3 3h18v18H3z" fill="currentColor" fill-opacity=".3"/><path d="M3 3h6c-1 6 0 12 1 18H3zM21 3h-6c1 6 0 12-1 18h7z" fill="#9F1239"/>',
  draw(ctx, env) {
    const open = revealAmount(env, 0.8 + 1.8 * env.strength);
    if (open >= 1) return;
    const { w, h } = env;
    const panelW = (w / 2) * (1 - open) + w * 0.02;
    const folds = 7;
    const drawPanel = (x0, dir) => {
      // dir 1: left panel (x0..x0+panelW), -1: right panel (x0-panelW..x0)
      const left = dir === 1 ? x0 : x0 - panelW;
      ctx.beginPath();
      ctx.rect(left, 0, panelW, h);
      env.fillMatte('nonzero');
      // Velvet folds: soft vertical shading bands
      for (let i = 0; i < folds; i++) {
        const fx = left + (i / folds) * panelW;
        const fw = panelW / folds;
        const g = ctx.createLinearGradient(fx, 0, fx + fw, 0);
        g.addColorStop(0, 'rgba(0, 0, 0, 0.28)');
        g.addColorStop(0.45, 'rgba(255, 255, 255, 0.10)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0.28)');
        ctx.fillStyle = g;
        ctx.fillRect(fx, 0, fw, h);
      }
      // A gold tassel line along the inner edge
      const edge = dir === 1 ? left + panelW : left;
      ctx.fillStyle = 'rgba(246, 211, 101, 0.75)';
      ctx.fillRect(edge - w * 0.003, 0, w * 0.006, h);
    };
    ctx.save();
    drawPanel(0, 1);
    drawPanel(w, -1);
    // Pelmet across the top
    const pelmet = h * 0.05;
    ctx.beginPath();
    ctx.rect(0, 0, w, pelmet);
    env.fillMatte('nonzero');
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.fillRect(0, pelmet - h * 0.006, w, h * 0.006);
    ctx.restore();
  }
};

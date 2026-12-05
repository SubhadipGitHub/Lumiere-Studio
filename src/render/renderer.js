// Render core: drawDesign(target, design, timeSec, { poster }) draws ANY design into ANY canvas.
// It reads nothing global except decoded photos and its own caches, so the live preview (stage.js),
// PNG/size-pack exports and autosave thumbnails all share it without touching each other.
import { mulberry32 } from '../core/util.js';
import { FILTER_PRESETS, LAYOUT_TEMPLATES, SPARKLE_TINTS } from '../data/catalog.js';
import { getPhotoImage } from '../model/store.js';
import { blurredBackdrop, gradedSource } from './assets.js';
import { LINE_FONTS, cssFont, headlineFont } from './fonts.js';
import { fillCountdown, localIsoDate } from '../model/countdown.js';
import { isDarkColor } from './color.js';
import { heartCurves } from './geometry.js';
import { canvasSizeFor } from './sizes.js';
import { layerEffectById } from '../packs/index.js';

// The canvas context and design being drawn; set by drawDesign() for the duration of one call.
let ctx = null;
let d = null;
let asOfDate = null; // calendar date the {days} countdown is computed for

// Where the quote block landed on each canvas (fractions of its height), for the safe-zone check.
const quoteBounds = new WeakMap();
export const getQuoteBounds = canvas => quoteBounds.get(canvas) || null;

// Seamless loop (#22). With design.motion.loop, every time-based motion completes a whole number of
// cycles per reel, so the frame at t = duration is identical to the frame at t = 0 and an
// auto-repeating reel has no jump. Without it, rates are used as-is.
//   loopRate(omega): angular frequency (rad/s) -> nearest whole number of cycles per reel
//                    (min: lowest cycle count, so twinkles never freeze).
//   loopTravel(v, t, phase): linear drift (screens/s) -> whole screens per reel, or, when that
//                    rounds to zero, a gentle bob that returns to where it started.
function loopRate(omega, min = 0) {
  if (!d.motion.loop) return omega;
  const T = d.motion.duration;
  const cycles = Math.max(min, Math.abs(Math.round(omega * T / (2 * Math.PI))));
  return (Math.sign(omega) || 1) * cycles * 2 * Math.PI / T;
}

function loopTravel(v, t, phase) {
  if (!d.motion.loop) return v * t;
  const T = d.motion.duration;
  const screens = Math.round(v * T);
  if (screens !== 0) return screens * t / T;
  return (v * T / (2 * Math.PI)) * Math.sin(2 * Math.PI * t / T + phase);
}

export { canvasSizeFor } from './sizes.js';


// --- 5. INITIALIZATION & TASTEFUL SAMPLE PORTRAITS ---

export function createSamplePortrait(index) {
  const off = document.createElement('canvas');
  off.width = 900;
  off.height = 1100;
  const octx = off.getContext('2d');

  const palettes = [
    ['#3D281E', '#8C583A', '#D9A773'],
    ['#2C3531', '#6B7A6E', '#D8C3A5'],
    ['#4A2532', '#9E5A63', '#E8B49A'],
    ['#362B38', '#7A5C78', '#DFC2C9'],
    ['#2F362C', '#707C63', '#D4C7A8']
  ];
  const pal = palettes[index % palettes.length];

  const grad = octx.createLinearGradient(0, 0, 900, 1100);
  grad.addColorStop(0, pal[0]);
  grad.addColorStop(0.55, pal[1]);
  grad.addColorStop(1, pal[2]);
  octx.fillStyle = grad;
  octx.fillRect(0, 0, 900, 1100);

  for (let i = 0; i < 14; i++) {
    octx.beginPath();
    octx.fillStyle = `rgba(255, 240, 210, ${0.06 + (i % 4) * 0.03})`;
    octx.arc((i * 173) % 900, (i * 257) % 1100, 40 + (i % 5) * 28, 0, Math.PI * 2);
    octx.fill();
  }

  octx.fillStyle = 'rgba(255, 250, 242, 0.88)';
  octx.font = 'italic 600 46px "Cormorant Garamond", serif';
  octx.textAlign = 'center';
  octx.fillText(`Pre-Wedding Memory ${index + 1}`, 450, 520);

  octx.fillStyle = 'rgba(255, 250, 242, 0.68)';
  octx.font = '500 24px "Plus Jakarta Sans", sans-serif';
  octx.fillText('Upload your photo in the Photos tab', 450, 572);

  const img = new Image();
  img.src = off.toDataURL('image/jpeg', 0.9);
  return img;
}

// Grain texture is a fixed noise tile (seed 1); its per-frame jitter comes from the design's seed.
let grainTile = null;
const grainPatterns = new WeakMap(); // context -> CanvasPattern

function grainPatternFor(context) {
  if (!grainTile) {
    const rand = mulberry32(1);
    grainTile = document.createElement('canvas');
    grainTile.width = 160;
    grainTile.height = 160;
    const gCtx = grainTile.getContext('2d');
    const imgData = gCtx.createImageData(160, 160);
    const data = imgData.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = rand() * 255;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 28;
    }
    gCtx.putImageData(imgData, 0, 0);
  }
  let pattern = grainPatterns.get(context);
  if (!pattern) {
    pattern = context.createPattern(grainTile, 'repeat');
    grainPatterns.set(context, pattern);
  }
  return pattern;
}

// Sparkle pool for a seed (cached: the seed only changes on Shuffle / a new design).
let particleCache = { seed: null, list: [] };

export function particlesFor(seed) {
  if (particleCache.seed === seed) return particleCache.list;
  const rand = mulberry32(seed);
  const particles = [];
  const maxPool = 130;
  for (let i = 0; i < maxPool; i++) {
    particles.push({
      x: rand(),
      y: rand(),
      size: 0.45 + rand() * 1.15,
      speedY: -0.015 - rand() * 0.038,
      speedX: (rand() - 0.5) * 0.026,
      phase: rand() * Math.PI * 2,
      twinkleSpeed: 1.6 + rand() * 2.8,
      rotation: rand() * Math.PI * 2,
      rotSpeed: (rand() - 0.5) * 1.8,
      hueOffset: (i * 47) % 360
    });
  }
  particleCache = { seed, list: particles };
  return particles;
}

// --- 6. CANVAS GEOMETRY & SHAPE CLIPPING HELPERS ---

export function buildPanelPath(rect, radius) {
  ctx.beginPath();
  if (rect.shape === 'arch') {
    const archR = rect.w / 2;
    const archCenterY = rect.y + archR;
    if (rect.h > archR) {
      ctx.moveTo(rect.x, rect.y + rect.h);
      ctx.lineTo(rect.x, archCenterY);
      ctx.arc(rect.x + archR, archCenterY, archR, Math.PI, 0, false);
      ctx.lineTo(rect.x + rect.w, rect.y + rect.h);
      ctx.closePath();
    } else {
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
    }
  } else if (rect.shape === 'heart') {
    // Same curves the hit-test uses (geometry.js), so clicks land on exactly what is drawn.
    const { start, curves } = heartCurves(rect);
    ctx.moveTo(start[0], start[1]);
    curves.forEach(c => ctx.bezierCurveTo(...c));
    ctx.closePath();
  } else if (rect.shape === 'circle') {
    ctx.arc(rect.x + rect.w / 2, rect.y + rect.h / 2, Math.min(rect.w, rect.h) / 2, 0, Math.PI * 2);
  } else {
    if (ctx.roundRect && radius > 0) {
      ctx.roundRect(rect.x, rect.y, rect.w, rect.h, radius);
    } else {
      ctx.rect(rect.x, rect.y, rect.w, rect.h);
    }
  }
}

// --- 7. RENDERING PIPELINE ---

export function getMotionTransform(slotIndex, progress) {
  // Poster renders (PNG snapshot) pass null: show the user's framing with no Ken Burns offset.
  if (progress === null) return { animScale: 1, animPanX: 0, animPanY: 0 };
  // Loop: a full cosine cycle (out and back), so the camera ends where it started.
  const eased = d.motion.loop ? 0.5 - 0.5 * Math.cos(progress * 2 * Math.PI) : 0.5 - 0.5 * Math.cos(progress * Math.PI);
  const maxZoom = d.motion.zoomIntensity;
  let animScale = 1;
  let animPanX = 0;
  let animPanY = 0;

  switch (d.motion.style) {
    case 'cinematic-mix':
      if (slotIndex % 2 === 0) {
        animScale = 1 + maxZoom * eased;
      } else {
        animScale = 1 + maxZoom * (1 - eased * 0.85);
        animPanX = (slotIndex === 1 ? -0.02 : 0.02) * eased;
      }
      break;
    case 'slow-zoom-in':
      animScale = 1 + maxZoom * eased;
      break;
    case 'slow-zoom-out':
      animScale = 1 + maxZoom * (1 - eased);
      break;
    case 'gentle-pan':
      animScale = 1 + maxZoom * 0.65;
      const dir = slotIndex % 2 === 0 ? 1 : -1;
      animPanX = dir * 0.035 * (eased - 0.5);
      break;
  }
  return { animScale, animPanX, animPanY };
}

export function drawPhotoInRect(photoObj, rect, slotIndex, progress, isPolaroid) {
  ctx.save();

  if (rect.angle) {
    const cx = rect.x + rect.w / 2;
    const cy = rect.y + rect.h / 2;
    ctx.translate(cx, cy);
    ctx.rotate(rect.angle);
    ctx.translate(-cx, -cy);
  }

  if (isPolaroid) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.38)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 14;
    ctx.fillStyle = '#FAF7F2';
    const pPad = 22;
    const pBottom = 74;
    ctx.fillRect(rect.x - pPad, rect.y - pPad, rect.w + pPad * 2, rect.h + pPad + pBottom);
    ctx.restore();
  }

  if (rect.isInset) {
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 8;
    buildPanelPath(rect, 0);
    ctx.fillStyle = d.frameColor === 'transparent' ? '#FAF7F2' : d.frameColor;
    ctx.fill();
    ctx.restore();
  }

  const radius = isPolaroid ? 2 : d.cornerRadius * 2;
  buildPanelPath(rect, radius);
  ctx.clip();

  ctx.fillStyle = '#241F1C';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  const img = getPhotoImage(photoObj);
  if (img) {
    const filterObj = FILTER_PRESETS.find(f => f.id === d.effects.filterId);
    const source = gradedSource(img, filterObj ? filterObj.css : 'none');

    const imgAspect = source.width / source.height;
    const rectAspect = rect.w / rect.h;
    let baseDrawW, baseDrawH;

    if (imgAspect > rectAspect) {
      baseDrawH = rect.h;
      baseDrawW = rect.h * imgAspect;
    } else {
      baseDrawW = rect.w;
      baseDrawH = rect.w / imgAspect;
    }

    const { animScale, animPanX, animPanY } = getMotionTransform(slotIndex, progress);
    const totalScale = photoObj.scale * animScale;

    const drawW = baseDrawW * totalScale;
    const drawH = baseDrawH * totalScale;

    const centerX = rect.x + rect.w / 2 + (photoObj.panX + animPanX) * rect.w;
    const centerY = rect.y + rect.h / 2 + (photoObj.panY + animPanY) * rect.h;

    ctx.drawImage(source, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);

    if (filterObj && filterObj.tint !== 'rgba(0, 0, 0, 0)') {
      ctx.fillStyle = filterObj.tint;
      ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
    }
  }

  ctx.restore();

  // Draw crisp decorative border for Cameo inset or Archway
  if (rect.isInset) {
    ctx.save();
    buildPanelPath(rect, 0);
    ctx.lineWidth = Math.max(8, d.borderWidth * 1.4);
    ctx.strokeStyle = d.frameColor === 'transparent' ? '#FAF7F2' : d.frameColor;
    ctx.stroke();
    ctx.restore();
  }
}

export function drawFilmstripSprockets(w, h) {
  ctx.save();
  ctx.fillStyle = '#FAF7F2';
  const holeW = 24;
  const holeH = 36;
  const spacing = 74;
  for (let y = 32; y < h - 32; y += spacing) {
    ctx.beginPath();
    ctx.roundRect(20, y, holeW, holeH, 5);
    ctx.roundRect(w - 20 - holeW, y, holeW, holeH, 5);
    ctx.fill();
  }
  ctx.restore();
}

export function getSparkleRGBA(p, alpha) {
  const tintCfg = SPARKLE_TINTS[d.effects.sparkleTint] || SPARKLE_TINTS.gold;
  if (tintCfg.isIridescent) {
    return `hsla(${p.hueOffset}, 90%, 78%, ${alpha})`;
  }
  const [r, g, b] = tintCfg.primary;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function draw4PointStar(cx, cy, outerR, innerR, rotation, fillStyle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = (i * Math.PI) / 4;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

export function drawMicroHeart(cx, cy, size, rotation, fillStyle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(rotation);
  ctx.beginPath();
  ctx.moveTo(0, size * 0.35);
  ctx.bezierCurveTo(-size * 0.6, -size * 0.25, -size * 0.25, -size * 0.7, 0, -size * 0.25);
  ctx.bezierCurveTo(size * 0.25, -size * 0.7, size * 0.6, -size * 0.25, 0, size * 0.35);
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
  ctx.restore();
}

export function drawAtmosphereEffects(w, h, elapsedSec) {
  // 1. Warm Sun Flare & Prism Light Leak Overlay
  if (d.effects.lightLeak > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const leakAlpha = d.effects.lightLeak * 0.5;
    const pulse = 0.88 + 0.12 * Math.sin(elapsedSec * loopRate(1.4, 1));

    const grad1 = ctx.createRadialGradient(w * 0.12, h * 0.08, 10, w * 0.12, h * 0.08, w * 0.82);
    grad1.addColorStop(0, `rgba(255, 220, 145, ${leakAlpha * pulse})`);
    grad1.addColorStop(0.45, `rgba(255, 160, 90, ${leakAlpha * 0.45 * pulse})`);
    grad1.addColorStop(1, 'rgba(255, 140, 60, 0)');
    ctx.fillStyle = grad1;
    ctx.fillRect(0, 0, w, h);

    const grad2 = ctx.createRadialGradient(w * 0.9, h * 0.65, 10, w * 0.9, h * 0.65, w * 0.65);
    grad2.addColorStop(0, `rgba(255, 224, 175, ${leakAlpha * 0.62})`);
    grad2.addColorStop(1, 'rgba(255, 180, 110, 0)');
    ctx.fillStyle = grad2;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 2. Expanded 8-Style Sparkle & Particle Engine
  if (d.effects.particleType !== 'none') {
    const particles = particlesFor(d.seed);
    const count = Math.min(particles.length, d.effects.particleCount);
    const sMult = d.effects.sparkleSize;
    ctx.save();

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const type = d.effects.particleType;

      // Motion trajectory per particle style
      const fallSpeed = type === 'glitter' || type === 'petals' ? -p.speedY * 0.85 : p.speedY; // glitter/petals drift down
      const pyRaw = p.y + loopTravel(fallSpeed, elapsedSec, p.phase);
      const pxRaw = p.x + loopTravel(p.speedX, elapsedSec, p.phase + 1) + Math.sin(elapsedSec * loopRate(0.9, 1) + p.phase) * 0.025;
      const px = (pxRaw % 1 + 1) % 1 * w;
      const py = (pyRaw % 1 + 1) % 1 * h;
      const twinkle = 0.4 + 0.6 * Math.sin(elapsedSec * loopRate(p.twinkleSpeed, 1) + p.phase);

      if (type === 'sparkles') {
        const radius = p.size * 15 * sMult;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, radius);
        grad.addColorStop(0, getSparkleRGBA(p, 0.95 * twinkle));
        grad.addColorStop(0.38, getSparkleRGBA(p, 0.5 * twinkle));
        grad.addColorStop(1, getSparkleRGBA(p, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'stars') {
        const outerR = p.size * 16 * sMult * (0.7 + 0.4 * twinkle);
        const innerR = outerR * 0.22;
        const halo = ctx.createRadialGradient(px, py, 0, px, py, outerR * 1.4);
        halo.addColorStop(0, getSparkleRGBA(p, 0.65 * twinkle));
        halo.addColorStop(1, getSparkleRGBA(p, 0));
        ctx.fillStyle = halo;
        ctx.beginPath();
        ctx.arc(px, py, outerR * 1.4, 0, Math.PI * 2);
        ctx.fill();

        draw4PointStar(px, py, outerR, innerR, p.rotation * 0.25, getSparkleRGBA(p, 0.95 * twinkle));
      } else if (type === 'glitter') {
        const sz = p.size * 6.5 * sMult;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rotation + elapsedSec * loopRate(p.rotSpeed * 2.5));
        ctx.fillStyle = getSparkleRGBA(p, 0.92 * twinkle);
        ctx.fillRect(-sz / 2, -sz / 2, sz, sz * 0.7);
        ctx.restore();
      } else if (type === 'fireflies') {
        const radius = p.size * 38 * sMult;
        const grad = ctx.createRadialGradient(px, py, 0, px, py, radius);
        grad.addColorStop(0, getSparkleRGBA(p, 0.75 * twinkle));
        grad.addColorStop(0.45, getSparkleRGBA(p, 0.28 * twinkle));
        grad.addColorStop(1, getSparkleRGBA(p, 0));
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fill();
      } else if (type === 'petals') {
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(p.rotation + elapsedSec * loopRate(p.rotSpeed));
        ctx.fillStyle = d.effects.sparkleTint === 'gold'
          ? `rgba(244, 165, 182, ${0.72 * twinkle})`
          : getSparkleRGBA(p, 0.72 * twinkle);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size * 14 * sMult, p.size * 7.5 * sMult, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (type === 'fairylights') {
        const radius = p.size * 28 * sMult;
        ctx.beginPath();
        ctx.arc(px, py, radius, 0, Math.PI * 2);
        ctx.fillStyle = getSparkleRGBA(p, 0.16 * twinkle);
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = getSparkleRGBA(p, 0.42 * twinkle);
        ctx.stroke();
      } else if (type === 'hearts') {
        if (i % 2 === 0) {
          drawMicroHeart(px, py, p.size * 18 * sMult, Math.sin(elapsedSec * loopRate(1, 1) + p.phase) * 0.25, getSparkleRGBA(p, 0.85 * twinkle));
        } else {
          draw4PointStar(px, py, p.size * 11 * sMult, p.size * 2.5 * sMult, 0, getSparkleRGBA(p, 0.9 * twinkle));
        }
      }
    }
    ctx.restore();
  }

  // 3. Soft Romantic Vignette
  if (d.effects.vignette > 0) {
    ctx.save();
    const vigGrad = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    vigGrad.addColorStop(0, 'rgba(15, 12, 10, 0)');
    vigGrad.addColorStop(1, `rgba(15, 12, 10, ${d.effects.vignette * 0.78})`);
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 4. Analog Film Grain
  if (d.effects.grain > 0) {
    ctx.save();
    ctx.globalAlpha = d.effects.grain * 0.85;
    // Deterministic jitter: same seed + same time = same frame (24 grain changes per second).
    // Grain changes 24x/s; in a loop the pattern index wraps so the last frame matches the first.
    let grainFrame = Math.floor(elapsedSec * 24);
    if (d.motion.loop) grainFrame %= Math.max(1, Math.round(d.motion.duration * 24));
    const jitter = mulberry32((d.seed ^ grainFrame * 0x9E3779B1) >>> 0);
    ctx.translate((jitter() * 80) | 0, (jitter() * 80) | 0);
    ctx.fillStyle = grainPatternFor(ctx);
    ctx.fillRect(-80, -80, w + 160, h + 160);
    ctx.restore();
  }
}

// Wraps each paragraph to maxWidth using the context's current font and letter spacing.
export function wrapMultilineText(rawText, maxWidth) {
  const finalLines = [];
  rawText.split('\n').forEach(para => {
    const words = para.split(' ');
    let currentLine = '';
    for (let i = 0; i < words.length; i++) {
      const testLine = currentLine ? currentLine + ' ' + words[i] : words[i];
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        finalLines.push(currentLine);
        currentLine = words[i];
      } else {
        currentLine = testLine;
      }
    }
    finalLines.push(currentLine);
  });
  return finalLines;
}

function setTextStyle(font, sizePx, spacingPx) {
  ctx.font = cssFont(font, sizePx);
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${spacingPx}px`;
}

export function drawEmotionalTypography(w, h, elapsedSec, isPoster = false) {
  const q = d.quote;
  const countdown = { weddingDate: q.weddingDate, numerals: q.numerals, asOf: asOfDate };
  const eyebrow = fillCountdown(q.eyebrow, countdown).trim();
  const headline = fillCountdown(q.headline, countdown).trim();
  const coupleNames = fillCountdown(q.coupleNames, countdown).trim();
  const subcaption = fillCountdown(q.subcaption, countdown).trim();
  quoteBounds.delete(ctx.canvas);
  if (!eyebrow && !headline && !coupleNames && !subcaption) return;

  let alpha1 = 1, alpha2 = 1, alpha3 = 1;
  let offsetY1 = 0, offsetY2 = 0, offsetY3 = 0;
  // No fade-in for posters, nor in a seamless loop (the quote holds, so the loop has no jump).
  if (d.motion.textFade && !isPoster && !d.motion.loop) {
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    const p1 = easeOut(Math.min(1, Math.max(0, elapsedSec / 0.9)));
    const p2 = easeOut(Math.min(1, Math.max(0, (elapsedSec - 0.3) / 1.0)));
    const p3 = easeOut(Math.min(1, Math.max(0, (elapsedSec - 0.65) / 1.0)));
    alpha1 = p1; offsetY1 = (1 - p1) * 18;
    alpha2 = p2; offsetY2 = (1 - p2) * 22;
    alpha3 = p3; offsetY3 = (1 - p3) * 18;
  }

  const scale = q.sizeScale;
  const headFont = headlineFont(q.fontFamily);
  const eyeSize = Math.round(24 * scale);
  const headSize = Math.round((headFont.script ? 94 : 68) * scale);
  const nameSize = Math.round(38 * scale);
  const subSize = Math.round(26 * scale);
  const eyeSpacing = Math.max(3, q.letterSpacing + 3);
  const maxWidth = w * 0.84;

  // Everything below (fonts, letter spacing, alpha, shadows) is restored at the end, so nothing
  // leaks into the next frame or the next drawDesign() call (#20).
  ctx.save();

  // Measure: every line group wraps to the same width (#15), not just the headline.
  setTextStyle(LINE_FONTS.eyebrow, eyeSize, eyeSpacing);
  const eyeLines = eyebrow ? wrapMultilineText(eyebrow, maxWidth) : [];
  setTextStyle(headFont, headSize, q.letterSpacing);
  const headLines = headline ? wrapMultilineText(headline, maxWidth) : [];
  setTextStyle(LINE_FONTS.names, nameSize, 1.5);
  const nameLines = coupleNames ? wrapMultilineText(`— ${coupleNames} —`, maxWidth) : [];
  setTextStyle(LINE_FONTS.subcaption, subSize, 1);
  const subLines = subcaption ? wrapMultilineText(subcaption, maxWidth) : [];

  // Single lines keep the original vertical rhythm; each extra wrapped line adds one line height.
  const eyeLineH = eyeSize * 1.25;
  const headLineH = headSize * 1.15;
  const nameLineH = nameSize * 1.2;
  const subLineH = subSize * 1.3;
  let totalBlockH = headLines.length * headLineH;
  if (eyeLines.length) totalBlockH += eyeSize * 1.6 + (eyeLines.length - 1) * eyeLineH;
  if (nameLines.length) totalBlockH += nameSize * 1.45 + (nameLines.length - 1) * nameLineH;
  if (subLines.length) totalBlockH += subSize * 1.4 + (subLines.length - 1) * subLineH;

  const anchorCenterY = h * q.posY;
  const blockTopY = anchorCenterY - totalBlockH / 2;
  quoteBounds.set(ctx.canvas, { top: blockTopY / h, bottom: (blockTopY + totalBlockH) / h });

  // Quote backdrop
  const backdrop = q.backdropStyle;
  const glowStrength = q.glow;
  if (backdrop === 'radial' && glowStrength > 0) {
    const rad = ctx.createRadialGradient(w / 2, anchorCenterY, 20, w / 2, anchorCenterY, w * 0.56);
    rad.addColorStop(0, `rgba(18, 14, 12, ${glowStrength * 0.62})`);
    rad.addColorStop(1, 'rgba(18, 14, 12, 0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, Math.max(0, blockTopY - 120), w, totalBlockH + 240);
  } else if (backdrop === 'glass') {
    const boxW = w * 0.88;
    const boxH = totalBlockH + 64;
    const boxX = (w - boxW) / 2;
    const boxY = blockTopY - 32;
    ctx.save();
    ctx.fillStyle = `rgba(24, 20, 18, ${0.35 + glowStrength * 0.35})`;
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(boxX, boxY, boxW, boxH, 24);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  } else if (backdrop === 'gradient') {
    const gTop = Math.max(0, blockTopY - 110);
    const gBot = Math.min(h, blockTopY + totalBlockH + 110);
    const lin = ctx.createLinearGradient(0, gTop, 0, gBot);
    lin.addColorStop(0, 'rgba(18, 14, 12, 0)');
    lin.addColorStop(0.5, `rgba(18, 14, 12, ${0.42 + glowStrength * 0.38})`);
    lin.addColorStop(1, 'rgba(18, 14, 12, 0)');
    ctx.fillStyle = lin;
    ctx.fillRect(0, gTop, w, gBot - gTop);
  } else if (backdrop === 'hairline') {
    const boxW = w * 0.86;
    const boxH = totalBlockH + 56;
    const boxX = (w - boxW) / 2;
    const boxY = blockTopY - 28;
    ctx.save();
    ctx.fillStyle = `rgba(18, 14, 12, ${glowStrength * 0.36})`;
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = q.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX + 8, boxY + 8, boxW - 16, boxH - 16);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const darkText = isDarkColor(q.color);
  const secondaryColor = darkText ? '#2E2925' : '#FFF9EE';
  // Light text always gets a dark shadow (it sits on photos). Dark text sits on light paper or
  // frames, where a dark shadow only smudges: there it follows the Text glow slider alone.
  const shadow = k => `rgba(0,0,0,${darkText ? glowStrength * 0.5 : 0.45 + glowStrength * k})`;
  let cursorY = blockTopY;

  // 1. Eyebrow / countdown tag
  if (eyeLines.length) {
    ctx.save();
    ctx.globalAlpha = alpha1 * 0.92;
    setTextStyle(LINE_FONTS.eyebrow, eyeSize, eyeSpacing);
    ctx.fillStyle = secondaryColor;
    ctx.shadowColor = shadow(0.35);
    ctx.shadowBlur = 10;
    cursorY += eyeSize * 0.7;
    eyeLines.forEach((line, i) => {
      if (i) cursorY += eyeLineH;
      ctx.fillText(line, w / 2, cursorY + offsetY1);
    });
    cursorY += eyeSize * 0.9;
    ctx.restore();
  }

  // 2. Main quote
  if (headLines.length) {
    ctx.save();
    ctx.globalAlpha = alpha2;
    setTextStyle(headFont, headSize, q.letterSpacing);
    ctx.fillStyle = q.color;
    ctx.shadowColor = shadow(0.42);
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;
    headLines.forEach(line => {
      cursorY += headLineH * 0.5;
      ctx.fillText(line, w / 2, cursorY + offsetY2);
      cursorY += headLineH * 0.5;
    });
    ctx.restore();
  }

  // 3. Couple names
  if (nameLines.length) {
    ctx.save();
    ctx.globalAlpha = alpha3;
    setTextStyle(LINE_FONTS.names, nameSize, 1.5);
    ctx.fillStyle = q.color;
    ctx.shadowColor = shadow(0.35);
    ctx.shadowBlur = 12;
    cursorY += nameSize * 0.85;
    nameLines.forEach((line, i) => {
      if (i) cursorY += nameLineH;
      ctx.fillText(line, w / 2, cursorY + offsetY3);
    });
    cursorY += nameSize * 0.6;
    ctx.restore();
  }

  // 4. Date / venue
  if (subLines.length) {
    ctx.save();
    ctx.globalAlpha = alpha3 * 0.92;
    setTextStyle(LINE_FONTS.subcaption, subSize, 1);
    ctx.fillStyle = secondaryColor;
    ctx.shadowColor = shadow(0.35);
    ctx.shadowBlur = 10;
    cursorY += subSize * 0.85;
    subLines.forEach((line, i) => {
      if (i) cursorY += subLineH;
      ctx.fillText(line, w / 2, cursorY + offsetY3);
    });
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Draws `design` at `timeSec` into `target` (sized with canvasSizeFor(design.aspectRatio)).
 * poster: a still for PNG export/thumbnails (fully visible text, no Ken Burns offset).
 * fullText: the frame at timeSec exactly as it moves, but with the quote fully shown (PNG of this moment).
 * asOf: the 'YYYY-MM-DD' day {days} counts from (default today; the countdown series sets each day).
 */
export function drawDesign(target, design, timeSec, { poster = false, fullText = false, asOf = localIsoDate() } = {}) {
  const outer = { ctx, d, asOfDate };
  ctx = target.getContext('2d');
  d = design;
  asOfDate = asOf;
  try {
    drawFrame(target.width, target.height, timeSec, poster, fullText);
  } finally {
    ctx = outer.ctx;
    d = outer.d;
    asOfDate = outer.asOfDate;
  }
}

/**
 * drawDesign into a canvas of any size (gallery thumbnails, the template preview): the design is laid
 * out at its full export size and scaled down by the context transform, so it looks exactly like the
 * export, only smaller and much cheaper to fill.
 */
export function drawDesignScaled(target, design, timeSec, opts = {}) {
  const { w, h } = canvasSizeFor(design.aspectRatio);
  const context = target.getContext('2d');
  context.setTransform(target.width / w, 0, 0, target.height / h, 0, 0);
  try {
    drawDesign({ width: w, height: h, getContext: () => context }, design, timeSec, opts);
  } finally {
    context.setTransform(1, 0, 0, 1, 0, 0);
  }
}

// Runs the design's layer effect (src/packs/layer-effects) with the env described in its helpers.js.
function drawLayerEffect(w, h, timeSec, isPoster) {
  const effect = layerEffectById(d.effects.layerEffect);
  if (!effect) return;
  const blur = d.frameColor === 'transparent';
  const matte = { color: blur ? '#1C1917' : d.frameColor, solid: !blur };
  const filterObj = FILTER_PRESETS.find(f => f.id === d.effects.filterId);
  const env = {
    w, h,
    t: timeSec,
    duration: d.motion.duration,
    loop: !!d.motion.loop,
    poster: !!isPoster,
    strength: d.effects.layerStrength,
    seed: d.seed,
    matte,
    // Fill the current path with the matte: the frame colour, or the blurred first photo.
    fillMatte(rule = 'nonzero') {
      const bgImg = blur ? getPhotoImage(d.photos[0]) : null;
      if (!bgImg) {
        ctx.fillStyle = matte.color;
        ctx.fill(rule);
        return;
      }
      ctx.save();
      ctx.clip(rule);
      ctx.drawImage(blurredBackdrop(bgImg, w, h), 0, 0);
      ctx.restore();
    },
    photo(i) {
      const img = getPhotoImage(d.photos[i]);
      return img ? gradedSource(img, filterObj ? filterObj.css : 'none') : null;
    }
  };
  ctx.save();
  try {
    effect.draw(ctx, env);
  } finally {
    ctx.restore();
  }
}

function drawFrame(w, h, timeSec, isPoster, fullText) {
  const duration = d.motion.duration;
  const progress = isPoster ? null : Math.min(1, timeSec / duration);

  const template = LAYOUT_TEMPLATES.find(t => t.id === d.layoutId) || LAYOUT_TEMPLATES[0];

  // 1. Matte Background (supports Blurred Photo Backdrop when 'Photo Blur' or Polaroid Stack is active)
  if (d.frameColor === 'transparent' || template.hasBlurredBackdrop) {
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(0, 0, w, h);
    const bgImg = getPhotoImage(d.photos[0]);
    if (bgImg) ctx.drawImage(blurredBackdrop(bgImg, w, h), 0, 0);
  } else {
    ctx.fillStyle = d.frameColor;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Collage Panels
  const pad = d.borderWidth * 2.4;
  const rects = template.getRects(w, h, pad);

  rects.forEach((rect, idx) => {
    const photoObj = d.photos[idx] || d.photos[0];
    drawPhotoInRect(photoObj, rect, idx, progress, !!template.isPolaroid);
  });

  if (template.isFilmstrip) {
    drawFilmstripSprockets(w, h);
  }

  // 2b. Layer effect (cut-out, fade, reveal, overlay; src/packs): over the photos, under sparkles and text
  drawLayerEffect(w, h, timeSec, isPoster);

  // 3. Atmospheric Effects & Sparkles
  drawAtmosphereEffects(w, h, timeSec);

  // 4. Emotional Multi-Line Typography
  drawEmotionalTypography(w, h, timeSec, isPoster || fullText);
}

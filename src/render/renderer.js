import { mulberry32 } from '../core/util.js';
import { FILTER_PRESETS, LAYOUT_TEMPLATES, SPARKLE_TINTS } from '../data/catalog.js';
import { px } from '../model/sliders.js';
import { doc, getPhotoImage, session } from '../model/store.js';
import { stopVideoRecording } from '../ui/export.js';

export const canvas = document.getElementById('reelCanvas');
export const ctx = canvas.getContext('2d');
export let particles = [];
export let grainPattern = null;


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

// Grain texture is fixed (seed 1); its per-frame jitter comes from doc.seed (see drawAtmosphereEffects).
export function createGrainPattern() {
  const rand = mulberry32(1);
  const gCanvas = document.createElement('canvas');
  gCanvas.width = 160;
  gCanvas.height = 160;
  const gCtx = gCanvas.getContext('2d');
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
  grainPattern = ctx.createPattern(gCanvas, 'repeat');
}

export function initParticles(seed) {
  const rand = mulberry32(seed);
  particles = [];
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
}

// --- 6. CANVAS GEOMETRY & SHAPE CLIPPING HELPERS ---

export function updateCanvasResolution() {
  const wrapper = document.getElementById('canvasStageWrapper');
  if (doc.aspectRatio === '9:16') {
    canvas.width = 1080;
    canvas.height = 1920;
    wrapper.className = 'relative flex items-center justify-center w-full max-w-[330px] sm:max-w-[360px] transition-all duration-300';
  } else if (doc.aspectRatio === '4:5') {
    canvas.width = 1080;
    canvas.height = 1350;
    wrapper.className = 'relative flex items-center justify-center w-full max-w-[370px] sm:max-w-[410px] transition-all duration-300';
  } else {
    canvas.width = 1080;
    canvas.height = 1080;
    wrapper.className = 'relative flex items-center justify-center w-full max-w-[390px] sm:max-w-[440px] transition-all duration-300';
  }
}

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
    const cx = rect.x + rect.w / 2;
    const topY = rect.y + rect.h * 0.28;
    const w = rect.w;
    const h = rect.h;
    ctx.moveTo(cx, rect.y + h * 0.94);
    ctx.bezierCurveTo(cx - w * 0.56, rect.y + h * 0.58, rect.x, rect.y + h * 0.22, cx - w * 0.25, rect.y + h * 0.1);
    ctx.bezierCurveTo(cx - w * 0.1, rect.y + h * 0.04, cx, rect.y + h * 0.16, cx, topY);
    ctx.bezierCurveTo(cx, rect.y + h * 0.16, cx + w * 0.1, rect.y + h * 0.04, cx + w * 0.25, rect.y + h * 0.1);
    ctx.bezierCurveTo(rect.x + w, rect.y + h * 0.22, cx + w * 0.56, rect.y + h * 0.58, cx, rect.y + h * 0.94);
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
  const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
  const maxZoom = doc.motion.zoomIntensity;
  let animScale = 1;
  let animPanX = 0;
  let animPanY = 0;

  switch (doc.motion.style) {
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
    ctx.fillStyle = doc.frameColor === 'transparent' ? '#FAF7F2' : doc.frameColor;
    ctx.fill();
    ctx.restore();
  }

  const radius = isPolaroid ? 2 : doc.cornerRadius * 2;
  buildPanelPath(rect, radius);
  ctx.clip();

  ctx.fillStyle = '#241F1C';
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);

  const img = getPhotoImage(photoObj);
  if (img) {
    const filterObj = FILTER_PRESETS.find(f => f.id === doc.effects.filterId);
    if (filterObj && filterObj.css !== 'none') {
      ctx.filter = filterObj.css;
    }

    const imgAspect = img.naturalWidth / img.naturalHeight;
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

    ctx.drawImage(img, centerX - drawW / 2, centerY - drawH / 2, drawW, drawH);
    ctx.filter = 'none';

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
    ctx.lineWidth = Math.max(8, doc.borderWidth * 1.4);
    ctx.strokeStyle = doc.frameColor === 'transparent' ? '#FAF7F2' : doc.frameColor;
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
  const tintCfg = SPARKLE_TINTS[doc.effects.sparkleTint] || SPARKLE_TINTS.gold;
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
  if (doc.effects.lightLeak > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    const leakAlpha = doc.effects.lightLeak * 0.5;
    const pulse = 0.88 + 0.12 * Math.sin(elapsedSec * 1.4);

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
  if (doc.effects.particleType !== 'none') {
    const count = Math.min(particles.length, doc.effects.particleCount);
    const sMult = doc.effects.sparkleSize;
    ctx.save();

    for (let i = 0; i < count; i++) {
      const p = particles[i];
      const type = doc.effects.particleType;

      // Motion trajectory per particle style
      let pyRaw = p.y + p.speedY * elapsedSec;
      if (type === 'glitter' || type === 'petals') {
        pyRaw = p.y - p.speedY * 0.85 * elapsedSec; // Gentle downward drift
      }
      const px = ((p.x + p.speedX * elapsedSec + Math.sin(elapsedSec * 0.9 + p.phase) * 0.025) % 1 + 1) % 1 * w;
      const py = ((pyRaw) % 1 + 1) % 1 * h;
      const twinkle = 0.4 + 0.6 * Math.sin(elapsedSec * p.twinkleSpeed + p.phase);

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
        ctx.rotate(p.rotation + elapsedSec * p.rotSpeed * 2.5);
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
        ctx.rotate(p.rotation + elapsedSec * p.rotSpeed);
        ctx.fillStyle = doc.effects.sparkleTint === 'gold'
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
          drawMicroHeart(px, py, p.size * 18 * sMult, Math.sin(elapsedSec + p.phase) * 0.25, getSparkleRGBA(p, 0.85 * twinkle));
        } else {
          draw4PointStar(px, py, p.size * 11 * sMult, p.size * 2.5 * sMult, 0, getSparkleRGBA(p, 0.9 * twinkle));
        }
      }
    }
    ctx.restore();
  }

  // 3. Soft Romantic Vignette
  if (doc.effects.vignette > 0) {
    ctx.save();
    const vigGrad = ctx.createRadialGradient(w / 2, h / 2, w * 0.28, w / 2, h / 2, Math.max(w, h) * 0.72);
    vigGrad.addColorStop(0, 'rgba(15, 12, 10, 0)');
    vigGrad.addColorStop(1, `rgba(15, 12, 10, ${doc.effects.vignette * 0.78})`);
    ctx.fillStyle = vigGrad;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  // 4. Analog Film Grain
  if (doc.effects.grain > 0 && grainPattern) {
    ctx.save();
    ctx.globalAlpha = doc.effects.grain * 0.85;
    // Deterministic jitter: same seed + same time = same frame (24 grain changes per second).
    const jitter = mulberry32((doc.seed ^ Math.floor(elapsedSec * 24) * 0x9E3779B1) >>> 0);
    ctx.translate((jitter() * 80) | 0, (jitter() * 80) | 0);
    ctx.fillStyle = grainPattern;
    ctx.fillRect(-80, -80, w + 160, h + 160);
    ctx.restore();
  }
}

export function wrapMultilineText(rawText, maxWidth) {
  const paragraphs = rawText.split('\n');
  const finalLines = [];

  paragraphs.forEach(para => {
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

export function drawEmotionalTypography(w, h, elapsedSec, isPoster = false) {
  const eyebrow = doc.quote.eyebrow.trim();
  const headline = doc.quote.headline.trim();
  const coupleNames = doc.quote.coupleNames.trim();
  const subcaption = doc.quote.subcaption.trim();

  if (!eyebrow && !headline && !coupleNames && !subcaption) return;

  let alpha1 = 1, alpha2 = 1, alpha3 = 1;
  let offsetY1 = 0, offsetY2 = 0, offsetY3 = 0;

  if (doc.motion.textFade && !isPoster) {
    const easeOut = t => 1 - Math.pow(1 - t, 3);
    const p1 = easeOut(Math.min(1, Math.max(0, elapsedSec / 0.9)));
    const p2 = easeOut(Math.min(1, Math.max(0, (elapsedSec - 0.3) / 1.0)));
    const p3 = easeOut(Math.min(1, Math.max(0, (elapsedSec - 0.65) / 1.0)));
    alpha1 = p1; offsetY1 = (1 - p1) * 18;
    alpha2 = p2; offsetY2 = (1 - p2) * 22;
    alpha3 = p3; offsetY3 = (1 - p3) * 18;
  }

  const scale = doc.quote.sizeScale;
  const isScript = doc.quote.fontFamily.includes('Vibes') || doc.quote.fontFamily.includes('Pinyon');
  const eyeSize = Math.round(24 * scale);
  const headSize = Math.round((isScript ? 94 : 68) * scale);
  const nameSize = Math.round(38 * scale);
  const subSize = Math.round(26 * scale);

  // Pre-calculate block height so backdrop frames it cleanly
  ctx.font = `italic 600 ${headSize}px ${doc.quote.fontFamily}`;
  if ('letterSpacing' in ctx) {
    ctx.letterSpacing = `${doc.quote.letterSpacing}px`;
  }
  const headLines = headline ? wrapMultilineText(headline, w * 0.84) : [];
  const headLineH = headSize * 1.15;

  let totalBlockH = 0;
  if (eyebrow) totalBlockH += eyeSize * 1.6;
  if (headLines.length) totalBlockH += headLines.length * headLineH;
  if (coupleNames) totalBlockH += nameSize * 1.45;
  if (subcaption) totalBlockH += subSize * 1.4;

  const anchorCenterY = h * doc.quote.posY;
  const blockTopY = anchorCenterY - totalBlockH / 2;

  ctx.save();

  // Draw Chosen Quote Backdrop Style
  const backdrop = doc.quote.backdropStyle;
  const glowStrength = doc.quote.glow;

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
    ctx.strokeStyle = doc.quote.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.strokeRect(boxX + 8, boxY + 8, boxW - 16, boxH - 16);
    ctx.restore();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const isDarkText = doc.quote.color === '#1C1917';
  const secondaryColor = isDarkText ? '#2E2925' : '#FFF9EE';

  let cursorY = blockTopY;

  // 1. Top Eyebrow / Countdown Tag
  if (eyebrow) {
    ctx.save();
    ctx.globalAlpha = alpha1 * 0.92;
    ctx.font = `700 ${eyeSize}px "Plus Jakarta Sans", sans-serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${Math.max(3, doc.quote.letterSpacing + 3)}px`;
    ctx.fillStyle = secondaryColor;
    ctx.shadowColor = `rgba(0,0,0,${0.45 + glowStrength * 0.35})`;
    ctx.shadowBlur = 10;
    cursorY += eyeSize * 0.7;
    ctx.fillText(eyebrow, w / 2, cursorY + offsetY1);
    cursorY += eyeSize * 0.9;
    ctx.restore();
  }

  // 2. Main Emotional Multi-Line Quote
  if (headLines.length) {
    ctx.save();
    ctx.globalAlpha = alpha2;
    ctx.font = `italic 600 ${headSize}px ${doc.quote.fontFamily}`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${doc.quote.letterSpacing}px`;
    ctx.fillStyle = doc.quote.color;
    ctx.shadowColor = `rgba(0,0,0,${0.45 + glowStrength * 0.42})`;
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 4;

    headLines.forEach((line, i) => {
      cursorY += headLineH * 0.5;
      ctx.fillText(line, w / 2, cursorY + offsetY2);
      cursorY += headLineH * 0.5;
    });
    ctx.restore();
  }

  // 3. Couple Names / Signature Line
  if (coupleNames) {
    ctx.save();
    ctx.globalAlpha = alpha3;
    ctx.font = `italic 600 ${nameSize}px "Playfair Display", serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
    ctx.fillStyle = doc.quote.color;
    ctx.shadowColor = `rgba(0,0,0,${0.45 + glowStrength * 0.35})`;
    ctx.shadowBlur = 12;
    cursorY += nameSize * 0.85;
    ctx.fillText(`— ${coupleNames} —`, w / 2, cursorY + offsetY3);
    cursorY += nameSize * 0.6;
    ctx.restore();
  }

  // 4. Date / Venue Subtitle
  if (subcaption) {
    ctx.save();
    ctx.globalAlpha = alpha3 * 0.92;
    ctx.font = `500 ${subSize}px "Cormorant Garamond", serif`;
    if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
    ctx.fillStyle = secondaryColor;
    ctx.shadowColor = `rgba(0,0,0,${0.45 + glowStrength * 0.35})`;
    ctx.shadowBlur = 10;
    cursorY += subSize * 0.85;
    ctx.fillText(subcaption, w / 2, cursorY + offsetY3);
    ctx.restore();
  }

  ctx.restore();
}

// opts.poster: still frame for PNG export (fully visible text, no motion offset).
export function renderFrame(opts = {}) {
  const isPoster = !!opts.poster;
  const w = canvas.width;
  const h = canvas.height;
  const duration = doc.motion.duration;
  const progress = isPoster ? null : Math.min(1, session.playback.elapsed / duration);

  const template = LAYOUT_TEMPLATES.find(t => t.id === doc.layoutId) || LAYOUT_TEMPLATES[0];

  // 1. Matte Background (supports Blurred Photo Backdrop when 'Photo Blur' or Polaroid Stack is active)
  if (doc.frameColor === 'transparent' || template.hasBlurredBackdrop) {
    ctx.fillStyle = '#1C1917';
    ctx.fillRect(0, 0, w, h);
    const bgImg = getPhotoImage(doc.photos[0]);
    if (bgImg) {
      ctx.save();
      ctx.filter = 'blur(36px) brightness(0.62) saturate(1.15)';
      const aspect = bgImg.naturalWidth / bgImg.naturalHeight;
      const cAspect = w / h;
      let bw, bh;
      if (aspect > cAspect) {
        bh = h * 1.15;
        bw = bh * aspect;
      } else {
        bw = w * 1.15;
        bh = bw / aspect;
      }
      ctx.drawImage(bgImg, (w - bw) / 2, (h - bh) / 2, bw, bh);
      ctx.restore();
    }
  } else {
    ctx.fillStyle = doc.frameColor;
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Collage Panels
  const pad = doc.borderWidth * 2.4;
  const rects = template.getRects(w, h, pad);

  rects.forEach((rect, idx) => {
    const photoObj = doc.photos[idx] || doc.photos[0];
    drawPhotoInRect(photoObj, rect, idx, progress, !!template.isPolaroid);
  });

  if (template.isFilmstrip) {
    drawFilmstripSprockets(w, h);
  }

  // 3. Atmospheric Effects & Sparkles
  drawAtmosphereEffects(w, h, session.playback.elapsed);

  // 4. Emotional Multi-Line Typography
  drawEmotionalTypography(w, h, session.playback.elapsed, isPoster);
}

// --- 8. ANIMATION LOOP ---

export function animationLoop(timestamp) {
  if (!session.playback.lastTimestamp) {
    session.playback.lastTimestamp = timestamp;
  }
  // Export records in real time, so wall-clock time must drive the timeline (clamping would turn
  // slow frames into a longer, slow-motion video). Preview is clamped to avoid visible jumps.
  // Hidden tabs are handled in the visibilitychange listener, which restarts the clock.
  const rawDt = Math.max(0, (timestamp - session.playback.lastTimestamp) / 1000);
  const dt = session.playback.isRecording ? rawDt : Math.min(rawDt, 0.25);
  session.playback.lastTimestamp = timestamp;

  if (session.playback.isPlaying) {
    session.playback.elapsed += dt;
    if (session.playback.elapsed >= doc.motion.duration) {
      if (session.playback.isRecording) {
        session.playback.elapsed = doc.motion.duration;
        stopVideoRecording();
      } else {
        session.playback.elapsed = 0;
      }
    }
    syncTimelineUI();
  }

  renderFrame();
  requestAnimationFrame(animationLoop);
}

export function syncTimelineUI() {
  const scrubber = document.getElementById('timelineScrubber');
  const curDisp = document.getElementById('currentTimeDisplay');
  const totDisp = document.getElementById('totalTimeDisplay');
  const ratio = session.playback.elapsed / doc.motion.duration;
  scrubber.value = Math.round(ratio * 1000);
  curDisp.textContent = formatSeconds(session.playback.elapsed);
  totDisp.textContent = formatSeconds(doc.motion.duration);
}

export function formatSeconds(sec) {
  const mins = Math.floor(sec / 60);
  const rem = (sec % 60).toFixed(1);
  return `${String(mins).padStart(2, '0')}:${rem.padStart(4, '0')}`;
}
